import assert from 'node:assert/strict';
globalThis.APJS={HandAction:{Victory:14,HandOpen:15,Spread:16}};
const { VictoryV7,inspectVictoryV7,handEllipseV7 }=await import('./NoelV7Victory.ts');
const posePts=[
 [0,0],[-21,19],[-33,37],[-21,52],[-14,58],
 [-29,70],[-37,103],[-44,128],[-51,149],
 [-7,80],[-1,115],[4,142],[9,165],
 [18,76],[23,103],[22,83],[18,69],
 [39,66],[45,87],[46,73],[39,62],[2,44],
];
function pose(id=2,{mirror=1,angle=0,scale=1,native=14,pts=posePts,fx=.50,fy=.37}={}){
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const landmarks=pts.map(([x,y])=>({
   x:fx+scale*(cs*mirror*x-sn*y)/720,y:fy+scale*(sn*mirror*x+cs*y)/1280}));
 return {ID:id,action:native,landmarks,rect:{x:.38,y:.34,width:.22,height:.21}};
}
function result(...h){return {getHand2DCount:()=>h.length,getHand2DInfo:i=>h[i]??null};}
for(const mirror of [1,-1])for(const angle of [0,1.32,2.91,4.9])for(const native of [14,19]){
  const v=inspectVictoryV7(pose(2,{mirror,angle,native}));
  assert(v,'pose reflection and rotation accepted');
  assert(Math.abs(v.angle-26.22)<2.5,'same physical angle regardless of reflection');
}
const nonV=(replace)=>{const p=posePts.map(a=>a.slice());for(const [i,q] of Object.entries(replace))p[i]=q;return p;};
for(const invalid of [
 nonV({14:[23,103],15:[28,130],16:[33,149],18:[46,92],19:[50,115],20:[54,137]}),
 nonV({10:[-1,113],11:[-3,97],12:[-4,72]}),
 nonV({4:[-91,48]}),
 nonV({6:[-22,102],7:[-16,129],8:[-12,151]}),
])assert.equal(inspectVictoryV7(pose(3,{pts:invalid})),null);
const a=pose(4,{native:19}), b=pose(9,{fx:.74});
const v=new VictoryV7(),dt=1/60;
let o=v.sample(result(a),dt,true);assert.equal(o.held,0);
for(let i=1;i<=26;i++){o=v.sample(result(b,a),dt,true);assert.equal(o.owner,4);assert.equal(o.fired,false);}
o=v.sample(result(b,a),dt,true);
assert.equal(o.owner,4);assert.equal(o.held,.45);assert.equal(o.fired,true);
for(let i=0;i<130;i++)assert.equal(v.sample(result(b,a),dt,i>91).fired,false);
for(let i=0;i<12;i++)o=v.sample(result(),dt,true);
assert.equal(o.latched,false);
o=v.sample(result(b),dt,true);assert.equal(o.owner,9);assert.equal(o.progress,0);
v.reset();v.sample(result(a),dt,true);
for(let i=0;i<10;i++)o=v.sample(result(a),dt,true);
let before=o.held;
assert.equal(v.sample(result(),dt,true).held,before);
assert.equal(v.sample(result(a),dt,true).held,before,'return after a gap earns no elapsed credit');
const bad=pose(4,{pts:nonV({4:[-100,48]})});
o=v.sample(result(bad,b),dt,true);assert.equal(o.owner,9);assert.equal(o.held,0);
v.sample(result(b),dt,true);o=v.sample(result(b),.24,true);assert.equal(o.held,0);
let slow=new VictoryV7();slow.sample(result(b),1/15,true);
for(let i=1;i<=6;i++)assert.equal(slow.sample(result(b),1/15,true).fired,false);
assert(slow.sample(result(b),1/15,true).fired);
const [x,y,rx,ry]=handEllipseV7(result(a),0);
assert(x>330&&x<370&&y>700&&y<765&&rx>55&&ry>90);
assert.deepEqual(handEllipseV7(result(),0),[0,0,0,0]);
console.log('PASS: synthetic mirrored/rotated geometry, four false positives, 450 ms at 60/15 FPS, continuous tracking owner, interruption/release/cooldown and hand ellipse.');

const {TiltGate, NoelV7Selector}=await import('./NoelV7Victory.ts');
let g=new TiltGate();
function tilt(degrees,t){return g.sample(degrees,t,.05,18,8,.2)}
assert(!tilt(20,0));assert(!tilt(24,.10));assert(!tilt(2,.16));
assert(!tilt(19,.4));assert(tilt(19,.61));assert(!tilt(24,1.2));assert(!tilt(7,1.3));
assert(!tilt(22,1.4));assert(tilt(25,1.61));
v.reset();for(let i=0;i<15;i++)assert(!v.sample(result(a),dt,true).fired);
for(let i=0;i<15;i++)assert(!v.sample(result(),dt,true).fired);
assert.equal(v.sample(result(a),dt,true).held,0);
v.reset();assert.equal(v.sample(result(),dt,true,true,true,true).trigger,"pitch");
let s=new NoelV7Selector(),L={id:1,active:true,mode:1,route:1,cx:-160,cy:0,fw:120,style(){return this.mode||this.route}},R={...L,id:2,mode:2,route:2,cx:160};
assert(s.swappable([L,R]));s.touch(.731,.845,[L,R]);s.tick(.21,[L,R]);assert.equal(L.mode,2);assert.equal(R.mode,1);
s.touch(.278,.5,[L,R]);s.tick(.21,[L,R]);assert.equal(L.mode,1);assert.equal(R.mode,1);assert(!s.swappable([L,R]));
R.active=false;assert(!s.swappable([L,R]));assert.equal(s.touch(.87,.845,[L,R]),"camera");
assert.equal(s.touch(.2,.15,[L,R]),"none");
console.log("PASS tilt gate/rearm, cancelled V, gesture arbitration, swap and per-face taps");