'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const P=path.dirname(__dirname), {pid,d}=JSON.parse(fs.readFileSync(path.join(__dirname,'AstraBuild.json'),'utf8'))
assert.equal(d,path.join(P,'圣诞双人真衣留影版_Astra'))
const get=(p)=>fs.readFileSync(p,'utf8').replace(/^\ufeff/,'').replace(/\r\n/g,'\n')
assert.equal(JSON.parse(get(path.join(d,'effect.dyehpj'))).projectID,pid)
const dst=path.join(d,'Assets/Scripts/Snowlight.ts'),sh=path.join(d,'Assets/Materials/NoelTailor.omtl')
const script=get(dst),omtl=get(sh),mat=get(path.join(P,'AstraNoelTailor.omtl'))
assert(script.includes('registeredRaw')&&!script.includes('u_HasLast'))
assert(mat.includes('u_HasLast')&&mat.includes('u_Last'))
for(const [n,z] of [['r3.ts',script],['r3.omtl',omtl]])fs.writeFileSync(path.join(__dirname,n),z)
let s=script
function change(k,z){const pos=s.indexOf(k);assert(pos>=0&&s.indexOf(k,pos+1)<0,k);s=s.slice(0,pos)+z+s.slice(pos+k.length)}
change('  private registeredRaw!:APJS.Texture;',`  private registeredRaw!:APJS.Texture;
  private temporalEdge=false;`)
change('    this.registeredRaw=aligned&&live?live:this.rawWardrobe;',`    this.registeredRaw=aligned&&live?live:this.rawWardrobe;
    this.temporalEdge=aligned&&this.elapsed>.16&&(this.primed||this.clock>.16);`)
change('    k.setTexture("u_Raw",raw);k.setTexture("u_Cape",cape);',`    k.setTexture("u_Raw",raw);k.setTexture("u_Cape",cape);
    // Previous raw is a confidence witness, not a synthetic body layer.
    k.setTexture("u_Last",this.rawWardrobe||raw);
    k.setFloat("u_HasLast",this.temporalEdge?1:0);`)
fs.writeFileSync(sh,mat);fs.writeFileSync(dst,s);console.log('R4 applied to',pid)
