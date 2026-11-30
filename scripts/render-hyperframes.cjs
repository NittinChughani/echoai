/* Optional local HyperFrames rendering. Usage: node scripts/render-hyperframes.cjs ./project 30 ./film.mp4 */
'use strict';
const {spawnSync}=require('node:child_process');
const {existsSync}=require('node:fs');
const {resolve,join}=require('node:path');
const [project,fps='30',output='film.mp4']=process.argv.slice(2);
if(!project||!existsSync(join(resolve(project),'index.html'))||!['24','30','60'].includes(fps)||!output.toLowerCase().endsWith('.mp4')){
 console.error('Usage: node scripts/render-hyperframes.cjs <directory containing index.html> <24|30|60> <output.mp4>');process.exit(1);
}
const cmd=process.platform==='win32'?'npx.cmd':'npx';
const result=spawnSync(cmd,['--yes','hyperframes@0.9.94','render',resolve(project),'--fps',fps,'--output',resolve(output)],{stdio:'inherit',shell:false,env:{...process.env,HYPERFRAMES_NO_TELEMETRY:'1',DO_NOT_TRACK:'1'}});
if(result.error)console.error(result.error.message);
process.exit(result.status??1);
