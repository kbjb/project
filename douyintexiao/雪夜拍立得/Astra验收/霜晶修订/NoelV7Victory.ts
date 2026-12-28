// Snowlight V8 · Christmas for two. Native APJS; input, wardrobe selector, then scene component.

/**
 * Snowlight / 2-D hand shutter. Coordinates are centred 720x1280, Y up,
 * except for handEllipseV7(), which returns top-left shader coordinates.
 * Input flags and dt are sampled on every frame, including print/cooldown.
 * A detection is not a clock: an interval only counts if BOTH endpoints
 * show the same pose, same APJS identifier, and a plausible hand trajectory.
 */
type AstraPoint={x:number;y:number};
type AstraPalm={id:number;wx:number;wy:number;size:number};
type AstraV=AstraPalm & {x:number;y:number;angle:number;score:number;nativeV:boolean};
type AstraFinger={dx:number;dy:number;reach:number;straight:number;kink:number;forward:number};
type AstraReason=""|"victory"|"palm"|"pitch";
interface VictoryFrame {
  owner:number;x:number;y:number;hasCandidate:boolean;valid:boolean;
  charged:boolean;fired:boolean;latched:boolean;progress:number;
  angle:number;held:number;nativeV:boolean;trigger:AstraReason;
}
const AV_WIDTH=720,AV_HEIGHT=1280,AV_DWELL=.450,AV_PALM=.220,AV_RELEASE=.180;
const AV_GAP=.074,AV_FRAME=.115;
function avRoot(x:number,y:number):number{return Math.sqrt(x*x+y*y);}
function avDist(a:AstraPoint,b:AstraPoint):number{return avRoot(a.x-b.x,a.y-b.y);}
function avCos(x:number,y:number,u:number,v:number):number{
  return Math.max(-1,Math.min(1,(x*u+y*v)/Math.max(.0001,avRoot(x,y)*avRoot(u,v))));
}
function avPoints(h:APJS.Hand2DInfo):AstraPoint[]|null{
  const src=h.landmarks;
  if(!src||src.length<21)return null;
  const p:AstraPoint[]=[];
  for(let i=0;i<21;++i){
    const q=src[i];
    if(!q||!Number.isFinite(q.x)||!Number.isFinite(q.y)||q.x<-.33||q.x>1.33||q.y<-.33||q.y>1.33)return null;
    p.push({x:(q.x-.5)*AV_WIDTH,y:(q.y-.5)*AV_HEIGHT});
  }
  return p;
}
function avFinger(p:AstraPoint[],i:number,ax:number,ay:number):AstraFinger{
  const x=p[i+1].x-p[i].x,y=p[i+1].y-p[i].y,u=p[i+2].x-p[i+1].x,v=p[i+2].y-p[i+1].y;
  const r=p[i+3].x-p[i+2].x,s=p[i+3].y-p[i+2].y,dx=x+u+r,dy=y+v+s;
  const len=avRoot(x,y)+avRoot(u,v)+avRoot(r,s),reach=avRoot(dx,dy);
  return {dx,dy,reach,straight:reach/Math.max(.01,len),kink:Math.min(avCos(x,y,u,v),avCos(u,v,r,s)),
          forward:dx*ax+dy*ay};
}
// Never gate on getHandType, palm orientation or the sign of a screen delta.
// A native Victory relaxes foreshortening limits, but is not a shortcut for
// folded fingers, the thumb, non-crossing, or a real V aperture.
function avInspect(h:APJS.Hand2DInfo,p:AstraPoint[]):AstraV|null{
  if(!Number.isFinite(h.ID)||h.ID===-1)return null;
  const nativeV=h.action===APJS.HandAction.Victory;
  const height=avDist(p[9],p[0]),size=Math.max(avDist(p[5],p[17]),.74*height);
  if(height<18||height>510||size<15||size>height*2.15)return null;
  const ax=(p[9].x-p[0].x)/height,ay=(p[9].y-p[0].y)/height;
  const index=avFinger(p,5,ax,ay),middle=avFinger(p,9,ax,ay);
  const long=(f:AstraFinger):boolean=>f.reach>size*(nativeV?.46:.55)&&f.reach<2.55*size&&
    f.straight>(nativeV?.83:.91)&&f.kink>(nativeV?.25:.57)&&f.forward>f.reach*(nativeV?.39:.53);
  const ratio=index.reach/Math.max(.1,middle.reach);
  if(!long(index)||!long(middle)||ratio<.58||ratio>1.41)return null;
  const length=.5*(index.reach+middle.reach);
  const folded=(i:number):boolean=>{
    const f=avFinger(p,i,ax,ay);
    return f.forward<length*(nativeV?.46:.35)&&f.reach<Math.max(length*.72,size*.57)&&
      (f.straight<(nativeV?.89:.83)||f.kink<.31||avDist(p[i+3],p[0])<height*1.10);
  };
  if(!folded(13)||!folded(17))return null;
  const spread=avDist(p[8],p[12]),base=avDist(p[5],p[9]);
  const angle=Math.acos(avCos(index.dx,index.dy,middle.dx,middle.dy))*180/Math.PI;
  if(angle<(nativeV?6:10)||angle>(nativeV?72:64)||spread<Math.max(size*(nativeV?.195:.28),base*.93)||spread>size*1.52)return null;
  // A crossed pair also has an angle. Compare aperture and knuckle order
  // on the transverse palm axis, which flips twice when the image mirrors.
  const tips=(p[8].x-p[12].x)*ay-(p[8].y-p[12].y)*ax;
  const roots=(p[5].x-p[9].x)*ay-(p[5].y-p[9].y)*ax;
  if(tips*roots<-.009*size*size||Math.abs(tips)<size*(nativeV?.135:.21))return null;
  const thumb=(p[4].x-p[9].x)*ax+(p[4].y-p[9].y)*ay;
  const cx=.5*(p[0].x+p[9].x),cy=.5*(p[0].y+p[9].y);
  if(thumb>height*.24||avRoot(p[4].x-cx,p[4].y-cy)>size*(nativeV?.98:.86)||
      (avDist(p[4],p[2])>size*.59&&avDist(p[4],p[9])>size*.78))return null;
  const x=.5*(p[8].x+p[12].x),y=.5*(p[8].y+p[12].y);
  if(Math.abs(x)>AV_WIDTH*.5||Math.abs(y)>AV_HEIGHT*.5)return null;
  return {id:h.ID,x,y,wx:p[0].x,wy:p[0].y,size,angle,nativeV,
    score:(nativeV?.35:0)+.5*(index.straight+middle.straight)+.19*Math.min(1,size/92)};
}
function inspectVictoryV7(h:APJS.Hand2DInfo):AstraV|null{
  const p=avPoints(h);return p?avInspect(h,p):null;
}
function avPalm(h:APJS.Hand2DInfo,p:AstraPoint[]|null):AstraPalm|null{
  if(h.action!==APJS.HandAction.HandOpen&&h.action!==APJS.HandAction.Spread)return null;
  if(!p){
    // Some devices supply a palm classification before 2-D landmarks.
    // Keep the native fallback but never transfer its elapsed time to a V.
    return {id:h.ID,wx:0,wy:0,size:0};
  }
  const height=avDist(p[9],p[0]),size=Math.max(.74*height,avDist(p[5],p[17]));
  if(height<18||size<15||height>510)return null;
  const ax=(p[9].x-p[0].x)/height,ay=(p[9].y-p[0].y)/height;
  const ring=avFinger(p,13,ax,ay),little=avFinger(p,17,ax,ay);
  // Even a stale "HandOpen" cannot steal a developing V or a fist.
  if(ring.forward<.26*size||little.forward<.14*size||ring.straight<.69||little.straight<.58)return null;
  return {id:h.ID,wx:p[0].x,wy:p[0].y,size};
}
function avSame(a:AstraPalm,b:AstraPalm,dt:number):boolean{
  if(a.id!==b.id)return false;
  if(a.size===0||b.size===0)return true;
  const small=Math.min(a.size,b.size),large=Math.max(a.size,b.size);
  return large<=small*1.95&&avRoot(a.wx-b.wx,a.wy-b.wy)<=Math.max(34,small*.77)+480*dt;
}
function handEllipseV7(r:APJS.AlgorithmResult|null,i:number):[number,number,number,number]{
  const h=r&&i>=0&&i<r.getHand2DCount()?r.getHand2DInfo(i):null;
  if(!h)return [0,0,0,0];
  const p=avPoints(h);
  if(p){
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const q of p){
      x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);
    }
    if(x1-x0>5&&y1-y0>5)
      return [AV_WIDTH*.5+.5*(x0+x1),AV_HEIGHT*.5-.5*(y0+y1),.64*(x1-x0)+8,.64*(y1-y0)+8];
  }
  const a=h.rect;
  if(!a||![a.x,a.y,a.width,a.height].every(Number.isFinite)||a.width<.008||a.height<.008)return [0,0,0,0];
  return [AV_WIDTH*(a.x+a.width*.5),AV_HEIGHT*(1-a.y-a.height*.5),AV_WIDTH*a.width*.63+4,AV_HEIGHT*a.height*.63+4];
}
class VictoryV7 {
  private hand:AstraV|null=null;
  private x=0;private y=0;private held=0;private missing=0;
  private palm:AstraPalm|null=null;private open=0;
  private latch=false;private released=0;private guard=0;private pitchWait=-1;
  private clearV():void{this.hand=null;this.held=0;this.missing=0;}
  private clearPalm():void{this.palm=null;this.open=0;}
  reset():void{
    this.clearV();this.clearPalm();this.x=0;this.y=0;
    this.latch=false;this.released=0;this.guard=0;this.pitchWait=-1;
  }
  sample(r:APJS.AlgorithmResult|null,dt:number,eligible:boolean,victoryOn=true,palmOn=false,pitchReady=false):VictoryFrame{
    const safeDelta=Number.isFinite(dt)&&dt>=0&&dt<=AV_FRAME;
    const step=safeDelta?dt:0;
    if(!safeDelta||!eligible){this.clearV();this.clearPalm();this.pitchWait=-1;this.guard=0;}
    if(!victoryOn)this.clearV();
    if(!palmOn)this.clearPalm();
    this.guard=Math.max(0,this.guard-step);
    let best:AstraV|null=null,owned:AstraV|null=null,open:AstraPalm|null=null;
    let explicitRelease=false,possibleV=false,uncertain=false;
    const count=r?Math.min(8,r.getHand2DCount()):0;
    for(let i=0;i<count;i++){
      const h=r!.getHand2DInfo(i);
      if(!h||!Number.isFinite(h.ID)||h.ID===-1){uncertain=true;continue;}
      const p=avPoints(h),v=p&&(victoryOn||palmOn)?avInspect(h,p):null;
      if(this.hand&&h.ID===this.hand.id){
        if(v)owned=v;else if(p)explicitRelease=true;
      }
      if(v){
        if(victoryOn&&(!best||v.score>best.score))best=v;
        continue;
      }
      if(victoryOn&&h.action===APJS.HandAction.Victory)possibleV=true;
      if(!p&&h.action===APJS.HandAction.Victory)uncertain=true;
      const a=palmOn?avPalm(h,p):null;
      if(a&&(!open||(this.palm&&a.id===this.palm.id)))open=a;
    }
    let trigger:AstraReason="";
    const wasLatched=this.latch;
    if(this.latch){
      // Observe releases even during a print. Ineligibility, a delayed frame
      // and a null result are not evidence that the subject lowered a hand.
      if(!r||uncertain||best||open||possibleV||!safeDelta)this.released=0;
      else this.released+=step;
      if(this.released+1e-8>=AV_RELEASE){this.latch=false;this.released=0;}
      this.clearV();this.clearPalm();this.pitchWait=-1;
    }
    if(eligible&&!wasLatched){
      if(this.hand&&!owned){
        // A missing frame may hold the ring, but missing time is never added.
        this.missing+=step;
        if(explicitRelease||this.missing>AV_GAP||best){this.clearV();this.guard=.12;}
      }
      const pick=this.hand?owned:best;
      if(pick){
        const same=!!this.hand&&avSame(this.hand,pick,step+this.missing);
        if(!same)this.held=0;
        else if(this.missing===0)this.held+=step;
        const k=same?1-Math.exp(-step*31):1;
        this.x+=(pick.x-this.x)*k;this.y+=(pick.y-this.y)*k;
        this.hand=pick;this.missing=0;
        if(this.held+1e-8>=AV_DWELL){this.held=AV_DWELL;trigger="victory";}
      }
      if(this.hand||possibleV||this.guard>0){
        this.clearPalm();this.pitchWait=-1;
      }else{
        if(open){
          this.open=this.palm&&avSame(this.palm,open,step)?this.open+step:0;
          this.palm=open;
          if(this.open+1e-8>=AV_PALM)trigger="palm";
        }else this.clearPalm();
        // A tilt already passed its 18° / 200ms gate. With no moving hand
        // preserve the original immediate path; otherwise give V priority.
        if(pitchReady&&safeDelta)this.pitchWait=count>0?.105:0;
        else if(this.pitchWait>=0)this.pitchWait=Math.max(0,this.pitchWait-step);
        if(this.pitchWait>=0&&this.pitchWait<1e-8&&!open&&trigger==="")trigger="pitch";
      }
      if(trigger!==""){
        this.latch=trigger!=="pitch";this.released=0;this.pitchWait=-1;this.clearPalm();
      }
    }
    const a=this.hand,fire=trigger==="victory";
    return {owner:a?a.id:-1,x:this.x,y:this.y,hasCandidate:!!best,valid:!!a&&this.missing===0,
      charged:fire,fired:fire,latched:this.latch,progress:this.held/AV_DWELL,angle:a?a.angle:0,
      held:this.held,nativeV:!!a&&a.nativeV,trigger};
  }
}

