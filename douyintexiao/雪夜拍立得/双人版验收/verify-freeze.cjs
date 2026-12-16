const {spawnSync}=require('node:child_process');
const {existsSync}=require('node:fs');
const [media,t1,t2,loc]=process.argv.slice(2);
const ff=process.env.FFMPEG || String.raw`E:	ooldouyin arDouyin ARResourcesBuiltinResourcefmpeg_64fmpeg.exe`;
const W=360,H=640;
if(!existsSync(media||'')||![t1,t2].every(x=>Number.isFinite(Number(x)))||Number(t2)<=Number(t1)){
  console.error('Usage: node verify-freeze.cjs preview.mp4 3.25 3.9 [x,y,w,h]');process.exit(2);
}
function decode(t){
  const p=spawnSync(ff,['-v','error','-ss',t,'-i',media,'-frames:v','1','-vf','scale=360:640','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:2500000});
  if(p.status||p.stdout.length!==W*H*3)throw Error('Frame at '+t+' not readable: '+p.stderr);
  return p.stdout;
}
const a=decode(t1),b=decode(t2);
function region([x,y,w,h]){
 if(![x,y,w,h].every(Number.isInteger)||x<0||y<0||w<=0||h<=0||x+w>W||y+h>H)throw Error('Invalid ROI');
 let n=0,s=0,changed=0,peak=0,above=0;
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
  const k=(j*W+i)*3,d=Math.abs(a[k]-b[k])+Math.abs(a[k+1]-b[k+1])+Math.abs(a[k+2]-b[k+2]);
  s+=d;n++;if(d)changed++;if(d>=9)above++;peak=Math.max(peak,d/3);
 }
 return {n,meanRGB:+(s/n/3).toFixed(4),different:changed,stronglyDifferent:above,peakMeanRGB:+peak.toFixed(2)};
}
const inside=region(loc?loc.split(',').map(Number):[92,176,176,250]);
const left=region([3,105,20,405]),right=region([337,105,20,405]),top=region([20,0,320,40]),bottom=region([20,595,320,45]);
console.log(JSON.stringify({t1,t2,inside,left,right,top,bottom,context:'Select two times after development and before fade. Video re-encoding may add small errors. Confirm ROI visually; this is not proof of tracking or latency.'},null,2));