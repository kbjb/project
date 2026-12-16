const f=require('node:fs'),x=require('node:crypto');
const ts=require(String.raw`E:\tool\douyin ar\Douyin AR\Resources\BuiltinResource\McpTool\agame-kernel\node_modules\agame-typescript\lib\typescript.js`);
function index(path){
 const u=ts.createSourceFile(path,f.readFileSync(path,'utf8'),ts.ScriptTarget.ES2020,true);
 const map={};for(const n of u.statements){
  if(ts.isClassDeclaration(n)){
   map[n.name.text]=n.getText(u);
   for(const m of n.members)if(m.name)map[n.name.text+'.'+m.name.getText(u)]=m.getText(u);
  }else if(ts.isFunctionDeclaration(n)&&n.name)map[n.name.text]=n.getText(u);
 }
 return map;
}
const old=index(process.argv[2]), now=index(process.argv[3]);
for(const name of ['Sightline','Flurry','GoldDust','Pendant','TiltGate','safeAlpha','Snowlight.track','Snowlight.request','Snowlight.copyOnce','Snowlight.beginFade','Snowlight.pose','Snowlight.processFilm','Snowlight.onStart']){
 console.log(name,old[name]&&now[name]&&old[name]===now[name]?'unchanged':(!old[name]||!now[name]?'missing':'changed'));
}