/** Native 720x1280 overlay; APJS TouchData positions are normalized Y down. */
const NOEL_UI={
  barX:-14,barY:-442,barW:480,barH:64,slotW:120,
  chipW:110,chipH:48,cameraX:265,cameraY:-442,cameraSize:64
};
interface NoelActor {
  active:boolean;id:number;mode:number;route?:number;
  cx:number;cy:number;fw:number;neckX:number;neckY:number;span:number;shoulderX?:number;
  style():number;
}
type AstraChange={actor:NoelActor;id:number;mode:number;t:number;applied:boolean};
const AS_HALF=.09,AS_FULL=.18;
function asSquare(x:number):number{return x*x;}
function asEase(x:number):number{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);}
class NoelV7Selector {
  preset=0;
  private selected=0;private flash=0;private idle=0;private locked=false;
  private changes:AstraChange[]=[];
  wake():void{this.idle=0;}
  resetVisuals():void{
    for(const c of this.changes)if(c.actor.id===c.id)c.actor.mode=c.mode;
    this.changes=[];this.flash=0;this.locked=false;this.wake();
  }
  private change(a:NoelActor):AstraChange|undefined{
    return this.changes.find(c=>c.actor===a&&c.id===a.id);
  }
  private visible(a:NoelActor,mode:number):number{
    if(mode!==0)return mode;
    return a.route!==undefined?a.route:a.style();
  }
  private target(a:NoelActor):number{
    const c=this.change(a);return this.visible(a,c?c.mode:a.mode);
  }
  private put(a:NoelActor,mode:number):void{
    const c=this.change(a);
    if(c?c.mode===mode:a.mode===mode)return;
    const same=this.visible(a,mode)===a.style();
    if(!a.active||same){
      // A second tap may undo the first before the 90ms midpoint. Reverse
      // the envelope at the same opacity, never briefly show a third look.
      a.mode=mode;
      if(c){c.mode=mode;c.applied=true;c.t=Math.max(c.t,AS_FULL-c.t);}
    }else if(c){
      c.t=Math.min(c.t,AS_FULL-c.t);c.mode=mode;c.applied=false;
    }else this.changes.push({actor:a,id:a.id,mode,t:0,applied:false});
  }
  tick(dt:number,tracks:ReadonlyArray<NoelActor>):void{
    const d=Number.isFinite(dt)?Math.max(0,dt):0;
    this.idle+=d;this.flash=Math.max(0,this.flash-d);
    for(let i=this.changes.length-1;i>=0;--i){
      const c=this.changes[i];
      if(c.actor.id!==c.id||tracks.indexOf(c.actor)<0){this.changes.splice(i,1);continue;}
      c.t+=d;
      if(!c.applied&&c.t+1e-8>=AS_HALF){c.actor.mode=c.mode;c.applied=true;}
      if(c.t+1e-8>=AS_FULL)this.changes.splice(i,1);
    }
  }
  effect(a:NoelActor):{fade:number;star:number}{
    const c=this.locked?undefined:this.change(a);
    if(!c)return {fade:1,star:0};
    const z=asEase(Math.min(c.t,AS_FULL-c.t)/AS_HALF);
    return {fade:1-.83*z,star:Math.sin(Math.PI*c.t/AS_FULL)};
  }
  hud(hidden:boolean,dual:boolean):{alpha:number;selected:number;swapDisabled:boolean}{
    if(this.locked&&!hidden)this.wake();
    this.locked=hidden;
    if(hidden)return {alpha:0,selected:-1,swapDisabled:true};
    return {alpha:.57+.43*(1-asEase((this.idle-4)/.30)),selected:this.flash>0&&dual?3:this.selected,swapDisabled:!dual};
  }
  // Actual shoulder centre instead of a half-screen partition. A nearby
  // shoulder can never steal a face tap, even when the two actors cross.
  private hit(a:NoelActor,x:number,y:number):number{
    const w=Math.max(28,a.fw);
    const face=asSquare((x-a.cx)/(.66*w))+asSquare((y-a.cy)/(.80*w));
    if(face<=1)return face-2;
    const down=(a.neckY-y)/w;
    if(down<-.35||down>2.22)return Infinity;
    const shoulder=a.shoulderX!==undefined&&Number.isFinite(a.shoulderX)?a.shoulderX:a.neckX;
    const axis=a.neckX+(shoulder-a.neckX)*asEase((down+.10)/.67);
    const radius=Math.max(.80*w,Math.min(1.78*w,.52*a.span));
    const side=x-axis;
    const q=asSquare(side/radius)+asSquare((down-.86)/1.39);
    if(q>1)return Infinity;
    return .68*q+.32*asSquare(side/132);
  }
  swappable(tracks:ReadonlyArray<NoelActor>):boolean{
    const a=tracks[0],b=tracks[1];
    return !!(a&&b&&a.active&&b.active&&a.style()&&b.style()&&a.style()!==b.style());
  }
  touch(nx:number,ny:number,tracks:ReadonlyArray<NoelActor>):"camera"|"handled"|"none"{
    if(this.locked||!Number.isFinite(nx)||!Number.isFinite(ny)||nx<0||nx>1||ny<0||ny>1)return "none";
    const x=720*nx-360,y=640-1280*ny,ui=NOEL_UI;
    this.wake();
    const active=tracks.filter(a=>a.active&&a.id!==-1&&a.style()!==0);
    if(!active.length)return "none";
    if(asSquare(x-ui.cameraX)+asSquare(y-ui.cameraY)<=asSquare(37))return "camera";
    if(Math.abs(y-ui.barY)<=35&&Math.abs(x-ui.barX)<=ui.barW*.5){
      const slots=this.swappable(tracks)?4:3;
      const slot=Math.max(0,Math.min(slots-1,Math.floor((x-ui.barX+ui.barW*.5)*slots/ui.barW)));
      if(slot===3){
        if(active.length>=2){
          const a=active[0],b=active[1],left=this.target(a),right=this.target(b);
          if(left!==right&&left!==0&&right!==0){
            this.put(a,right);this.put(b,left);this.selected=-1;
          }
          this.flash=.48;
        }
      }else{
        this.preset=slot;this.selected=slot;this.flash=0;
        // Include a temporarily hidden track so it comes back in the
        // requested global look. Genuine new IDs inherit preset via assign.
        for(const a of tracks)if(a.id!==-1)this.put(a,slot);
      }
      return "handled";
    }
    let picked:NoelActor|undefined,min=Infinity;
    for(const a of active){
      const score=this.hit(a,x,y);
      if(score<min){min=score;picked=a;}
    }
    if(!picked)return "none";
    const next=this.target(picked)===1?2:1;
    this.put(picked,next);
    console.log("[Noel] tapped face/body "+picked.id+" -> "+next);
    this.selected=-1;this.flash=0;
    return "handled";
  }
}

class TiltGate{
  since=-1; latched=false;
  sample(up:number,now:number,gap:number,high:number,low:number,hold:number):boolean{
    if(gap>.1001||!isFinite(up))this.since=-1;
    if(up<low){this.latched=false;this.since=-1;}
    if(this.latched||!(up>high)){this.since=-1;return false;}
    if(this.since<0)this.since=now;
    if(now-this.since+1e-7<hold)return false;
    this.latched=true;this.since=-1;return true;
  }
}


export {VictoryV7,inspectVictoryV7,handEllipseV7,TiltGate,NoelV7Selector};