// Vercel-only build: preserve the source tree and legacy Jekyll deployment.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
function build(version,output=path.join(root,'dist')){
 if(!/^[a-f0-9]{40,64}$/.test(version||''))throw Error('A valid Git revision is required.');
 fs.mkdirSync(output,{recursive:true});
 fs.cpSync(path.join(root,'docs'),output,{recursive:true});
 for(const name of ['404.html','error.html']){
  const file=path.join(output,name);
  fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('/echoai/','/'));
 }
 fs.writeFileSync(path.join(output,'release.json'),JSON.stringify({version})+'\n');
}
if(require.main===module){
 const version=process.env.VERCEL_GIT_COMMIT_SHA||cp.execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 build(version);
 console.log('Built production-compatible ECHO assets for '+version.slice(0,12));
}
module.exports={build};
