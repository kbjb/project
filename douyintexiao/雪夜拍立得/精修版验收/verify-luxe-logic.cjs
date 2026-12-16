
"use strict";
const A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ts=require(String.raw`E:\tool\douyin ar\Douyin AR\Resources\BuiltinResource\McpTool\agame-kernel\node_modules\agame-typescript\lib\typescript.js`);
const f=process.argv[2]||String.raw`E:\ziyanxiangmu\douyintexiao\雪夜拍立得\圣诞双人精修版\Assets\Scripts\Snowlight.ts`;
const s=fs.readFileSync(f,'utf8');
const src=s.slice(s.indexOf("class Sightline"),s.indexOf("class Flurry"));
const tail=s.match(/\}else if\(this\.mode===RESETTING\)\{([\s\S]+?)\n\s+\}\n\s+\}\n\s+onUpdate/);
if(!tail||!src.includes('safeAlpha'))throw Error('Could not match production methods');
const helper=['bound','tx','ty','ease','length2'].map(name=>{const row=s.split(/\r?\n/).find(x=>x.startsWith('function '+name+'('));if(!row)throw Error('Missing '+name);return row;}).join('\n')+'\nfunction p2(x,y){return [x,y]}\n';
const js=ts.transpileModule(helper+src+'\nfunction slide(){'+tail[1]+'}\nthis.test={Sightline,safeAlpha,slide}',{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
const ctx={};vm.createContext(ctx);vm.runInContext(js,ctx);
const {Sightline,safeAlpha,slide}=ctx.test;
// Coordinate template from landmark topology; measurements not camera output.
const P={33:[-.4,.19],35:[-.26,.28],37:[-.09,.24],38:[.09,.24],40:[.26,.28],42:[.40,.19],43:[0,.12],46:[0,-.155],49:[0,-.21],52:[-.359,.10],53:[-.297,.15],55:[-.145,.09],57:[-.297,.071],58:[.145,.09],60:[.297,.15],61:[.359,.10],62:[.297,.071],72:[-.25,.16],73:[-.25,.08],75:[.25,.16],76:[.25,.08],84:[-.19,-.31],87:[0,-.295],90:[.19,-.31],93:[0,-.45]};
function guard(x,y,w,t){
 const p=new Float32Array(212);
 const c=Math.cos(t),d=Math.sin(t);
 for(const [i,[sx,sy]] of Object.entries(P)){p[i*2]=.5+(x+(c*sx-d*sy)*w)/720;p[i*2+1]=.5+(y+(d*sx+c*sy)*w)/1280;}
 const sight=new Sightline();sight.fit(p,w);
 for(const i of Object.keys(P)) A(sight.distance((p[i*2]-.5)*720,(p[i*2+1]-.5)*1280)<=1);
 return {active:true,sight};
}
let seed=400444, hits=0, checked=0, fading=0;
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const arrangement of [[-160,40,170,30],[8,37,48,116],[-170,-55,160,150]]){
 const [a,b,c,d]=arrangement;
 const left=guard(a,b,222,0.54), right=guard(c,d,188,-.37);
 for(let i=0;i<4000;i++){
  const x=(rnd()-.5)*720,y=(rnd()-.5)*810,r=1+rnd()*55;
  const alpha=safeAlpha(left,right,x,y,r,0),strict=safeAlpha(left,right,x,y,r,1);
  A(strict<=alpha+1e-9); if(alpha>0&&alpha<1)fading++;
  for(let j=0;j<36;j++){
   const theta=2*Math.PI*j/36, xx=x+r*Math.cos(theta),yy=y+r*Math.sin(theta);
   if(left.sight.distance(xx,yy)<1||right.sight.distance(xx,yy)<1){hits++;A.equal(alpha,0);A.equal(strict,0);}
   checked++;
  }
 }
}
function pose(t){
 const o={targetRoll:0,fadeStart:1,clock:t,holder:{},pic:{im:{}},border:{im:{}},cool(){this.cooled=true;}};
 slide.call(o);return [o.holder.anchoredPosition[1],o.holder.rotation,o.pic.im.opacity,o.cooled||false];
}
A.equal(pose(.175)[2],1);A.equal(pose(.350)[2],0);A.equal(pose(.350)[1],-6);A(pose(.350)[0]< -1300);A(pose(.350)[3]);
console.dir({testedBoundarySamples:checked,insideCoreOccludedWithZeroOpacity:hits,gradedParticles:fading,slideTest:[.0,.1,.175,.25,.30,.349,.35].map(t=>[t,pose(t)])},{depth:null});