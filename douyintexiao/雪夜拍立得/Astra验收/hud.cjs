'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const P=path.dirname(__dirname), v5=path.join(P,'圣诞双人终版')
const {d,pid}=JSON.parse(fs.readFileSync(path.join(__dirname,'AstraBuild.json'),'utf8'))
assert.equal(d,path.join(P,'圣诞双人真衣留影版_Astra'))
const get=(d,r)=>fs.readFileSync(path.join(d,r),'utf8').replace(/^\ufeff/,'').replace(/\r\n/g,'\n')
const write=(r,t)=>{const f=path.join(d,r);assert(f.startsWith(d+path.sep));fs.writeFileSync(f,t)}
assert.equal(JSON.parse(get(d,'effect.dyehpj')).projectID,pid)
const json=t=>JSON.stringify(t,null,2),rand64=()=>crypto.randomBytes(8).readBigUInt64LE().toString()
const src=get(d,'Assets/Materials/NoelBokehMask.omtl')
const shader=src.slice(0,src.indexOf('        uniform vec4 u_Face0;')).replace('"NoelBokehMask"','"AstraGlass"')+[
'        uniform vec4 u_Box;',
'        vec4 applyLight(vec2 uv){',
'            vec2 d=vec2(1.0/720.0,1.0/1280.0);',
'            vec2 px=(uv-.5)*u_Box.zw;',
'            vec2 at=.5+(u_Box.xy+px)*d;',
'            vec3 c=texture(_MainTex,at).rgb*.20;',
'            vec2 u=d*4.1;vec2 a=vec2(u.x,0.);vec2 b=vec2(0.,u.y);',
'            c+=.12*(texture(_MainTex,at-a).rgb+texture(_MainTex,at+a).rgb+texture(_MainTex,at-b).rgb+texture(_MainTex,at+b).rgb);',
'            c+=.08*(texture(_MainTex,at+u).rgb+texture(_MainTex,at-u).rgb+texture(_MainTex,at+vec2(u.x,-u.y)).rgb+texture(_MainTex,at+vec2(-u.x,u.y)).rgb);',
'            float r=.402*u_Box.w;',
'            float dist=length(vec2(max(0.,abs(px.x)-.5*u_Box.z+r+4.),px.y))-r;',
'            return vec4(c+.024,1.-smoothstep(0.,1.25,dist));',
'        }',
''].join('\n')+src.slice(src.indexOf('    #pragma end',src.indexOf('        vec4 applyLight')))
assert(shader.includes('void fragment')&&shader.includes('AstraGlass'))
const matname='Assets/Materials/AstraGlass.omtl',rgname='Assets/胶囊磨砂.rt'
const mat=JSON.parse(get(d,'Assets/Materials/NoelBokehMask.omtl.extra')),rt=JSON.parse(get(d,'Assets/渲染纹理 (13).rt.extra'))
const mid=crypto.randomUUID(),rid=crypto.randomUUID()
mat[0].name='AstraGlass';mat[0].guid.a=mid;rt[0].name='胶囊磨砂';rt[0].guid.a=rid
const glass=get(d,'Assets/渲染纹理 (13).rt').replace('渲染纹理 (13)','胶囊磨砂').replace('width: 256','width: 480').replace('height: 80','height: 60').replace(/guid: \{a: \d+, b: \d+\}/g,()=> 'guid: {a: '+rand64()+', b: '+rand64()+'}')
const scene=get(d,'Assets/main.scene')
assert(!scene.includes('hudGlass:'))
write(matname,shader);write(matname+'.extra',json(mat));write(rgname,glass);write(rgname+'.extra',json(rt))
write('Assets/main.scene',scene.replace('            victoryOn: true',[
'            hudGlass: {localId: 1, path: '+mid+'--'+mid+'.material}',
'            hudGlassTex: {localId: 1, path: '+rid+'}',
'            dyeStrength: 0.98',
'            victoryOn: true'].join('\n')))
console.log('Glass',mid,rid)