// Twin Switch | deterministic rules & native AGame host, 720x1280, no DOM or network.
require('libs/agame-adapter.js');
const {createExperienceRuntime}=require('./experience-runtime.js');
const {createTouchMapper}=require('./runtime/host-input.js') as typeof import('./runtime/host-input');
const {createGamePlayConfig}=require('./runtime/gameplay-config.js') as typeof import('./runtime/gameplay-config');
const W=720,H=1280,LINE=163,LEAD=1550,V=(W-LINE)/LEAD,END=18000;
const ZONES:number[][]=[
[1680,2030,0,1],[2190,2640,1,1],[3240,3500,0,0],[3400,3880,1,0],
[4380,4770,0,1],[5200,5490,1,0],[5600,6020,0,0],[6410,6740,1,1],
[7070,7400,0,0],[7250,7900,1,0],[8240,8510,0,1],[8800,9150,1,0],
[9440,9660,0,1],[9810,10290,1,1],[10600,10900,0,0],[11180,11540,1,1],
[11820,12100,0,0],[12260,12720,1,0],[13000,13300,0,1],[13580,13880,1,0],
[14160,14420,0,1],[14550,14960,1,1],[15220,15510,0,0],[15770,16040,1,1],
[16300,16570,0,0],[16830,17240,1,1],[17000,17540,0,1]];
type Round={t:number;bit:number;last:number;count:number;passed:number;status:string;hit:number;early:boolean};
function fresh():Round{return {t:0,bit:0,last:-9999,count:0,passed:0,status:'play',hit:-1,early:false}}
// Cross every interval since the last event. A frame skip cannot skip a gate.
function advance(s:Round,until:number,inclusive=true){
 if(s.status!=='play')return;
 const next=Math.max(s.t,Math.min(END,until));
 let moment=next,hit=-1;
 for(let k=0;k<ZONES.length;k++){
  const z=ZONES[k];if(z[0]>next)break;
  if(s.bit===z[3]||z[1]<=s.t||(!inclusive&&z[0]===next))continue;
  const when=Math.max(s.t,z[0]);if(hit<0||when<moment){hit=k;moment=when}
 }
 s.t=moment;
 s.passed=0;for(const z of ZONES)if(z[1]<=moment)s.passed++;
 if(hit>=0){s.hit=hit;s.status='lost'}else if(moment===END)s.status='won';
}
function swap(s:Round,at:number){
 at=Math.max(s.t,at);
 const allowed=at-s.last>=120;advance(s,at,!allowed);
 if(s.status!=='play'||!allowed)return false;
 s.bit^=1;s.count++;s.last=at;advance(s,at);
 if(s.hit>=0)s.early=true;
 return true;
}
function setupTwin(){
 const readConfig=():AGameConfig=>{try{return JSON.parse(tt.getFileSystemManager().readFileSync('game.config.json','utf8')) as AGameConfig}catch{return {gamePlayConfig:{}}}};
 const cfg=readConfig(),xp=createExperienceRuntime({seed:'twins-r1',maxEvents:180,contract:cfg.experienceContract});
 const host=window.canvas||document.getElementById('gameCanvas');
 if(!host)throw new Error('Host canvas not found');host.width=W;host.height=H;
 const context=host.getContext('2d');if(!context)throw new Error('Canvas 2D unavailable');
 const c:CanvasRenderingContext2D=context;
 let disposed=false,idle=true,s=fresh(),raf=0,epoch=0,finishAt=0,ready=false,lastGate=-1000,nextSample=0;
 let tip='开拍后点屏，两人同时换轨';
 const live=createGamePlayConfig(cfg,{standbyText:(v:string)=>{tip=v}});
 let mapTouch=createTouchMapper();
 const amber='#ffbd64',ice='#68ebff',red='#ff395a',milk='#fff8e9',ink='#09142c';
 const lane=(p:number,b:number)=>(p?744:337)+b*140;
 function box(x:number,y:number,w:number,h:number,col:string){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function txt(v:string,x:number,y:number,f:number,col=milk,align:AGameCanvasTextAlign='center'){
  c.font='bold '+f+'px sans-serif';c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.fillText(v,x,y)
 }
 function line(x:number,y:number,u:number,v:number,col:string,w:number){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 function dot(x:number,y:number,r:number,col:string){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}

 // Prepared, local sprites. Never allocate image/audio handles in a frame.
 const keys=['sun','moon','sunset','midnight','wall','rail','rail_b','logo'];
 const sprites:Record<string,HTMLImageElement>={},loaded:Record<string,boolean>={};
 let received=0;
 for(const key of keys){
  const im=tt.createImage();sprites[key]=im;
  im.onload=()=>{if(!disposed&&!loaded[key]){loaded[key]=true;received++;if(received===keys.length)console.log('TWIN art ready '+received)}};
  im.onerror=()=>{if(!disposed)console.error('TWIN unavailable image '+key)};
  im.src='assets/'+key+'.png'
 }
 const clips:Record<string,tt.InnerAudioContext>={};
 const soundKeys=['swap','pass','crash','win'];
 if(typeof tt.createInnerAudioContext==='function')for(const key of soundKeys){
  try{
   const ctx=tt.createInnerAudioContext();
   ctx.loop=false;ctx.volume=key==='pass'?0.46:key==='crash'?0.70:0.82;ctx.obeyMuteSwitch=true;
   if(typeof ctx.onError==='function')ctx.onError(()=>{if(!disposed)console.warn('TWIN audio unavailable '+key)});
   ctx.src='assets/'+key+'.mp3';clips[key]=ctx
  }catch{console.warn('TWIN no audio '+key)}
 }
 function play(key:string){const audio=clips[key];if(!audio||disposed)return;try{audio.stop();audio.play()}catch{console.warn('TWIN muted '+key)}}
 function stopSound(){for(const key of soundKeys){try{clips[key]?.stop()}catch{}}}
 function releaseArt(){
  for(const key of soundKeys){try{clips[key]?.destroy()}catch{}}
  for(const k of keys){sprites[k].onload=null;sprites[k].onerror=null}
 }
 function sprite(k:string,x:number,y:number,w:number,h:number){
  if(!loaded[k])return false;
  c.drawImage(sprites[k],Math.round(x),Math.round(y),Math.round(w),Math.round(h));return true
 }
 function badge(x:number,y:number,w:number,h:number,col:string,r=12){
  c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w,y);c.lineTo(x+w-r,y+h);c.lineTo(x,y+h);c.closePath();c.fillStyle=col;c.fill()
 }
 function arc(x:number,y:number,r:number,col:string,w=4){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function digit(n:number){return (n<10?'0':'')+n}
 function stagePhoto(p:number,t:number){
  const y=p?627:218,base=p?ice:amber,clock=idle?0:t;
  box(0,y,W,355,p?'#0b2541':'#3c1d36');
  sprite(p?'midnight':'sunset',-12-42*clock/END,y,775,357);
  // Lane textures travel at play speed while the city is farther away.
  for(let b=0;b<2;b++){
   const yy=lane(p,b),offset=(clock*V)%720;
   box(0,yy-45,W,90,'rgba(8,10,28,0.31)');
   if(sprite(p?'rail_b':'rail',-offset,yy+46,720,18)){if(offset>0)sprite(p?'rail_b':'rail',720-offset,yy+46,720,18)}
   else box(0,yy+46,W,4,base);
   for(let j=0;j<3;j++){
    const x=720-((clock*.25+j*242+p*35+b*29)%744);
    box(x,yy-36,26,2,p?'rgba(115,224,248,0.35)':'rgba(255,224,165,0.35)')
   }
  }
  badge(22,y+11,124,42,ink);
  txt(p?'B  下屏':'A  上屏',82,y+31,25,base);
  c.globalAlpha=.68;line(LINE,y+30,LINE,y+321,milk,2);c.globalAlpha=1;
  for(let j=0;j<2;j++){
   const yy=lane(p,j);dot(LINE,yy,9,ink);arc(LINE,yy,9,base,3)
  }
 }
 function danger(x:number,y:number,w:number,hot:boolean,past:boolean){
  if(past)c.globalAlpha=.33;
  // Left/right edge always coincides with the collision interval.
  if(!sprite('wall',x,y-49,w,98)){box(x,y-46,w,92,red);txt('X',x+w*.5,y,49)}
  if(hot){box(x,y-47,4,94,milk);box(x,y-47,w,3,red);box(x,y+44,w,3,red)}
  c.globalAlpha=1
 }
 function gateLayer(p:number,t:number){
  if(idle){
   danger(p?486:369,lane(p,p),p?145:112,true,false);
   danger(652,lane(p,1-p),90,false,false); return
  }
  for(let k=0;k<ZONES.length;k++){
   const g=ZONES[k];if(g[2]!==p||g[0]-t>LEAD||g[1]-t < -465)continue;
   const x=LINE+V*(g[0]-t),w=V*(g[1]-g[0]),yy=lane(p,g[3]^p^1);
   const hot=(g[3]!==s.bit&&t<=g[0]);
   if(hot&&x>LINE+6){
    const u=Math.min(1,Math.max(0,1-(g[0]-t)/1050));
    c.globalAlpha=.2+.6*u;
    for(let q=LINE+17;q<x-7;q+=28)box(q,yy-2,Math.min(15,x-3-q),4,'#ff7a77');
    c.globalAlpha=1;
    // A slanted danger pennant at the LEADING edge, never a fake gate.
    if(x>LINE+70&&x>210){
     badge(x-20,yy-72,41,28,'#fd3554',7);txt('!',x,yy-59,24,milk)
    }
   }
   danger(x,yy,w,hot,g[1]<=t)
  }
 }

 function rider(p:number,t:number,now:number){
  const y=lane(p,s.bit^p),base=p?ice:amber,age=s.t-s.last,lost=s.hit>=0&&ZONES[s.hit][2]===p;
  const bob=idle?2*Math.sin(now*.004+p*2):s.status==='play'?1.4*Math.sin(t*.041):0;
  if(!idle&&age<145&&s.status==='play'){
   const a=age/145,old=lane(p,s.bit^p^1);
   c.globalAlpha=.43*(1-a);
   sprite(p?'moon':'sun',LINE-127-35*a,old-48+(y-old)*a*.40,132,99);
   line(LINE-89,old,LINE-59,y,base,10);
   c.globalAlpha=1;arc(LINE,y,12+a*40,base,4)
  }
  if(!lost){
   const d=idle?0:Math.sin(t*.06)*13;
   line(0,y+8,LINE-54+d,y+8,base,5);line(17,y+21,LINE-69+d,y+21,milk,3)
  }
  if(!sprite(p?'moon':'sun',LINE-124,y-51+bob,133,100)){box(LINE-90,y-24,90,48,base)}
  dot(LINE,y,11,ink);dot(LINE,y,8,lost?red:milk);dot(LINE,y,4,lost?milk:base);
  if(lost){
   const u=Math.max(0,Math.min(1,(now-finishAt)/410));
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5,r=24+(j%2===1?31:48)*u,dx=Math.cos(a),dy=Math.sin(a);
    line(LINE+dx*r,y+dy*r,LINE+dx*(r+13),y+dy*(r+13),j%2===0?red:milk,5)
   }
   arc(LINE,y,19+12*u,red,6)
  }
 }
 function header(now:number){
  const won=s.status==='won',over=s.status!=='play';
  if(idle){
   if(!sprite('logo',50,100,578,126))txt('别按错，两个都得活',337,167,48);
  }else{
   const t=(s.t/1000).toFixed(2);
   if(over){
    const message=won?'两个都活下来了！':(ZONES[s.hit][2]?'下屏撞闸':'上屏撞闸');
    txt(message,43,131,won?42:49,won?ice:'#ff899b','left');
    txt(t+' 秒',610,131,39,milk,'right');
    txt('通过 '+s.passed+' / 27 闸    ·    换轨 '+s.count+' 次',319,187,26,milk)
   }else{
    txt('双屏换轨',43,113,32,milk,'left');
    txt('存活  '+t+' s',44,166,38,milk,'left');
    txt(digit(s.passed)+' / 27',606,155,55,now-lastGate<180?amber:ice,'right');
    txt('双人过闸',605,101,23,'#adc3de','right');
    for(let j=0;j<27;j++){
     const x=44+j*21;
     box(x,197,17,8,j<s.passed?(ZONES[j][2]?ice:amber):'#34425a')
    }
   }
  }
 }
 function middle(now:number){
  const over=s.status!=='play',won=s.status==='won';
  box(0,565,W,66,ink);
  if(idle){
   txt(tip,341,598,34,milk)
  }else if(over){
   const reason=won?'27 道闸，双双到站':s.early?'换早了！闸尾还没走':'换晚了！闸头已到线';
   txt(reason,343,598,34,won?ice:milk)
  }else{
   const stage=s.t<4070?'01   双线起步':s.t<7960?'02   错峰通行':s.t<12720?'03   忍住半拍':'04   连续换轨';
   const flash=now-lastGate<170;
   txt(stage,48,598,30,milk,'left');
   txt('换轨 '+digit(s.count),602,598,32,flash?amber:ice,'right');
   for(let n=0;n<3;n++){
    const x=307+n*33;
    line(x,587,x+10,598,flash?amber:'#536589',5);line(x+10,598,x,609,flash?amber:'#536589',5)
   }
  }
 }
 function footer(now:number){
  const won=s.status==='won';
  if(idle){
   txt('躲开红闸  ·  两人都要撑满 18 秒',337,1021,30,milk);
   txt('27  道闸     /     一次失误即出局',337,1070,24,'#92a9c8')
  }else if(s.status==='play'){
   txt(s.t<3100?'点屏换轨，车头白点别碰红闸':s.t<6700?'闸尾离开白线，才能换回来':'两人都要撑过 18 秒',335,1025,29,milk);
   box(67,1068,537,6,'#203550');box(67,1068,Math.round(537*s.t/END),6,ice)
  }else{
   const active=now-finishAt>=630;
   badge(110,997,459,70,active?(won?amber:ice):'#243554',18);
   txt(active?'点屏再来一局':'回看撞线一刻'.replace('撞线',won?'冲线':'撞线'),340,1032,33,active?ink:milk);
   if(won){
    const u=Math.min(1,Math.max(0,(now-finishAt)/1900));
    if(u<1)for(let k=0;k<44;k++){
     const x=30+((k*269)%660)+Math.sin(k+u*9)*32,y=-41+u*(1300+(k%6)*100)-((k*73)%330);
     box(x,y,6+k%9,11,k%3===0?ice:k%3===1?amber:milk)
    }
   }
  }
 }
 function paint(now:number){
  box(0,0,W,H,ink);
  // Draw the sky and road beneath the interactive plane. Motion is not collision.
  for(let p=0;p<=1;p++){stagePhoto(p,s.t);gateLayer(p,s.t);rider(p,s.t,now)}
  header(now);middle(now);footer(now)
 }

 function begin(now:number,retry=false){
  xp.startRun(retry?'Restart':'RecordStart');stopSound();
  s=fresh();epoch=now;finishAt=0;idle=false;lastGate=-1000;nextSample=0;
  mapTouch=createTouchMapper();xp.state('PLAYING');xp.boundsSample({left:0,top:0,right:W,bottom:H});
  xp.ready({target:'both'});console.log('TWIN start '+(retry?'retry':'record')+' '+now)
 }
 function transition(now:number,touch:boolean){
  if(disposed||idle)return;
  if(s.status!=='play'){
   if(touch&&now-finishAt>=630){xp.recover('retry',{passed:s.passed});begin(now,true)}
   return
  }
  const old=s.passed,at=Math.max(now-epoch,s.t);
  if(touch){
   const accepted=swap(s,at);
   if(accepted){
    xp.input('tap',{at});xp.effect('exchange',{bit:s.bit});if(s.hit<0)play('swap');
    console.log('TWIN tap '+s.count+' @'+at)
   }
  }else advance(s,at);
  if(old!==s.passed){
   xp.progress(s.passed,{gate:s.passed});lastGate=now;
   if(s.hit<0&&s.passed<ZONES.length)play('pass');
  }
  if(s.status!=='play'){
   finishAt=now;const won=s.status==='won';
   xp.state(won?'WON':'LOST');xp.complete(won?'clear':'crash',{time:s.t,gate:s.hit,swaps:s.count});
   play(won?'win':'crash');
   console.log('TWIN '+s.status+' @'+s.t+' gate='+s.hit+' early='+s.early+' passed='+s.passed)
  }
 }
 function down(evt:AGameTouchEvent){
  if(disposed||idle)return;
  const pts=mapTouch(evt,W,H);if(pts&&pts.length>0)transition(Date.now(),true)
 }
 function pointer(_evt:AGamePointerEvent){if(!disposed&&!idle)transition(Date.now(),true)}
 const ttTouch=typeof tt.onTouchStart==='function';
 if(ttTouch)tt.onTouchStart(down);else host.addEventListener('pointerdown',pointer);
 const handle=tt.onEffectEvent(e=>{
  if(disposed)return;let a:unknown;try{a=JSON.parse(e.args)}catch{return}
  if(!Array.isArray(a)||a[0]!==2200)return;
  if(a[1]===1)begin(Date.now());
  if(a[1]===0||a[1]===2){idle=true;s=fresh();finishAt=0;lastGate=-1000;stopSound();xp.state('STANDBY')}
 });
 function frame(){
  if(disposed)return;
  const now=Date.now();transition(now,false);paint(now);
  if(!ready){xp.renderReady({width:W,height:H});ready=true}
  if(!idle&&nextSample<3&&s.t>=nextSample*560){xp.sample({objects:6+ZONES.filter(z=>z[0]-s.t<=LEAD&&z[1]>s.t).length,triangles:0});nextSample++}
  raf=window.requestAnimationFrame(frame)
 }
 frame();
 return ()=>{if(disposed)return;disposed=true;window.cancelAnimationFrame(raf);
  if(typeof tt.offEffectEvent==='function')tt.offEffectEvent(handle);
  if(!ttTouch&&host)host.removeEventListener?.('pointerdown',pointer);
  live.dispose();stopSound();releaseArt()
 }
}
const disposeTwins=setupTwin();
const twinScope=globalThis as unknown as {game?:{destroy:()=>void;runDestroy:()=>void}};
twinScope.game={destroy:disposeTwins,runDestroy:disposeTwins};
