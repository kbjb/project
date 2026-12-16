
'use strict';
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const ff = process.env.FFMPEG || "E:\\tool\\douyin ar\\Douyin AR\\Resources\\BuiltinResource\\ffmpeg\\x86_64\\ffmpeg.exe";
const [video, jsonPath] = process.argv.slice(2);
const w=320,h=568,bytes=w*h*3;
if(!video||!fs.existsSync(video))throw Error('Usage: node verify-dressed-background.cjs recording.mp4 [profile.json]');
const pp=spawn(ff,['-nostdin','-hide_banner','-v','error','-i',video,'-an','-vf','fps=30,scale=320:568','-f','rawvideo','-pix_fmt','rgb24','-']);
const output=[];
let carry=Buffer.alloc(0);
function measure(p,x1,y1,x2,y2){
 let n=0,rs=0,lum=0,red=0,white=0;
 for(let y=y1;y<y2;y++){for(let x=x1;x<x2;x++){
 const i=3*(x+y*w),r=p[i],g=p[i+1],b=p[i+2],c=r-Math.max(g,b);
 n++;lum+=.2126*r+.7152*g+.0722*b;rs+=c;
 if(c>16)red++;
 if(r>216&&g>194&&b>168)white++;
 }}
 return {l:+(lum/n).toFixed(2),red:+(red/n).toFixed(4),r:+(rs/n).toFixed(2),w:+(white/n).toFixed(4)};
}
function profile(p){
 const t=output.length/30;
 const l=measure(p,7,456,25,524);    // outside settled photo, female dress
 const r=measure(p,293,376,314,509); // outside settled photo, male coat
 const cap=measure(p,126,21,192,47);
 let border={white:0,y:0};
 for(let y=24;y<549;y++) {
  const s=measure(p,78,y,218,y+1);
  if(s.w>border.white){border={white:s.w,y};}
 }
 return {frame:output.length,t:+t.toFixed(3),l,r,cap,border};
}
pp.stdout.on('data',chunk=>{
 let all=carry.length?Buffer.concat([carry,chunk]):chunk;
 let k=0;
 while(all.length-k>=bytes){output.push(profile(all.subarray(k,k+bytes)));k+=bytes;}
 carry=all.subarray(k);
});
pp.stderr.setEncoding('utf8');pp.stderr.on('data',err=>process.stderr.write(err));
pp.on('close',code=>{
 if(code||!output.length||carry.length)process.exit(code||1);
 if(jsonPath)fs.writeFileSync(jsonPath,JSON.stringify(output,null,2),'utf8');
 console.log('FRAMES',output.length);
 console.log('t    female R-max(G,B)/red%   male R-max(G,B)/red%  top-luma    paper-white at y');
 for(const s of output){ if(s.frame%10===0||s.t>=2.74&&s.t<=3.20||s.t>=6.18&&s.t<=6.62)console.log(s.t.toFixed(3),s.l.r,s.l.red,s.r.r,s.r.red,s.cap.l,s.border.white,s.border.y); }
});