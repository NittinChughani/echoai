const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {build}=require('../scripts/build-vercel.cjs');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('Vercel build creates root-relative error pages and valid release metadata, without touching Pages',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'echo-vercel-'));const version='a'.repeat(40);
 const legacy=read('docs/release.json');
 try{
  build(version,dir);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'release.json'),'utf8')),{version});
  const deployed=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  assert.ok(deployed.includes('data-release-version="'+version+'"'));
  assert.doesNotMatch(read('docs/index.html'),/data-release-version=/);
  const next='b'.repeat(40);build(next,dir);
  assert.ok(fs.readFileSync(path.join(dir,'index.html'),'utf8').includes('data-release-version="'+next+'"'));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'release.json'),'utf8')),{version:next});
  for(const name of ['404.html','error.html']){
   const html=fs.readFileSync(path.join(dir,name),'utf8');
   assert.doesNotMatch(html,/\/echoai\//);
   assert.match(html,/href="\/"/);
   for(const match of html.matchAll(/(?:href|src)="\/([^"?]+)(?:\?[^"]*)?"/g))assert.ok(fs.existsSync(path.join(dir,match[1])),match[1]);
  }
  assert.equal(read('docs/release.json'),legacy);
  assert.match(read('docs/404.html'),/\/echoai\//);
  assert.throws(()=>build('invalid',dir));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('all shell assets referenced by the application use the same cache keys',()=>{
 const html=read('docs/index.html'),sw=read('docs/sw.js');
 for(const match of html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css|svg|webmanifest)(?:\?[^"]*)?)"/g)){
  assert.ok(sw.includes("'"+match[1]+"'"),'Missing shell asset: '+match[1]);
 }
 const config=JSON.parse(read('vercel.json'));assert.equal(config.outputDirectory,'dist');
 assert.equal(config.buildCommand,'node scripts/build-vercel.cjs');
 assert.ok(config.headers.some(h=>h.source==='/release.json'&&h.headers.some(v=>v.key==='Cache-Control'&&v.value.includes('no-store'))));
});
