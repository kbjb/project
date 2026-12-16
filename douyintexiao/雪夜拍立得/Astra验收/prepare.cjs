'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const P=path.dirname(__dirname), v5=path.join(P,'圣诞双人终版'), v7=path.join(P,'圣诞双人真衣留影版')
const name='圣诞双人真衣留影版_Astra', d=path.join(P,name)
const file=(d,r)=>path.join(d,r),get=(d,r)=>fs.readFileSync(file(d,r),'utf8').replace(/^\ufeff/,'').replace(/\r\n/g,'\n')
const write=(r,t)=>{const f=file(d,r);assert(f.startsWith(d+path.sep));fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,t)}
const json=t=>JSON.stringify(t,null,2)
const sha=(r)=>crypto.createHash('sha256').update(fs.readFileSync(path.join(v5,r))).digest('hex').toUpperCase()
assert.equal(sha('Assets/Scripts/Snowlight.ts'),'E08D3EB463D091DA71C7A541DB7E86670A81049D7BCE216D36FCF02C161B1C1E')
assert.equal(sha('Assets/main.scene'),'E70F8A4B84111ED56826A8D45322605B5B22548A2D3CED61ABC2A41153346878')
assert(!fs.existsSync(d),'Do not overwrite a project')
const pid=crypto.randomUUID(),rawID=crypto.randomUUID(), handID=crypto.randomUUID()
const omitted=/^((deer_dress|santa_torso)_luxe|mode_\w+|渲染纹理 \((14|15)\))\.(png|rt)(\.extra)?$/i
for (const r of ['Assets','Library/CompiledScripts/Types','Graph','Icon','EffectSettings','EventChains','tsconfig.json','Record']){
 if(!fs.existsSync(file(v5,r)))continue
 fs.cpSync(file(v5,r),file(d,r),{recursive:true,dereference:false,filter:s=>{
   const n=path.basename(s)
   assert(!fs.lstatSync(s).isSymbolicLink())
   return n!=='temp.folder' && n!=='temp.folder.extra' && !omitted.test(n)
 }})
}
const props=JSON.parse(get(v5,'effect.dyehpj'))
props.name=name;props.projectID=pid;props.previewProjID='';props.lastModified=new Date().toUTCString()
if(props.LastVideoInput)delete props.LastVideoInput
const capture=JSON.parse(get(v5,'Assets/渲染组输入纹理.oCaptureFrameJSA'))
assert.equal(capture.properties.captureOrder,9002)
capture.uuid=rawID;capture.properties.captureOrder=9001;capture.config.path='NoelWardrobeRaw.oCaptureFrameJSA'
const newRaw='Assets/'+capture.config.path
write(newRaw,JSON.stringify(capture))
const rawMeta=JSON.parse(get(v5,'Assets/渲染组输入纹理.oCaptureFrameJSA.extra'));rawMeta[0].guid.a=crypto.randomUUID()
rawMeta[0].name='NoelWardrobeRaw';rawMeta[0].resourceFilePath=file(d,newRaw);write(newRaw+'.extra',json(rawMeta))
const handFile='Assets/手部抠图纹理.segTex'
const rand64=()=>crypto.randomBytes(8).readBigUInt64LE().toString()
const hm=get(v5,'Assets/服饰抠图纹理.segTex').replace('服饰抠图纹理','手部抠图纹理').replace('_segmentationType: 4','_segmentationType: 3').replace(/guid: \{a: \d+, b: \d+\}/g,()=> 'guid: {a: '+rand64()+', b: '+rand64()+'}').replace(/AlSubGraph_[0-9a-f]+/,'AlSubGraph_'+crypto.randomBytes(12).toString('hex'))
assert(hm.includes('_segmentationType: 3')&&hm.includes('_handseg_whichface:\n      - 0\n      - 1'));write(handFile,hm)
const meta=JSON.parse(get(v5,'Assets/服饰抠图纹理.segTex.extra'))
meta[0].guid.a=handID;meta[0].name='手部抠图纹理';write(handFile+'.extra',json(meta))
const extra=['victoryOn: true','palmOn: true','pitchOn: true','rawWardrobe: {localId: 1, path: custom://'+rawID+'}','handMatte: {localId: 1, path: '+handID+'}']
for(const [suffix,prop] of Object.entries({active:'uiActive',camera:'uiCamera',modes:'uiModes',ring:'uiRing'})){
 const orig='Assets/noel_v7_'+suffix+'.png',to='Assets/noel_astra_'+suffix+'.png',guid=crypto.randomUUID()
 const meta=JSON.parse(get(v7,orig+'.extra'));meta[0].guid.a=guid;meta[0].name=path.basename(to,'.png');meta[0].resourceFilePath=file(d,to)
 const input=file(P,'AstraInputs/noel_astra_'+suffix+'.png'); write(to,fs.readFileSync(fs.existsSync(input)?input:file(v7,orig)));write(to+'.extra',json(meta))
 extra.push(prop+': {localId: 1, path: '+guid+'--'+guid+'.png}')
}
const scene=get(v5,'Assets/main.scene').replace(/^            (?:coat|gown|tagAuto|tagDeer|tagSanta|backup8|backup9): [^\n]+\n/gm,'').replace('            white: {localId: 19}','            '+extra.join('\n            ')+'\n            white: {localId: 19}')
assert(scene.includes('custom://'+rawID)&&!scene.includes('            gown:'));write('Assets/main.scene',scene)
const fallback=get(v5,'Assets/Materials/NoelFallback.omtl')
const replaceCape='        vec4 bowOnly(vec2 p){\n            vec4 a=vec4(0);\n'+fallback.slice(fallback.indexOf('                float d=min(sdEllipse(p,vec2(.402'),fallback.indexOf('            }else {\n                for(int i=0;i<5;i++)'))+'            return a;\n        }\n'
assert(replaceCape.includes('gold(.94)'))
const tiny=fallback.replace(/        vec4 garment\([\s\S]*?(?=        vec4 hat\()/,replaceCape).replace('garment(p,1.0,1.0)','bowOnly(p)').replace(/            if\(mode<8\.5\).*\n            if\(mode<9\.5\).*\n/,'            if(mode<9.5)return vec4(0.0);\n')
assert(!tiny.includes('garment('));write('Assets/Materials/NoelFallback.omtl',tiny)
for(const r of fs.readdirSync(file(d,'Assets'),{recursive:true})){
 if(!r.endsWith('.extra')||r==='main.scene.extra')continue
 const fn='Assets/'+r;let data=JSON.parse(get(d,fn)),changed=false
 for(const t of data){
  if(t.resourceFilePath&&!t.resourceFilePath.includes('\\Plugins\\')){t.resourceFilePath=file(d,fn.slice(0,-6));changed=true}
 }
 if(changed)write(fn,json(data))
}
write('effect.dyehpj',json(props))
fs.writeFileSync(file(__dirname,'AstraBuild.json'),json({pid,rawID,handID,baseHash:sha('Assets/Scripts/Snowlight.ts'),baseScene:sha('Assets/main.scene'),d}))
console.log({d,pid,rawID,handID,n:fs.readdirSync(file(d,'Assets')).length})