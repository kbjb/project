'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const P=path.dirname(__dirname), {pid,d}=JSON.parse(fs.readFileSync(path.join(__dirname,'AstraBuild.json'),'utf8'))
assert.equal(d,path.join(P,'圣诞双人真衣留影版_Astra'))
const get=(p)=>fs.readFileSync(p,'utf8').replace(/^\ufeff/,'').replace(/\r\n/g,'\n')
assert.equal(JSON.parse(get(path.join(d,'effect.dyehpj'))).projectID,pid)
const dst=path.join(d,'Assets/Scripts/Snowlight.ts'),sh=path.join(d,'Assets/Materials/NoelTailor.omtl')
const script=get(dst),omtl=get(sh),newmat=get(path.join(P,'AstraNoelTailor.omtl'))
assert(!script.includes('poseLock'))
for(const [n,z] of [['r1.ts',script],['r1.omtl',omtl]])fs.writeFileSync(path.join(__dirname,n),z)
let s=script
function change(k,z){const pos=s.indexOf(k);assert(pos>=0&&s.indexOf(k,pos+1)<0,k);s=s.slice(0,pos)+z+s.slice(pos+k.length)}
change('  private checked=false;',`  private checked=false;
  private poseLock=false; private flashHit=false;`)
change('    this.tSpark=0;\n    for(let i=0;i<this.sparks.length;i++)',`    // A held V can drop the instant the ring closes. Lock the dressed 9001
    // image on that very render, never hundreds of ms later at the flash.
    // The same immutable still is revealed at the end of the 120 ms flash.
    this.poseLock=reason==="victory";this.flashHit=false;
    this.selector.resetVisuals();
    this.tSpark=this.poseLock?.061:0;
    for(let i=0;i<this.sparks.length;i++)`)
change('      if(!this.captured&&this.clock>=this.peak){\n        // GPU copy happens once in AFTER_RENDER, never sample it on this frame.\n        this.copyOnce();a=1;',`      if(!this.captured&&this.poseLock)this.copyOnce();
      if(!this.flashHit&&this.clock>=this.peak){
        this.flashHit=true;
        if(!this.captured)this.copyOnce();
        a=1;`)
change('      this.checked=true;\n      console.log',`      this.checked=true;
      const renderer=this.hudGlassTex?this.hudGlassTex.getControl() as APJS.RenderTextureProvider:null;
      const live=renderer?renderer.inputTexture:null;
      console.log("[Noel] live input: "+(live?live.getWidth()+"x"+live.getHeight():"none"));
      console.log`)
const ri=s.indexOf('    for(let i=0;i<2;i++){\n      const j=selected[i];if(j<0)continue;\n      const player=players[j], f=result.getFaceBaseInfo(i);')
const rj=s.indexOf('    for(let i=0;i<2;i++){\n      if(!players[i].active)',ri)
assert(ri>0&&rj>ri)
const render=s.slice(ri,rj)
s=s.slice(0,ri)+s.slice(rj)
change('    if(v.trigger!=="")this.request(v.trigger);\n    this.redrawUI();','    if(v.trigger!=="")this.request(v.trigger);\n'+render+'    this.redrawUI();')
assert(s.includes('if(!this.captured&&this.poseLock)')&&s.includes('a=1;')&&s.includes('this.clock=2;this.rest='))
fs.writeFileSync(sh,newmat);fs.writeFileSync(dst,s);console.log('native script and material R2 applied to',pid)
