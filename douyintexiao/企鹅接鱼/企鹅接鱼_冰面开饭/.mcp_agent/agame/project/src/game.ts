// 企鹅接鱼 · 冰面开饭 | 独立原生 AGame 作品
// 所有玩法由开拍事件开启；不依赖网络、摄像头取样、第三方包或计时器。
require('libs/agame-adapter.js');
const {createExperienceRuntime} = require('./experience-runtime.js');
const {createTouchMapper} = require('./runtime/host-input.js') as typeof import('./runtime/host-input');
const {createGamePlayConfig} = require('./runtime/gameplay-config.js') as typeof import('./runtime/gameplay-config');

const createIceCatch = () => {
  const host = window.canvas || document.getElementById('gameCanvas');
  if (!host) throw new Error('IceCatch: host canvas missing');
  const surface = host;
  const W = 450, H = 800, C = 214, R = 1.6, barY = 548, mouth = 195;
  surface.width = 720; surface.height = 1280;
  const context = surface.getContext('2d');
  if (!context) throw new Error('IceCatch: Canvas2D unavailable');
  const g = context;
  const tau = Math.PI * 2, allTime = 12, flight = .68;
  const clamp = (x:number,lo:number,hi:number) => Math.max(lo, Math.min(hi,x));
  const sat = (n:number) => clamp(n,0,1);
  const mix = (a:number,b:number,t:number) => a+(b-a)*t;
  const log = (s:string) => {
    try { if (typeof console !== 'undefined' && typeof console.log === 'function') console.log('[IceCatch] '+s); }
    catch { /* Preview may not have a console. */ }
  };
  const read = ():AGameConfig => {
    try { return JSON.parse(tt.getFileSystemManager().readFileSync('game.config.json','utf8')) as AGameConfig; }
    catch { return {gamePlayConfig:{}}; }
  };
  const config=read(), controls=(config.gamePlayConfig||{}) as Record<string,AGameConfigValue>;
  const audit=createExperienceRuntime({seed:'ice-bay',maxEvents:192,contract:config.experienceContract});
  let need=clamp(Math.round(Number(controls.goalCount?.value)||6),5,10);
  let speed=clamp(Number(controls.paddleSpeed?.value)||550,500,860);
  let snow=controls.snowOn?.value!==false, soundOn=controls.effectsOn?.value!==false;
  let gone=false, frameHandle=0, rendered=false, loaded=0;
  const imgs:Record<string,HTMLImageElement>={}, ok:Record<string,boolean>={};
  const assets:Record<string,string>={
    bay:'assets/lagoon.png', frame:'assets/frame.png', paddle:'assets/paddle.png',
    gold:'assets/fish.png', goal:'assets/goal.png', hero:'assets/penguin.png', spark:'assets/burst.png'
  };
  for (const name of Object.keys(assets)) {
    const im=typeof tt.createImage==='function'?tt.createImage():new Image();
    imgs[name]=im;
    im.onload=()=>{ if(!gone){ok[name]=true; loaded+=1; if(loaded===7) log('art ready 7/7');} };
    im.onerror=()=>{ if(!gone) log('image missing: '+name); };
    im.src=assets[name];
  }
  const cues:Record<string,tt.InnerAudioContext>={};
  const files:Record<string,string>={
    lift:'assets/bounce.mp3', catch:'assets/catch.mp3', combo:'assets/combo.mp3', finish:'assets/finish.mp3'
  };
  for (const name of Object.keys(files)) {
    try {
      const a=tt.createInnerAudioContext();
      a.loop=false; a.autoplay=false; a.volume=name==='lift'? 0.52:.75;
      if(typeof a.onError==='function') a.onError(()=>{if(!gone) log('audio error '+name);});
      a.src=files[name]; cues[name]=a;
    } catch { log('audio unavailable '+name); }
  }
  function cue(name:string) {
    if(!soundOn||gone||!cues[name]) return;
    try { const a=cues[name]; a.stop(); a.play(); audit.effect('cue',{name}); }
    catch { log('play failed '+name); }
  }
  function hush(){for(const key of Object.keys(cues)){try{cues[key].stop();}catch{}}}
  const live=createGamePlayConfig(config,{
    goalCount:(v:number)=>{need=clamp(Math.round(v),5,10);},
    paddleSpeed:(v:number)=>{speed=clamp(v,500,860);},
    snowOn:(v:boolean)=>{snow=v;},
    effectsOn:(v:boolean)=>{soundOn=v;if(!v)hush();}
  });
  type Phase='idle'|'play'|'result';
  type Fish={lane:number;x:number;born:number;hit:number;arrive:number;state:0|1|2|3};
  // 0 下落，1 已弹起（尚未计分），2 已入筐，3 漏接；只能发生 0→1→2 或 0→3。
  const stamps=[1.60,2.94,4.20,5.38,6.50,7.58,8.60,9.52,10.40,11.22];
  const orders=[
    [1,0,2,1,2,0,1,0,2,1],[1,2,0,1,0,2,1,2,0,1],
    [1,0,1,2,1,0,2,0,1,2],[1,2,1,0,1,2,0,2,1,0],
    [1,2,0,2,1,0,1,2,1,0],[1,0,2,0,1,2,1,0,1,2]
  ];
  const lanes=[C-131,C,C+131];
  let phase:Phase='idle', round=0, fish:Fish[]=[], time=0, clock=0, resultAge=0;
  let score=0, streak=0, best=0, misses=0, goal=need, previous=0;
  let left=-10, splash=-10, splashX=C, arrival=-10, bounce=-10, bounceX=C;
  let px=C, target=C, tilt=0, finger:number|null=null;
  function reset(play:boolean) {
    hush(); finger=null; px=target=C; tilt=0; time=0; resultAge=0; previous=0;
    left=splash=arrival=bounce=-10; score=streak=best=misses=0; rendered=false;
    goal=need; phase=play?'play':'idle'; fish=[];
    if(!play){log('standby');return;}
    const index=round%orders.length; round+=1;
    fish=stamps.map((t,i)=>({lane:orders[index][i], x:lanes[orders[index][i]],
      born:t-(1.58-.058*i), hit:t, arrive:t+flight, state:0 as const}));
    audit.startRun('RecordStart');audit.state('PLAYING');audit.ready({target:'ice-paddle',goal});
    log('start round='+round+' route='+index+' score=0 goal='+goal);
  }
  function slide(dt:number){
    const old=px;
    px+=clamp(target-px,-speed*dt,speed*dt);
    if(dt>0) tilt=mix(tilt,clamp((px-old)/dt/speed,-1,1),1-Math.exp(-16*dt));
  }
  function advance(delta:number){
    const end=Math.min(allTime,time+delta);
    let cursor=time;
    // 当前关卡每次回筐 0.68 s，比最短的相邻落点间隔 0.82 s 短；严格按时间交错处理。
    for(let i=0;i<fish.length;i++){
      const f=fish[i];
      if(f.state===0&&end>=f.hit){
        slide(f.hit-cursor);cursor=f.hit;
        const accepted=Math.abs(px-f.x)<=56;
        audit.hitAttempt(accepted,{index:i,at:f.hit,paddle:px,fish:f.x});
        if(accepted){
          f.state=1; bounce=f.hit; bounceX=f.x; cue('lift');
          audit.effect('bounce',{index:i,score});
        } else {
          f.state=3; misses+=1; streak=0; splash=f.hit; splashX=f.x;
          audit.effect('miss',{index:i,score});
        }
        log((accepted?'bounce':'miss')+' #'+(i+1)+' at='+f.hit+' paddle='+Math.round(px)+' lane='+f.x+' score='+score);
      }
      if(f.state===1&&end>=f.arrive){
        f.state=2; score+=1; streak+=1; best=Math.max(best,streak); arrival=f.arrive;
        cue(streak>1&&streak%3===0?'combo':'catch');
        audit.progress(score,{goal,index:i,streak});audit.effect('basket',{score,streak});
        if(score===goal)left=f.arrive;
        log('basket #'+(i+1)+' at='+f.arrive.toFixed(2)+' score='+score+' chain='+streak);
      }
    }
    slide(end-cursor); time=end;
    if(time>=allTime){
      phase='result';resultAge=0;finger=null;
      const outcome=score>=goal?'WIN':'LOSE';
      audit.state(outcome,{score,goal,best});audit.complete(outcome,{score,goal,best,misses});
      cue('finish'); log(outcome+' score='+score+' missed='+misses+' best='+best);
    }
  }
  function point(kind:string,x:number,y:number,id:number) {
    if(gone||phase!=='play'||!Number.isFinite(x)||!Number.isFinite(y))return;
    if(kind==='down'&&finger===null){
      finger=id;audit.input('drag_begin',{x,y});
    }
    if(finger!==id)return;
    if(kind==='up'||kind==='cancel'){
      finger=null;audit.recover('drag_end',{paddle:px});return;
    }
    const next=clamp(x,lanes[0],lanes[2]);
    if(Math.abs(next-target)>3) audit.effect('slide',{x:next});
    target=next;
  }
  const off:Array<()=>void>=[];
  if(typeof tt.onTouchStart==='function'){
    const map=createTouchMapper();
    const route=(kind:string)=>(evt:AGameTouchEvent)=>{
      if(gone)return;
      const points=map(evt,W,H);
      if((kind==='cancel'||kind==='up')&&!points.length)finger=null;
      for(const p of points)point(kind,p.x,p.y,p.id);
    };
    tt.onTouchStart(route('down'));tt.onTouchMove(route('move'));
    tt.onTouchEnd(route('up'));tt.onTouchCancel(route('cancel'));
  } else {
    for(const [name,kind] of [['pointerdown','down'],['pointermove','move'],['pointerup','up'],['pointercancel','cancel']] as const){
      const cb=(evt:AGamePointerEvent)=>{
        const r=surface.getBoundingClientRect?.()||{left:0,top:0,width:surface.width,height:surface.height};
        point(kind,(evt.clientX-r.left)*W/r.width,(evt.clientY-r.top)*H/r.height,evt.pointerId);
      };
      surface.addEventListener(name,cb);off.push(()=>surface.removeEventListener?.(name,cb));
    }
  }
  reset(false);
  if(typeof tt.onEffectEvent==='function'){
    const handle=tt.onEffectEvent(ev=>{
      if(gone)return;
      try{
        const a=JSON.parse(ev.args) as unknown;
        if(!Array.isArray(a)||a[0]!==2200)return;
        if(a[1]===1)reset(true);
        if(a[1]===0||a[1]===2) reset(false);
      }catch{ /* Other events need no state change. */ }
    });
    off.push(()=>{if(typeof tt.offEffectEvent==='function')tt.offEffectEvent(handle);});
  }else reset(true);
  // 纯画布绘制。纵向 450×800 设计坐标；主操作距右边工具栏留白。
  const ink='#102C51', white='#F7FFFF', sunny='#FFDC55', ice='#B9FCFF', orange='#FF9044';
  function disc(x:number,y:number,r:number,fill:string){
    g.beginPath();g.arc(x,y,r,0,tau); g.fillStyle=fill;g.fill();
  }
  function box(x:number,y:number,w:number,h:number,r:number,fill:string,edge='',weight=2){
    r=Math.min(r,w/2,h/2);
    g.beginPath();g.moveTo(x+r,y); g.lineTo(x+w-r,y);
    g.arc(x+w-r,y+r,r,-tau/4,0);g.lineTo(x+w,y+h-r);
    g.arc(x+w-r,y+h-r,r,0,tau/4);g.lineTo(x+r,y+h);
    g.arc(x+r,y+h-r,r,tau/4,tau/2);g.lineTo(x,y+r);
    g.arc(x+r,y+r,r,tau/2,tau*.75);g.closePath();
    g.fillStyle=fill;g.fill();
    if(edge){g.strokeStyle=edge;g.lineWidth=weight;g.stroke();}
  }
  function txt(s:string,x:number,y:number,size:number,fill=white,stroke=ink,edge=4) {
    g.font='bold '+Math.round(size)+'px sans-serif'; g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    if(stroke&&edge){g.lineWidth=edge;g.strokeStyle=stroke;g.strokeText(s,x,y);}
    g.fillStyle=fill;g.fillText(s,x,y);
  }
  function art(k:string,x:number,y:number,w:number,h:number,a=0,flipped=false){
    if(!ok[k]||w<=0||h<=0)return;
    g.save();g.translate(x,y); if(a)g.rotate(a);if(flipped)g.scale(-1,1);
    g.drawImage(imgs[k],-w/2,-h/2,w,h); g.restore();
  }
  function ray(x:number,y:number,r:number,fill:string){
    g.beginPath();
    for(let i=0;i<8;i++){const a=tau*i/8,rr=i%2===0?r:r*.32; const xx=x+Math.cos(a)*rr,yy=y+Math.sin(a)*rr;
      if(i===0)g.moveTo(xx,yy);else g.lineTo(xx,yy);}
    g.closePath();g.fillStyle=fill;g.fill();
  }
  function chevron(x:number,y:number,dir:number){
    for(let i=0;i<2;i++){
      const d=dir*11*i;
      g.beginPath();g.moveTo(x+d-dir*6,y-9);g.lineTo(x+d+dir*2,y);g.lineTo(x+d-dir*6,y+9);
      g.lineCap='round';g.lineJoin='round';g.strokeStyle=ink;g.lineWidth=8;g.stroke();
      g.strokeStyle=sunny;g.lineWidth=4;g.stroke();
    }
  }
  function back(){
    g.fillStyle='#183868';g.fillRect(0,0,W,H);
    if(ok.bay)g.drawImage(imgs.bay,0,0,W,H);
    if(ok.frame)g.drawImage(imgs.frame,0,0,W,H);
    if(snow){
      for(let i=0;i<26;i++){
        const x=(i*57.7+14*Math.sin(clock*.8+i)+W)%W;
        const y=(i*73+clock*(12+i%7*3))%675;
        g.globalAlpha=.28+.12*(i%5);disc(x,y,.8+.38*(i%4),white);
      }
      g.globalAlpha=1;
    }
  }
  function deck(x:number,y:number,pulse:number,lean:number,w=120){
    g.save();g.translate(x,y);g.rotate(.032*lean);g.scale(1+pulse*.08,1-pulse*.16);
    g.scale(1,.13);disc(0,w*.375/.13,w*.47,'rgba(15,52,94,0.36)');g.scale(1,1/.13);
    art('paddle',0,w*.1875,w,w*.375);g.restore();
  }
  function intro(){
    const wave=Math.sin(clock*2),lead=Math.sin(clock*1.8);
    box(C-85,103,170,29,14,'#174E71','#7DE4ED',1.8);
    txt('冰 面 开 饭',C,118,17,ice,'',0);
    txt('企鹅接鱼',C,178+wave*2,58,'#2876A9','#102647',12);
    txt('企鹅接鱼',C,173+wave*2,58,sunny,ink,8);
    ray(C-137,156,9+lead*2,white);ray(C+132,184,9-lead*2,sunny);
    txt('12 秒内弹进 '+need+' 条鱼',C,229,22,white,ink,5);
    art('spark',C,337,240,240,clock*.18);
    art('hero',C,347+wave*4,174,174,wave*.045);
    art('gold',C-107,304+lead*10,68,51,-.25+wave*.14);
    art('gold',C+102,364-wave*11,57,43,.3-lead*.14,true);
    ray(C-95,395,6,sunny);ray(C+84,277,8,white);
    box(C-165,462,330,57,23,'#0F3459','#8CE5F8',2);
    txt('开拍后左右滑动企鹅冰台',C,480,18,white,'',0);
    txt('把小鱼弹进上方鱼筐',C,503,18,sunny,'',0);
    const demo=C+lead*45;
    chevron(C-122-Math.abs(wave)*6,570,-1);chevron(C+122+Math.abs(wave)*6,570,1);
    deck(demo,541,0,Math.cos(clock*1.8),146);
  }
  function scoreboard(){
    const remain=allTime-time, urgent=remain<=3;
    box(36,101,150,46,20,'#102E50','#83CBEA',2);
    disc(59,124,13,urgent?orange:ice);disc(59,124,10,ink);
    g.beginPath();g.moveTo(59,116);g.lineTo(59,124);g.lineTo(65,127);g.lineWidth=2.5;
    g.strokeStyle=white;g.lineCap='round';g.stroke();
    txt((Math.ceil(remain*10)/10).toFixed(1)+' 秒',122,124,23,urgent?sunny:white,'',0);
    box(238,101,151,46,20,'#102E50',score>=goal?sunny:'#83CBEA',2);
    art('gold',264,124,36,27,-.15);
    txt(''+score+' / '+goal,333,124,24,score>=goal?sunny:white,'',0);
    box(42,155,341,8,4,'#163658');
    if(remain>.05)box(44,157,337*remain/allTime,4,2,urgent?orange:ice);
    if(streak>=2)txt(streak+' 连中',333,201,19,sunny,ink,4.5);
    if(time-left<1.1)txt('够开饭啦！',C,296,24,sunny,ink,5);
  }
  function goalArt(){
    const age=time-arrival, pulse=age>=0&&age<.28?Math.sin(age/.28*Math.PI):0;
    const ww=125+pulse*15;
    if(age>=0&&age<.44){
      g.globalAlpha=sat(1-age/.44);art('spark',C,mouth+14,159+age*46,159+age*46,age*2);
      g.globalAlpha=1;
    }
    art('goal',C,mouth+ww*.13,ww,ww/2);
    if(age>=0&&age<.57){
      g.globalAlpha=sat((.57-age)/.22);txt('+1',C+74,mouth+30-age*74,30,sunny,ink,6);
      g.globalAlpha=1;
    }
  }
  function flying(f:Fish){
    if(time<f.born||f.state===2)return;
    const sign=f.lane===2?-1:1, start=258;
    if(f.state===0){
      const p=sat((time-f.born)/(f.hit-f.born)),ease=p*(.68+.32*p);
      const x=f.x+Math.sin(p*tau)*(1-p)*10*sign;
      const y=mix(start,barY-18,ease);
      const ww=55*(.72+.28*Math.min(1,p*5));
      if(p<.19){g.globalAlpha=(1-p/.19)*.65;art('spark',x,y,78,78,p);g.globalAlpha=1;}
      for(let j=1;j<=3;j++){disc(x+sign*j*2,y-19-7*j,3.8-j*.79,'rgba(252,251,199,0.60)');}
      art('gold',x,y,ww,ww*.75,.18*Math.sin(p*8)+sign*.14,sign<0);
    }else if(f.state===1){
      const p=sat((time-f.hit)/flight), bend=f.lane===1?67:(C-f.x)*.28;
      for(let i=4;i>=0;i--){
        const q=sat(p-i*.047), arc=Math.sin(q*Math.PI);
        const x=mix(f.x,C,q)+arc*bend,y=mix(barY-18,mouth,q)-122*arc;
        if(i===0){const w=55*(1-.55*q*q);art('gold',x,y,w,w*.75,-sign*(.4+q*tau),sign<0);}
        else {g.globalAlpha=.89-i*.14;ray(x,y,8-i,sunny);g.globalAlpha=1;}
      }
    }else {
      const age=time-f.hit;
      if(age>.35)return;
      g.globalAlpha=sat(1-age/.35);
      art('gold',f.x,barY-18+age*331,49,37,age*6,sign<0);g.globalAlpha=1;
    }
  }
  function play(){
    scoreboard();
    // 下一落点只显示一处；金色定位线在接触之前逐渐收拢。
    let next:Fish|undefined;
    for(const f of fish)if(f.state===0&&time>=f.born){next=f;break;}
    for(const x of lanes)box(x-24,barY+4,48,5,2.5,'rgba(223,252,255,0.46)');
    if(next){
      const x=next.x,d=sat(next.hit-time);
      box(x-27,barY-2,54,5,2.5,sunny);
      g.globalAlpha=.64;chevron(x-41-d*8,barY+1,1);chevron(x+41+d*8,barY+1,-1);g.globalAlpha=1;
    }
    const recoil=sat((time-bounce)/.22);
    if(recoil<1){g.globalAlpha=1-recoil;art('spark',bounceX,barY-10,102,102,recoil);g.globalAlpha=1;}
    deck(px,barY,Math.sin(recoil*Math.PI),tilt);
    if(time-splash<.36){
      const age=(time-splash)/.36;g.globalAlpha=1-age;
      for(let i=0;i<7;i++)disc(splashX+(i-3)*14*age,barY+20-31*Math.sin(age*Math.PI)*(i%2+1),4,ice);
      g.globalAlpha=1;
    }
    for(const f of fish)flying(f);
    goalArt();
    if(time<3.2 && finger===null)txt('左右滑动，把鱼弹进筐',C,624,19,white,ink,4);
    else if(time>=3.2){
      const startX=C-81;
      for(let i=0;i<fish.length;i++){
        const x=startX+i*18,s=fish[i].state;
        disc(x,621,6,ink);disc(x,621,4,s===2?sunny:s===3?'#7095AF':s===1?white:'#245778');
      }
    }
  }
  function result(){
    const success=score>=goal, title=score===10?'一条没漏！':success?'开饭啦！':'还差 '+(goal-score)+' 条';
    const n=sat(resultAge/.42), pulse=1+.09*Math.sin(Math.PI*n);
    if(success){
      for(let i=0;i<32;i++){
        const x=(31+i*67+Math.sin(clock*4+i)*15+W)%W,y=(i*37+resultAge*(94+i%5*17))%656;
        if(i%2)ray(x,y,4+i%5,i%3===0?white:sunny);else disc(x,y,2+i%3,i%3?orange:ice);
      }
    }
    txt(title,C,156,43*pulse,success?sunny:ice,ink,8);
    art('spark',C,294,success?261:205,success?261:205,clock*.23);
    art('hero',C,293+Math.sin(clock*2)*3,178*pulse,178*pulse,success? 0.06*Math.sin(clock*3):-.08);
    if(success){
      art('gold',C,328,57,43,-.11);
      art('gold',C-104,256+Math.sin(clock*2)*10,55,41,-.2);
      art('gold',C+107,307+Math.cos(clock*2)*9,44,33,.2,true);
    }
    box(C-149,399,298,136,29,ink,success?sunny:ice,3);
    txt('入筐 '+score+' 条',C,440,38,sunny,'',0);
    txt('目标 '+goal+' 条    最长连中 '+best+' 条',C,486,18,white,'',0);
    for(let i=0;i<fish.length;i++){
      const x=C-90+20*i;
      disc(x,514,5.5,fish[i].state===2?sunny:'#436588');
    }
    txt('停拍再开，挑战下一局',C,580,20,white,ink,5);
  }
  function paint(){
    g.save();g.scale(R,R);back();
    if(phase==='idle')intro();else if(phase==='play')play();else result();
    g.restore();
    if(!rendered&&loaded===7){
      rendered=true; audit.renderReady({width:surface.width,height:surface.height,phase});
      log('render '+phase+' '+surface.width+'x'+surface.height);
    }
  }
  let lastWall=0;
  const tick=(stamp:number)=>{
    if(gone)return;
    const now=Date.now();
    const dt=previous>0&&stamp>previous?(stamp-previous)*.001:lastWall>0?Math.max(0,now-lastWall)*.001:0;
    // 一次跨帧仍精确命中；长时间挂起不瞬间跳过关卡。
    const delta=previous===0?0:Math.min(.35,dt);
    previous=Number.isFinite(stamp)&&stamp>0?stamp:now;
    lastWall=now;clock+=delta;
    if(phase==='play')advance(delta);
    else if(phase==='result')resultAge+=delta;
    paint();
    if(!gone)frameHandle=window.requestAnimationFrame(tick);
  };
  frameHandle=window.requestAnimationFrame(tick);
  return {dispose:()=>{
    if(gone)return;
    gone=true;window.cancelAnimationFrame(frameHandle);
    for(const release of off){try{release();}catch{}}
    live.dispose();hush();
    for(const k of Object.keys(cues)){try{cues[k].destroy();}catch{}}
    for(const k of Object.keys(imgs)){imgs[k].onload=null;imgs[k].onerror=null;}
    fish=[];finger=null;
  }};
};
const iceScope=globalThis as unknown as {game?:{destroy:()=>void;runDestroy:()=>void}};
if(iceScope.game!==undefined)throw new Error('IceCatch: duplicate game lifecycle');
const iceOwner=createIceCatch();
iceScope.game={destroy:iceOwner.dispose,runDestroy:iceOwner.dispose};
