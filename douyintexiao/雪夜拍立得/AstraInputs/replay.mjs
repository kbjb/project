/**
 * Node 24+ offline regression. Uses APJS-compatible synthetic observations;
 * no camera, editor, network, external package or project write is required.
 * Run: node replay.mjs
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.APJS={HandAction:{Victory:14,HandOpen:5,Spread:28,Unknown:19,Fist:11}};
const {VictoryV7,inspectVictoryV7,handEllipseV7}=await import('./AstraVictory.ts');
const {NOEL_UI,NoelV7Selector}=await import('./AstraSelector.ts');
let suite=0, observations=0;
const test=(name,callback)=>{ callback(); console.log('PASS '+ ++suite+'. '+name); };
const near=(a,b,margin=1e-6)=>assert(Math.abs(a-b)<margin, a+' != '+b);
const base=[
 [0,0],[-21,19],[-33,37],[-21,52],[-14,58],
 [-29,70],[-37,103],[-44,128],[-51,149],
 [-7,80],[-1,115],[4,142],[9,165],
 [18,76],[23,103],[22,83],[18,69],
 [39,66],[45,87],[46,73],[39,62],[2,44],
];
function change(patch){const pts=base.map(a=>a.slice());for(const [i,p] of Object.entries(patch))pts[i]=p;return pts;}
const flat=change({4:[-73,56],14:[23,103],15:[28,130],16:[33,152],18:[46,92],19:[50,115],20:[54,137]});
const down=change({6:[-35,94],7:[-33,83],8:[-29,67],10:[-1,113],11:[-3,97],12:[-4,72]});
function pose(id=2,{mirror=1,angle=0,scale=1,action=14,pts=base,fx=.50,fy=.44,squeeze=1,shear=0}={}){
  const cs=Math.cos(angle),sn=Math.sin(angle);
  const landmarks=pts.map(([a,b])=>{
    const x=a*mirror*squeeze+shear*b,y=b;
    return {x:fx+scale*(cs*x-sn*y)/720,y:fy+scale*(sn*x+cs*y)/1280};
  });
  return {ID:id,action,landmarks,rect:{x:.38,y:.34,width:.22,height:.21}};
}
function result(...h){return {getHand2DCount:()=>h.length,getHand2DInfo:i=>h[i]??null};}
const handA=pose(7,{fx:.25,action:19}),handB=pose(9,{fx:.75}),palm=pose(7,{fx:.25,pts:flat,action:5});
const fist=pose(7,{fx:.25,pts:down,action:11});
const V=result(handA),P=result(palm),F=result(fist),empty=result(),dt=1/60;
function frame(v,r,delta=dt,eligible=true,vOn=true,pOn=true,pitch=false){
  ++observations;return v.sample(r,delta,eligible,vOn,pOn,pitch);
}
test('Projected left/right and palm/back fixtures: rolls, distances, skew, 2D label dropouts',()=>{
  let n=0;
  for(const mirror of [-1,1])for(const angle of [0,.39,1.4,2.9,4.08,5.7])
    for(const scale of [.42,1,1.5])for(const action of [14,19])for(const squeeze of [.76,1])for(const shear of [-.06,.06]){
      const h=pose(8,{mirror,angle,scale,action,squeeze,shear}),v=inspectVictoryV7(h);
      assert(v,'missed valid configuration '+[mirror,angle,scale,action,squeeze,shear]);++n;
      near(v.x,360*(h.landmarks[8].x+h.landmarks[12].x-1));
      near(v.y,640*(h.landmarks[8].y+h.landmarks[12].y-1));
      assert(v.angle>=15&&v.angle<35);
    }
  assert.equal(n,288);
});
test('Reject flat palm, fist, one finger, open thumb, parallel pair, crossed pair, extra finger, malformed and hidden hand',()=>{
  for(const pts of [flat,down,change({10:[-1,113],11:[-3,97],12:[-4,72]}),change({4:[-96,47]}),
    change({6:[-22,102],7:[-16,129],8:[-12,151]}),
    change({6:[-13,103],7:[1,128],8:[19,154],10:[-20,116],11:[-31,142],12:[-45,165]}),
    change({14:[21,104],15:[25,128],16:[31,153]}),change({12:[NaN,10]}),base.slice(0,18)]){
    for(const action of [14,19])assert.equal(inspectVictoryV7(pose(2,{pts,action})),null);
  }
  assert.equal(inspectVictoryV7(pose(-1)),null);
  assert.equal(inspectVictoryV7(pose(2,{scale:.13})),null);
  assert.equal(inspectVictoryV7(pose(2,{fy:.93})),null);
  assert(inspectVictoryV7(pose(-5)),'ID is opaque, not a positive array index');
});
test('450ms hold is measured between valid samples at 10/15/24/30/60/90/120 fps',()=>{
  for(const fps of [10,15,24,30,60,90,120]){
    const v=new VictoryV7(),n=Math.ceil(.45*fps-1e-8);
    for(let i=0;i<=n;++i){
      const f=frame(v,V,1/fps);
      assert.equal(f.trigger,i===n?'victory':'');near(f.held,Math.min(.45,i/fps));
      assert.equal(f.fired,i===n);assert.equal(f.valid,true);
    }
  }
});
test('Crossing and detector order changes: hold owner wins, either actor can trigger',()=>{
  for(const useLeft of [true,false]){
    const v=new VictoryV7(),owner=useLeft?handA:handB;
    let f=frame(v,result(owner));
    for(let i=1;i<=27;++i){
      f=frame(v,i%2?result(handB,handA):result(handA,handB));
      assert.equal(f.owner,owner.ID);assert.equal(f.fired,i===27);
    }
  }
});
test('No transfer across real releases, recycled IDs, trackers jumping, or substantially rescaled hands',()=>{
  for(const other of [handB,pose(7,{fx:.79}),pose(7,{fx:.25,scale:.44})]){
    const v=new VictoryV7();
    for(let i=0;i<=25;i++)frame(v,V);
    let f=frame(v,result(other));assert.equal(f.owner,other.ID);near(f.held,0);
    for(let i=1;i<=27;i++){f=frame(v,result(other));assert.equal(f.fired,i===27);}
  }
  const v=new VictoryV7();for(let i=0;i<=25;i++)frame(v,V);
  const f=frame(v,result(fist,handB));assert.equal(f.owner,9);near(f.held,0);
});
test('Short gaps give zero credit; absent owner, stall, invalid dt or disable cancels',()=>{
  const v=new VictoryV7();let f;
  for(let i=0;i<=18;++i)f=frame(v,V);
  const before=f.held;
  f=frame(v,empty);assert.equal(f.valid,false);near(f.held,before);
  f=frame(v,V);near(f.held,before);
  for(let i=0;i<6;++i)f=frame(v,empty);
  assert.equal(f.owner,-1);near(f.held,0);
  for(const bad of [.30,Infinity,NaN,-.02]){
    frame(v,V);frame(v,V);f=frame(v,V,bad);near(f.held,0);assert.equal(f.fired,false);
  }
  frame(v,V);f=frame(v,V,dt,false);assert.equal(f.owner,-1);
  f=frame(v,V,dt,true,false);assert.equal(f.owner,-1);
});
test('Open palm for 183ms plus a tilt cannot steal a V, including when palm label lags',()=>{
  const v=new VictoryV7();
  for(let i=0;i<12;i++)assert.equal(frame(v,P,dt,true,true,true,i===9).trigger,'');
  const stale=result(pose(7,{fx:.25,action:5}));
  for(let i=0;i<=27;i++){
    const f=frame(v,i<5?stale:V,dt,true,true,true,i===14||i===27);
    assert.equal(f.trigger,i===27?'victory':'');near(f.held,i/60);
  }
});
test('Release during CHARGING cancels cleanly; a tilt on the cancellation frame is discarded',()=>{
  const v=new VictoryV7();
  for(let i=0;i<=26;++i)frame(v,V);
  let f=frame(v,F,dt,true,true,true,true);assert.equal(f.owner,-1);assert.equal(f.trigger,'');
  for(let i=0;i<30;++i)assert.equal(frame(v,empty).trigger,'');
  f=frame(v,V);near(f.held,0);
});
test('Stable palm, standalone tilt, separate enable flags and simultaneous V / palm',()=>{
  for(const action of [5,28]){
    const v=new VictoryV7(),p=result(pose(5,{action,pts:flat}));
    for(let i=0;i<=14;++i)assert.equal(frame(v,p).trigger,i===14?'palm':'');
    for(let i=0;i<240;++i)assert.equal(frame(v,p,dt,i>100).trigger,'');
  }
  const v=new VictoryV7();
  assert.equal(frame(v,empty,dt,true,false,false,true).trigger,'pitch');
  for(let i=0;i<60;i++)assert.equal(frame(v,P,dt,true,true,false).trigger,'');
  for(let i=0;i<60;i++)assert.equal(frame(v,V,dt,true,false,true).trigger,'');
  for(let i=0;i<=27;i++)assert.equal(frame(v,result(palm,handB)).trigger,i===27?'victory':'');
});
test('Warm-up, 3s print + 350ms exit + 1.5s cooldown, sustained pose lock, fresh release and re-arm',()=>{
  const v=new VictoryV7();
  for(let i=0;i<120;++i)assert.equal(frame(v,V,dt,false).trigger,'');
  for(let i=0;i<=27;++i)assert.equal(frame(v,V).trigger,i===27?'victory':'');
  for(let i=0;i<291;++i)assert.equal(frame(v,i<90?null:V,dt,false).trigger,'');
  for(let i=0;i<100;++i)assert.equal(frame(v,V).trigger,'');
  for(let i=0;i<11;++i)frame(v,empty);
  for(let i=0;i<=27;++i)assert.equal(frame(v,V).trigger,i===27?'victory':'');
});
test('Occlusion bounds include fingertips, use inverse Y for the material, fall back to normalized detector rect',()=>{
  const [x,y,rx,ry]=handEllipseV7(V,0);
  assert(x>170&&x<200&&y>615&&y<655&&rx>55&&ry>90);
  assert.deepEqual(handEllipseV7(empty,0),[0,0,0,0]);
  const h={...handA,landmarks:[]};
  const rect=handEllipseV7(result(h),0);near(rect[0],720*.49);near(rect[1],1280*.555);
});
const actor=(id,cx,route)=>({id,cx,cy:185,fw:148,neckX:cx,neckY:45,span:355,shoulderX:cx,
  mode:0,route,active:true,style(){return this.mode||this.route;}});
function setup(){
  const a=actor(32,-155,1),b=actor(18,155,2),both=[b,a],s=new NoelV7Selector(),q=NOEL_UI;
  return {a,b,both,s,
    tap:(x,y)=>s.touch(.5+x/720,.5-y/1280,both),
    slot:i=>s.touch(.5+(q.barX+(i-1.5)*q.slotW)/720,.5-q.barY/1280,both),
    advance:t=>s.tick(t,both),state:()=>[a.style(),b.style()]};
}
test('Face and actual shoulder centre, independent outfit changes across x=0, 180ms midpoint and spark',()=>{
  const {a,b,s,tap,advance,state}=setup();
  assert.equal(tap(b.cx,b.cy),'handled');advance(.089);assert.deepEqual(state(),[1,2]);
  assert(s.effect(b).star>.99);near(s.effect(a).star,0);
  advance(.001);assert.deepEqual(state(),[1,1]);advance(.09);near(s.effect(b).fade,1);
  a.neckX=14;a.shoulderX=68;b.neckX=163;b.shoulderX=216;
  assert.equal(tap(72,-105),'handled');advance(.18);assert.deepEqual(state(),[2,1]);
  assert.equal(tap(a.cx,a.cy),'handled');advance(.18);assert.deepEqual(state(),[1,1]);
  a.neckX=b.cx;a.neckY=b.cy+100;a.shoulderX=b.cx;
  assert.equal(tap(b.cx,b.cy),'handled');advance(.18);assert.deepEqual(state(),[1,2]);
});
test('All four capsule modes, independent overrides, undo, swap before/after midpoint, and repeated taps',()=>{
  const {a,b,s,tap,slot,advance,state}=setup();
  slot(1);advance(.18);assert.deepEqual(state(),[1,1]);
  slot(2);advance(.18);assert.deepEqual(state(),[2,2]);
  slot(0);advance(.18);assert.deepEqual(state(),[1,2]);
  for(const t of [.035,.110]){
    slot(3);advance(t);const alpha=s.effect(a).fade;slot(3);near(s.effect(a).fade,alpha);
    advance(.18);assert.deepEqual(state(),[1,2]);
    tap(b.cx,b.cy);advance(t);const alphaB=s.effect(b).fade;tap(b.cx,b.cy);near(s.effect(b).fade,alphaB);
    advance(.18);assert.deepEqual(state(),[1,2]);
  }
  slot(3);advance(.18);assert.deepEqual(state(),[2,1]);
  slot(0);advance(.03);slot(3);advance(.18);assert.deepEqual(state(),[2,1]);
  slot(0);advance(.18);assert.deepEqual(state(),[1,2]);
});
test('No mode leaks to reassigned actors; hidden tracks receive global presets; solo swap inert',()=>{
  const {a,b,s,tap,slot,advance,state}=setup();
  tap(a.cx,a.cy);advance(.045);a.id=65;a.mode=0;advance(.18);assert.deepEqual(state(),[1,2]);
  b.active=false;slot(1);advance(.18);assert.equal(b.mode,1);
  slot(3);advance(.18);assert.deepEqual(state(),[1,1]);assert.equal(s.hud(false,false).swapDisabled,true);
  tap(a.cx,a.cy);advance(.02);s.resetVisuals();assert.equal(a.mode,2);near(s.effect(a).star,0);
});
test('Idle fade/wake, isolated camera target, no touch or overlay at BURST/FREEZE/RESETTING',()=>{
  const {a,s,tap,slot,advance,state}=setup();
  advance(3.99);near(s.hud(false,true).alpha,1);advance(.32);near(s.hud(false,true).alpha,.35);
  assert.equal(tap(0,535),'none');near(s.hud(false,true).alpha,1);
  assert.equal(tap(265,-510),'camera');
  for(const stage of ['BURST','FREEZE','RESETTING']){
    const hud=s.hud(true,true);assert.equal(hud.alpha,0,stage);assert.equal(hud.selected,-1);
    assert.equal(tap(265,-510),'none');assert.equal(slot(2),'none');assert.equal(tap(a.cx,a.cy),'none');
    near(s.effect(a).star,0);advance(.5);assert.deepEqual(state(),[1,2]);
  }
  near(s.hud(false,true).alpha,1);assert.equal(tap(265,-510),'camera');
});
test('Deterministic stress: 12000 rapid face, body, preset and swap events obey immediate-intent reference',()=>{
  const {a,b,both,s,tap,slot,advance,state}=setup();
  let seed=0x20261214,expected=[1,2];
  const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let batch=0;batch<500;batch++){
    for(let k=0;k<24;k++){
      const event=Math.floor(next()*8),actor=event%2===0?a:b;
      if(event===0||event===1) {
        tap(actor.cx,actor.cy);expected[event]=3-expected[event];
      }else if(event===2||event===3){
        tap(actor.neckX,actor.neckY-120);expected[event-2]=3-expected[event-2];
      }else if(event===4){slot(0);expected=[1,2];}
      else if(event===5){slot(1);expected=[1,1];}
      else if(event===6){slot(2);expected=[2,2];}
      else{slot(3);expected.reverse();}
      if(next()<.5)both.reverse();
      advance(next()*.185);
      for(const t of both){
        const {star,fade}=s.effect(t);
        assert(star>=-1e-9&&star<=1&&fade>=.1699999&&fade<=1);
      }
    }
    advance(.18);assert.deepEqual(state(),expected,'mismatch at batch '+batch);
  }
});
if(process.argv[2])test('Static integration: exact module bodies, shared shutter gate, separate UI and capture pass',()=>{
  const normalize=t=>t.replaceAll('\r','').trim();
  const script=normalize(readFileSync(process.argv[2],'utf8'));
  for(const name of ['AstraVictory.ts','AstraSelector.ts']){
    const src=normalize(readFileSync(new URL(name,import.meta.url),'utf8')).replace(/^export /gm,'');
    assert(script.includes(src),name+' does not match the embedded module; revalidate the integrated script');
  }
  const compact=script.replace(/\s+/g,'');
  for(const needle of [
      'this.victory.sample(result,dt,eligible,this.victoryOn,this.palmOn,this.pitchOn&&pitch)',
      'if(v.trigger!=="")this.request(v.trigger)',
      'if(this.mode!==IDLE&&this.mode!==CHARGING)return;',
      'if(action==="camera"&&this.mode===IDLE)this.request("camera")',
      'consthide=this.mode!==IDLE&&this.mode!==CHARGING;',
      'this.selector.hud(hide,','this.modeBar.place(q.barX,q.barY,q.barW,q.barH,0,hud.alpha);',
      'this.orbit.im.opacity=0;this.halo.im.opacity=0;',
      'this.mode=BURST;', 'this.captured=false;this.glow=0;this.redrawUI();',
      'this.camera=this.liveCam.getComponent("Camera")','constrt=this.camera.renderTexture;',
      'this.glassUnder=cloneLayer(this.white,','this.modeBar=cloneLayer(this.white,',
      'this.modeCamera=cloneLayer(this.white,','this.modePick=cloneLayer(this.white,'
  ])assert(compact.includes(needle),'check integration: '+needle);
  assert(!compact.includes('this.request("tap")'));
});
console.log('PASS '+suite+' suites, '+observations+' shutter observations; synthetic fixtures only.');
