const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict')
const {d,pid,rawID,handID,baseHash,baseScene}=JSON.parse(fs.readFileSync(path.join(__dirname,'AstraBuild.json'),'utf8'))
const v5=path.join(path.dirname(__dirname),'圣诞双人终版'),v7=path.join(path.dirname(__dirname),'圣诞双人真衣留影版')
const get=(src,rel)=>fs.readFileSync(path.join(src,rel),'utf8').replace(/\r\n/g,'\n').replace(/^\ufeff/,'')
const hash=(src,rel)=>crypto.createHash('sha256').update(fs.readFileSync(path.join(src,rel))).digest('hex').toUpperCase()
const src='Assets/Scripts/Snowlight.ts',sc='Assets/main.scene',old=get(v5,src),main=get(d,src),scene=get(d,sc)
assert.equal(baseHash,hash(v5,src));assert.equal(baseScene,hash(v5,sc))
assert.equal(hash(v5,'effect.dyehpj'),'D333BE08C1F641BD19C3820BF6C0F77E3771555442BDC30EA7C0E913162698EE')
assert.equal(hash(v7,src),'557C95FD24AB66781E61FFD610F3D7FFCD9430A61455A5337B80FC9230654AFF')
assert.equal(hash(v7,sc),'C45EDBA928ED065D3E66F903B65D66C61313C2DC42D885502C270F8554F91252')
assert.equal(JSON.parse(get(d,'effect.dyehpj')).projectID,pid)
for(const [p,ord,field] of [['NoelWardrobeRaw',9001,'rawWardrobe'],['渲染组输入纹理',9002,'dressedLive']]){
 const asset='Assets/'+p+'.oCaptureFrameJSA',r=JSON.parse(get(d,asset))
 assert.equal(r.properties.captureOrder,ord);assert.equal(r.config.path,p+'.oCaptureFrameJSA')
 assert(scene.includes(field+': {localId: 1, path: custom://'+r.uuid+'}'))
 if(ord===9001)assert.equal(r.uuid,rawID)
 const meta=JSON.parse(get(d,asset+'.extra'))[0];assert.equal(meta.extraType,'JSAssetCaptureFrame')
}
const props=[...main.matchAll(/@serializeProperty (?:[^;\n]*? )?(\w+)!?:(?:APJS\.\w+|boolean|number)(?=[;=])/g)].map(m=>m[1])
const guids=new Set()
for(const f of fs.readdirSync(path.join(d,'Assets'),{recursive:true})){
 if(!f.endsWith('.extra')||f==='main.scene.extra'||f.includes('temp.folder'))continue
 const data=JSON.parse(get(d,'Assets/'+f))[0]
 if(data.guid&&data.guid.a)guids.add(data.guid.a.toLowerCase())
 assert(!/deer_dress_luxe|santa_torso_luxe/.test(f))
}
let links=0
for(const key of props){
 const line=scene.split('\n').find(l=>l.startsWith('            '+key+': '));assert(line,key+' absent')
 const hit=line.match(/path: ([a-zA-Z0-9-]{36})/)
 if(hit){assert(guids.has(hit[1].toLowerCase()),'bad binding '+key+' '+hit[1]);links++}
}
for(const [type,label,key] of [[0,'人像','personMatte'],[1,'头发','hairMatte'],[3,'手部','handMatte'],[4,'服饰','clothMatte']]){
 const f='Assets/'+label+'抠图纹理.segTex',uid=JSON.parse(get(d,f+'.extra'))[0].guid.a
 assert(get(d,f).includes('_segmentationType: '+type));assert(scene.includes(key+': {localId: 1, path: '+uid+'}'))
 if(type===3)assert.equal(uid,handID)
}
const exact=['class Sightline','class GoldDust','class Flurry','class Pendant','class TiltGate','function safeAlpha','  private copyOnce()', '  private processFilm(', '  private cool()', '  private pose(', '  private beginFade()', '  private develop()', '  private soften()']
for(const prefix of exact){
 const getfn=x=>{const i=x.indexOf(prefix);assert(i>=0);const j=x.indexOf(prefix.startsWith('  ')?'\n  }':'\n}',i);assert(j>i);return x.slice(i,j)}
 assert(getfn(old)===getfn(main),'base changed: '+prefix)
}
for(const key of ['victoryOn: true','palmOn: true','pitchOn: true','coolSec: 1.5','flashMs: 120','holdSec: 3','developSec: 0.8','tiltHold: 0.2','printScale: 0.78'])assert(scene.includes(key),key)
for(const key of ['this.gown','this.coat','this.request("tap")','this.waistX'])assert(!main.includes(key))
assert.equal((main.match(/CaptureFrameHelper.captureCameraOutput/g)||[]).length,1)
assert(main.includes('this.poseLock=reason==="victory"'))
console.log(JSON.stringify({baselineUnchanged:true,exactOriginalMethods:exact.length,properties:props.length,externalBindings:links,materials:hash(d,'Assets/Materials/NoelTailor.omtl'),script:hash(d,src),scene:hash(d,sc),pid,rawID}))
