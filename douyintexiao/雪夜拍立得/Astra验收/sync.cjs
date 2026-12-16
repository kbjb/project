'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const P=path.dirname(__dirname), {pid,d}=JSON.parse(fs.readFileSync(path.join(__dirname,'AstraBuild.json'),'utf8'))
assert.equal(d,path.join(P,'圣诞双人真衣留影版_Astra'))
const get=(p)=>fs.readFileSync(p,'utf8').replace(/^\ufeff/,'').replace(/\r\n/g,'\n')
assert.equal(JSON.parse(get(path.join(d,'effect.dyehpj'))).projectID,pid)
const dst=path.join(d,'Assets/Scripts/Snowlight.ts'),sh=path.join(d,'Assets/Materials/NoelTailor.omtl')
const script=get(dst),omtl=get(sh)
assert(!script.includes('registeredRaw'))
for(const [n,z] of [['r2.ts',script],['r2.omtl',omtl]])fs.writeFileSync(path.join(__dirname,n),z)
let s=script
function change(k,z){const pos=s.indexOf(k);assert(pos>=0&&s.indexOf(k,pos+1)<0,k);s=s.slice(0,pos)+z+s.slice(pos+k.length)}
change('  private checked=false;',`  private checked=false;
  private registeredRaw!:APJS.Texture;
  private provider:APJS.RenderTextureProvider|null=null;`)
change('    this.wardrobe=this.dressAssets();',`    this.wardrobe=this.dressAssets();
    // The glass render target's read-only source is share://input.texture:
    // current camera only, never its own composited output or the UI.
    this.provider=this.hudGlassTex?this.hudGlassTex.getControl() as APJS.RenderTextureProvider:null;`)
change('    this.rawReady=!!(this.rawWardrobe&&this.rawWardrobe.getWidth()>8&&this.rawWardrobe.getHeight()>8);',`    // A render-group copy is normally one older GPU pass. A matched
    // algorithm input can reject that stale wrist/sleeve edge using *this*
    // video frame. Do not use an unregistered, landscape or cropped stream.
    const live=this.provider?this.provider.inputTexture:null;
    const aligned=!!(live&&this.rawWardrobe&&live.getWidth()===this.rawWardrobe.getWidth()&&
      live.getHeight()===this.rawWardrobe.getHeight()&&live.getHeight()>8);
    this.registeredRaw=aligned&&live?live:this.rawWardrobe;
    this.rawReady=!!(this.registeredRaw&&this.registeredRaw.getWidth()>8&&this.registeredRaw.getHeight()>8);`)
change('      const renderer=this.hudGlassTex?this.hudGlassTex.getControl() as APJS.RenderTextureProvider:null;\n      const live=renderer?renderer.inputTexture:null;\n      console.log("[Noel] live input: "+(live?live.getWidth()+"x"+live.getHeight():"none"));','      console.log("[Noel] source: "+(aligned?"synchronous":"9001"));')
change('const cape=this.wardrobe[4],raw=this.rawWardrobe||cape,portrait=','const cape=this.wardrobe[4],raw=this.registeredRaw||cape,portrait=')
fs.writeFileSync(dst,s);console.log('R3 applied to',pid)
