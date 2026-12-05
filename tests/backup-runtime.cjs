// Local-only integration: exercise the production class in workerd with SQLite.
const { Miniflare, convertV4MiniflareOptions }=require('miniflare');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('cloudflare/worker.js','utf8');
const testClass=[
 'export class BackupProbe extends GuestTrial {',
 ' async fetch(request){const path=new URL(request.url).pathname;',
 ' if(path==="/test-expire"){await this.storage.put("backupExpiresAt",Date.now()-1);await this.storage.setAlarm(Date.now()+20);return Response.json({ok:true});}',
 ' if(path==="/test-peek")return Response.json({has:!!await this.storage.get("backup"),alarm:await this.storage.getAlarm(),revision:await this.storage.get("revision")});',
 ' return super.fetch(request);}',
 '}'
].join('\n');
(async()=>{
 const opts={modules:true,script:source+'\n'+testClass,compatibilityDate:'2026-12-03',durableObjects:{PROBE:{className:'BackupProbe',useSQLite:true}}};
 const mf=new Miniflare(typeof convertV4MiniflareOptions==='function'?convertV4MiniflareOptions(opts):opts);
 try{
  const ns=await mf.getDurableObjectNamespace('PROBE'),stub=ns.get(ns.idFromName('test-a')),other=ns.get(ns.idFromName('test-b'));
  const call=async (obj,body,path='/backup')=>{const res=await obj.fetch('https://probe.internal'+path,{method:'POST',body:JSON.stringify(body)});return {status:res.status,...await res.json()};};
  const env={v:1,salt:'test',iv:'test',cipher:'ciphertext'};
  const put=await call(stub,{action:'put',revision:0,envelope:env});assert.equal(put.status,200);assert.ok(put.expiresAt>Date.now()+29*86400000);
  assert.equal((await call(stub,{},'/test-peek')).alarm,put.expiresAt);assert.equal((await call(other,{action:'get'})).envelope,null);
  assert.equal((await call(stub,{action:'put',revision:0,envelope:env})).status,409);
  await call(stub,{},'/test-expire');
  let peek;for(let i=0;i<80;i++){peek=await call(stub,{},'/test-peek');if(!peek.has)break;await new Promise(resolve=>setTimeout(resolve,100));}
  assert.equal(peek.has,false);assert.equal(peek.revision,2);assert.equal(peek.alarm,null);
  assert.equal((await call(stub,{action:'get'})).envelope,null);
  const restored=await call(stub,{action:'put',revision:2,envelope:env});assert.equal(restored.status,200);
  assert.equal((await call(stub,{action:'prepare-delete'})).status,409);
  assert.equal((await call(stub,{action:'delete',revision:3})).status,200);
  assert.equal((await call(stub,{},'/test-peek')).alarm,null);
  assert.equal((await call(stub,{action:'prepare-delete'})).status,200);
  assert.equal((await call(stub,{action:'put',revision:5,envelope:env})).status,409);
  console.log('SQLite runtime: expiry alarm, isolation, revision conflicts, deletion and sealing passed.');
 }finally{await mf.dispose();}
})().catch(error=>{console.error(error);process.exitCode=1;});
