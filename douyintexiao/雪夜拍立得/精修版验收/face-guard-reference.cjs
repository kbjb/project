
"use strict";
// Geometry-reference QA only. Version checked inside AmazingEngine separately.
const assert=require("node:assert/strict");
function smooth(a,b,v){const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);}
function falloff(ell,x,y,rad,strict=false) {
 const c=Math.cos(ell.theta),s=Math.sin(ell.theta),dx=x-ell.x,dy=y-ell.y;
 const fac=strict?1.12:1;
 const rx=ell.rx*fac,ry=ell.ry*fac;
 const mathematicalLowerBound=Math.hypot((c*dx+s*dy)/rx,(-s*dx+c*dy)/ry)-(rad+(strict?4:0))/Math.min(rx,ry);
 return smooth(1,1.32,mathematicalLowerBound);
}
const ell=[{x:248,y:477,rx:79,ry:91,theta:.18},{x:431,y:402,rx:92,ry:109,theta:-.27}];
const mask=(x,y,r,s)=>ell.reduce((m,e)=>Math.min(m,falloff(e,x,y,r,s)),1);
assert.equal(mask(248,477,0,false),0);
assert.equal(mask(431,402,0,true),0);
assert.equal(mask(20,110,18,false),1);
assert.equal(mask(700,1050,24,true),1);
let state=9258582;
function rnd(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;}
let hits=0,strictUpgrade=0,fadeBands=0,safeOutside=0;
for(let i=0;i<8000;i++){
 const x=rnd()*720,y=rnd()*1200,rad=rnd()*32;
 const alpha=mask(x,y,rad,false), strict=mask(x,y,rad,true);
 assert(strict<=alpha+1e-9);
 if(strict<alpha) strictUpgrade++;
 if(strict>0&&strict<1) fadeBands++;
 if(strict===1) safeOutside++;
 // Any actual sample inside a core requires zero alpha throughout
 // the particle. Sampling checks the geometric bound against both faces.
 for(let j=0;j<40;j++){
  const angle=2*Math.PI*j/40, px=x+rad*Math.cos(angle),py=y+rad*Math.sin(angle);
  for(const f of ell){
   const c=Math.cos(f.theta),s=Math.sin(f.theta),dx=px-f.x,dy=py-f.y;
   const d=Math.hypot((c*dx+s*dy)/f.rx,(-s*dx+c*dy)/f.ry);
   if(d<1){hits++;assert.equal(alpha,0);}
  }
 }
}
const paper=t=>({dy:-1410*Math.pow(t,3), clockwise:6*t*t*t, alpha:1-smooth(.55,1,t)});
assert.equal(paper(.55).alpha,1);
assert.equal(paper(1).alpha,0);
assert(paper(1).dy+625< -640);
assert.equal(paper(1).clockwise,6);
console.log(JSON.stringify({coreChecks:hits,strictUpgrade,fadeBands,safeOutside,totalParticles:8000,resetAt100ms:paper(.1/.35),resetAt350ms:paper(1)},null,2));