// Snowlight · 2026.  All face/hand input and frame copies live in the renderer.
// No canvas, network, file writes or retained photo history.
function bound(v:number,lo:number=0,hi:number=1):number {return Math.max(lo,Math.min(hi,v));}
function p2(x:number,y:number):APJS.Vector2f {return new APJS.Vector2f(x,y);}
function rand(lo:number,hi:number):number {return lo+Math.random()*(hi-lo);}
const deg=180/Math.PI;

class LayerSprite {
  obj:APJS.SceneObject;
  st:APJS.ScreenTransform;
  im:APJS.Image;
  constructor(o:APJS.SceneObject,order:number) {
    this.obj=o; this.st=o.getComponent('ScreenTransform') as APJS.ScreenTransform;
    this.im=o.getComponent('Image') as APJS.Image;
    this.im.autoSortingOrder=false; this.im.sortingOrder=order;
  }
  place(x:number,y:number,w:number,h:number,r:number,a:number):void {
    this.st.anchoredPosition=p2(x,y); this.st.sizeDelta=p2(w,h);
    this.st.rotation=r; this.im.opacity=bound(a);
  }
}

class Flurry {
  sprite:LayerSprite; near:boolean; extra:boolean; x:number; y:number;
  size:number; speed:number; phase:number; freq:number; opacity:number;
  visible=true;
  constructor(source:APJS.SceneObject,near:boolean,extra:boolean) {
    this.near=near;this.extra=extra;
    const o=source.clone();o.enabled=true;
    this.sprite=new LayerSprite(o,near?67:61);
    this.x=rand(-400,400);this.y=rand(-700,700);
    this.size=near?rand(24,73):rand(3.5,11.5);
    this.speed=near?rand(37,78):rand(119,228);
    this.phase=rand(0,6.283);this.freq=rand(0.4,1.32);
    this.opacity=near?rand(.29,.69):rand(.48,.96);
    this.sprite.st.sizeDelta=p2(this.size,this.size);
  }
  step(dt:number,t:number,surge:number):void {
    this.y-=dt*this.speed*(1+surge);
    if(this.y < -710){this.y+=1420;this.x=rand(-400,400);}
    const active=!this.extra || surge>.004;
    if(active!==this.visible){this.sprite.obj.enabled=active;this.visible=active;}
    if(!active) return;
    const x=this.x+Math.sin(this.phase+t*this.freq)*(this.near?39:24);
    this.sprite.st.anchoredPosition=p2(x,this.y);
    let a=this.opacity*(this.extra?surge:1)*(.87+.13*Math.sin(this.phase+3.1*t));
    // Avoid a dense white veil across eyes and mouth in common front-camera portraits.
    if(Math.abs(x)<131 && this.y>-75 && this.y<270) a*=this.near ? .28 : .6;
    this.sprite.im.opacity=a;
  }
}

class GoldDust {
  sprite:LayerSprite; dx:number=0;dy:number=0;size:number=0;delay:number=0;
  constructor(source:APJS.SceneObject){
    const o=source.clone();o.enabled=false;this.sprite=new LayerSprite(o,73);
  }
  seed(i:number,n:number):void {
    const a=6.283*(i+Math.random()*.68)/n;const d=rand(89,345);
    this.dx=Math.cos(a)*d;this.dy=Math.sin(a)*d+55;
    this.size=rand(13,47);this.delay=rand(0,.11);
  }
  step(x:number,y:number,t:number):void {
    const u=(t-this.delay)/.84;
    if(u<0||u>=1){if(this.sprite.obj.enabled)this.sprite.obj.enabled=false;return;}
    if(!this.sprite.obj.enabled)this.sprite.obj.enabled=true;
    const d=1-Math.pow(1-u,3);const w=this.size*(.52+.56*Math.sin(u*3.14159));
    this.sprite.place(x+this.dx*d,y+this.dy*d-95*u*u,w,w,u*91,Math.min(1,u*22)*(1-u*u));
  }
}

// Image-space 106 landmarks. Face points are Y-up; pitch is in radians, up negative.
class WinterPortrait {
  list:LayerSprite[]=[];
  constructor(nodes:APJS.SceneObject[]){
    for(let i=0;i<nodes.length;i++)this.list.push(new LayerSprite(nodes[i],30+i));
    this.list[4].im.flipX=true;this.list[6].im.flipX=true;
  }
  clear():void {for(let i=0;i<7;i++)this.list[i].im.opacity=0;}
  apply(face:APJS.Face106Interface,strength:number):void {
    const p=face.pointsArray;
    if(!p||p.length<212){this.clear();return;}
    const x=(i:number):number=>(p[i*2]-.5)*720;
    const y=(i:number):number=>(p[i*2+1]-.5)*1280;
    const dx=x(28)-x(4),dy=y(28)-y(4);
    const fw=Math.sqrt(dx*dx+dy*dy),tilt=Math.atan2(dy,dx)*deg;
    if(!(fw>16)||fw>1800||!isFinite(tilt)){this.clear();return;}
    const a=strength*bound(1.48-Math.abs(face.yaw)*.9);
    for(let j=0;j<2;j++){
      const left=j===0;const side=left?5:27,lower=left?57:62,wing=left?80:81;
      const cx=.44*x(side)+.31*x(lower)+.25*x(wing);
      const cy=.44*y(side)+.31*y(lower)+.25*y(wing)-.012*fw;
      const wingSpan=Math.abs(x(wing)-x(side));
      const aspect=bound(wingSpan/(fw*.36),.3,1.06);
      this.list[j].place(cx,cy,fw*.48*aspect,fw*.287,tilt,a*bound(aspect*1.38));
      const tip=left?33:42,mid=left?34:41,third=left?35:40;
      const bx=.29*x(tip)+.42*x(mid)+.29*x(third);
      const by=.29*y(tip)+.42*y(mid)+.29*y(third)+.006*fw;
      const br=tilt+(left?11:-11);
      this.list[3+j].place(bx,by,fw*.215*aspect,fw*.061,br,bound(a*2.26)*aspect);
      const outer=left?52:61,top=left?53:60,inner=left?72:75;
      const ex=.28*x(outer)+.43*x(top)+.29*x(inner);
      const ey=.28*y(outer)+.43*y(top)+.29*y(inner)+.004*fw;
      this.list[5+j].place(ex,ey,fw*.161*aspect,fw*.04,br,bound(a*1.56)*aspect);
    }
    this.list[2].place(x(46),y(46),fw*.203,fw*.146,tilt,bound(a*1.23));
  }
}

@component()
export class Snowlight extends APJS.BasicScriptComponent {
  @header("雪夜设置 · Snowlight")
  @serializeProperty @slider(0,0.7,0.01) @tooltip("冻红妆透明度，0–0.7。") blush:number=.36;
  @serializeProperty @spinBox(12,70,1) @tooltip("基础雪粒总数 12–70，约 1/5 前景，触发时翻倍。") snowCount:number=49;
  @serializeProperty @slider(8,35,1) @tooltip("持续仰头的角度阈值，度。") tiltDeg:number=14;
  @serializeProperty @slider(100,500,5) @tooltip("暖白快门持续时间，毫秒。") flashMs:number=150;
  @serializeProperty @slider(1,7,0.1) @tooltip("显影停留时长，秒。") holdSec:number=3;
  @serializeProperty @slider(.1,.8,.01) @tooltip("仰头保持时长，秒。") tiltHold:number=.25;
  @serializeProperty @slider(.4,3,.1) @tooltip("回落后防误触，秒。") coolSec:number=1.5;
  @serializeProperty @slider(.5,.85,.01) @tooltip("相框宽度占画面比例。") printScale:number=.75;

  @header("渲染绑定 · 无须改动")
  @serializeProperty liveCam!:APJS.SceneObject;
  @serializeProperty frontCam!:APJS.SceneObject;
  @serializeProperty lights!:APJS.SceneObject;
  @serializeProperty blushL!:APJS.SceneObject;
  @serializeProperty blushR!:APJS.SceneObject;
  @serializeProperty nose!:APJS.SceneObject;
  @serializeProperty browL!:APJS.SceneObject;
  @serializeProperty browR!:APJS.SceneObject;
  @serializeProperty lashL!:APJS.SceneObject;
  @serializeProperty lashR!:APJS.SceneObject;
  @serializeProperty snow!:APJS.SceneObject;
  @serializeProperty flake!:APJS.SceneObject;
  @serializeProperty star!:APJS.SceneObject;
  @serializeProperty paper!:APJS.SceneObject;
  @serializeProperty photo!:APJS.SceneObject;
  @serializeProperty frame!:APJS.SceneObject;
  @serializeProperty white!:APJS.SceneObject;

  private ready=false;
  private elapsed=0; private clock=0; private rest=0;
  private mode=0; // 0 idle, 1 exposure, 2 developing, 3 outgoing
  private poseId=-1; private upSince=-1; private headLatch=false;
  private openTime=0; private released=.2; private palmLatch=false;
  private handId=-1; private gx=0; private gy=0;
  private tSpark=8;private captured=false;
  private fadeStart=1;private alpha=0;private targetRoll=0;
  private duration=.15;private peak=.30;
  private primed=false;
  private camera!:APJS.Camera; private holder!:APJS.ScreenTransform;
  private tint!:WinterPortrait;
  private pic!:LayerSprite;private border!:LayerSprite;
  private shutter!:LayerSprite;private lamps!:LayerSprite;
  private flakes:Flurry[]=[];private sparks:GoldDust[]=[];
  private emptyTexture!:APJS.Texture;
  private snapshot:APJS.Texture|null=null;
  private tap!:(e:APJS.IEvent)=>void;
  private start!:(e:APJS.IEvent)=>void;

  onStart():void {
    this.tap=(e:APJS.IEvent):void=>{
      const touch=e.args[0] as APJS.TouchData;
      if(touch && touch.phase===APJS.TouchPhase.Began && this.ready)this.request("tap",0,0);
    };
    this.start=(e:APJS.IEvent):void=>{if(this.ready)this.restart();};
    const events=APJS.EventManager.getGlobalEmitter();
    events.on(APJS.EventType.Touch,this.tap,this);
    events.on(APJS.EventType.RecordStart,this.start,this);
  }
  onDestroy():void {
    const events=APJS.EventManager.getGlobalEmitter();
    if(this.tap)events.off(APJS.EventType.Touch,this.tap,this);
    if(this.start)events.off(APJS.EventType.RecordStart,this.start,this);
    if(this.ready)this.dropPrint();
  }

  private prepare():boolean {
    if(!(this.liveCam&&this.frontCam&&this.lights&&this.blushL&&this.blushR&&this.nose&&this.browL&&this.browR&&this.lashL&&this.lashR&&this.snow&&this.flake&&this.star&&this.paper&&this.photo&&this.frame&&this.white))return false;
    this.camera=this.liveCam.getComponent("Camera") as APJS.Camera;
    const front=this.frontCam.getComponent("Camera") as APJS.Camera;
    if(!this.camera||!front||!this.camera.renderTexture)return false;
    // These cameras are kept in separate Foreground render groups.
    // Lower group contains the live grade, cosmetics, snow, lights and gold dust;
    // upper group draws only the exposure and paper, never copied into its own photo.
    this.lamps=new LayerSprite(this.lights,5);
    this.tint=new WinterPortrait([this.blushL,this.blushR,this.nose,
      this.browL,this.browR,this.lashL,this.lashR]);
    this.holder=this.paper.getComponent("ScreenTransform") as APJS.ScreenTransform;
    this.pic=new LayerSprite(this.photo,101);this.border=new LayerSprite(this.frame,102);
    this.shutter=new LayerSprite(this.white,110); this.emptyTexture=this.pic.im.texture;
    const count=bound(Math.round(this.snowCount),12,70);
    for(let i=0;i<count*2;i++){
      const soft=(i%count)%5===0;
      this.flakes.push(new Flurry(soft?this.flake:this.snow,soft,i>=count));
    }
    for(let i=0;i<16;i++)this.sparks.push(new GoldDust(this.star));
    this.snow.enabled=false;this.flake.enabled=false;this.star.enabled=false;
    this.ready=true;
    console.log("[Noel] ready, snow "+count+"+ "+count);
    this.restart();return true;
  }

  private dropPrint():void {
    this.pic.im.opacity=0;this.border.im.opacity=0;
    this.pic.im.texture=this.emptyTexture;this.snapshot=null;
    this.alpha=0;this.captured=false;
  }
  private restart():void {
    this.dropPrint();this.shutter.im.opacity=0;
    this.tSpark=8;this.clock=0;this.mode=0;this.rest=0;
    this.poseId=-1;this.headLatch=false;this.upSince=-1;
    this.handId=-1;this.openTime=0;this.released=.25;this.palmLatch=false;
    this.primed=false;
    console.log("[Noel] quiet 2s");
  }
  private request(reason:string,x:number,y:number):void {
    if(this.mode===2 && reason!=="pitch" && this.clock>.12) {
      this.beginFade(reason);return;
    }
    if(this.mode!==0||this.clock<2||this.rest>0){
      if(reason==="tap") console.log("[Noel] blocked "+this.mode+" "+this.clock.toFixed(2)+" cool="+this.rest.toFixed(2));
      return;
    }
    this.gx=x;this.gy=y;this.tSpark=0;
    for(let i=0;i<this.sparks.length;i++)this.sparks[i].seed(i,this.sparks.length);
    this.mode=1;this.clock=0;
    this.duration=bound(this.flashMs,100,500)*.001;
    this.peak=.22+this.duration*.42;
    this.targetRoll=rand(-3,3);
    this.captured=false;
    console.log("[Noel] burst: "+reason);
  }

  private track(dt:number):void {
    const result=APJS.AlgorithmManager.getResult();
    if(!result){this.tint.clear();this.upSince=-1;this.openTime=0;return;}
    const face=result.getFaceCount()>0?result.getFaceBaseInfo(0):null;
    if(face){
      this.tint.apply(face,bound(this.blush,0,.7));
      if(face.ID!==this.poseId){this.poseId=face.ID;this.upSince=-1;this.headLatch=false;}
      const pitch=-face.pitch*deg, threshold=bound(this.tiltDeg,8,35);
      if(pitch>=threshold){
        if(this.upSince<0)this.upSince=this.elapsed;
        const held=this.elapsed-this.upSince;
        if(!this.headLatch && held>=bound(this.tiltHold,.1,.8)){
          this.headLatch=true;this.request("pitch",0,0);
        }
      }else{this.upSince=-1;if(pitch<threshold-4)this.headLatch=false;}
    }else {
      this.tint.clear();this.upSince=-1;this.poseId=-1;this.headLatch=false;
    }
    let open=false;
    const hands=result.getHandCount();
    for(let i=0;i<hands;i++){
      const h=result.getHandInfo(i);
      if(!h||(h.action!==APJS.HandAction.HandOpen&&h.action!==APJS.HandAction.Spread))continue;
      open=true;
      if(this.handId!==h.ID){this.handId=h.ID;this.openTime=0;}
      this.released=0;this.openTime+=dt;
      if(this.openTime>=.058&&!this.palmLatch){
        this.palmLatch=true;
        const pt=h.landmarks[21];
        const px=pt?pt.x:h.rect.x+h.rect.width*.5;
        const py=pt?pt.y:h.rect.y+h.rect.height*.5;
        this.request("palm",(bound(px)-.5)*720,(bound(py)-.5)*1280);
      }
      break;
    }
    if(!open){this.openTime=0;this.released+=dt;if(this.released>.18)this.palmLatch=false;}
  }

  private copyOnce():void {
    this.captured=true;
    const rt=this.camera.renderTexture;
    const ratio=rt.getWidth()/Math.max(1,rt.getHeight());
    const wr=Math.min(1,(9/16)/Math.max(.05,ratio));
    const hr=Math.min(1,ratio*16/9);
    const crop=new APJS.Rect((1-wr)/2,(1-hr)/2,wr,hr);
    this.snapshot=APJS.CaptureFrameHelper.captureCameraOutput(this.camera,crop,.95);
    if(!this.snapshot) {
      console.error("[Noel] live camera does not have a capture target");
      return;
    }
    console.log("[Noel] copied @"+this.clock.toFixed(3)+"s from "+rt.getWidth()+"x"+rt.getHeight());
  }
  private develop():void {
    if(!this.snapshot)return;
    this.pic.im.texture=this.snapshot;
    this.paper.setEnabledInHierarchy(true);
    this.mode=2;this.clock=0;this.pose(0,0);
    console.log("[Noel] still; background runs");
  }
  private pose(t:number,a:number):void {
    const z=bound(t)-1;
    const ease=1+2.70158*z*z*z+1.70158*z*z;
    const k=bound(this.printScale,.5,.85)/.75*(.65+.35*ease);
    this.holder.scale=p2(k,k);
    this.holder.anchoredPosition=p2(0,32-(1-ease)*137);
    this.holder.rotation=this.targetRoll*(.4+.6*ease);
    this.alpha=a;this.border.im.opacity=a;this.pic.im.opacity=a;
  }
  private beginFade(source:string):void {
    this.fadeStart=this.alpha;this.mode=3;this.clock=0;
    console.log("[Noel] fade: "+source);
  }
  private cool():void {
    this.shutter.im.opacity=0;this.dropPrint();this.mode=0;
    this.clock=2;this.rest=bound(this.coolSec,.4,3);
    console.log("[Noel] return, cooldown "+this.rest.toFixed(2));
  }

  private animate():void {
    if(this.mode===1){
      const u=(this.clock-.22)/this.duration;
      let a=0;
      if(!this.captured && this.clock>=this.peak){
        // A one-shot GPU copy is scheduled for AFTER_RENDER; show only on a later frame.
        this.copyOnce(); a=1;
      }else if(u<.42){a=bound(u/.42);a=a*a;}
      else if(u<1){a=Math.pow(bound((1-u)/.58),1.48);}
      this.shutter.im.opacity=a;
      if(this.captured&&u>=1&&a<=0){
        if(this.snapshot)this.develop();else this.cool();
      }
    }else if(this.mode===2){
      const z=bound(this.clock/.42);
      this.pose(z,bound(this.clock/.125));
      if(this.clock>=bound(this.holdSec,1,7))this.beginFade("timer");
    }else if(this.mode===3){
      const u=bound(this.clock/.26);
      this.alpha=this.fadeStart*(1-u*u*(3-2*u));
      this.pic.im.opacity=this.alpha;this.border.im.opacity=this.alpha;
      if(u>=1)this.cool();
    }
  }
  onUpdate(deltaTime:number):void {
    if(!this.ready&&!this.prepare())return;
    const dt=Math.max(0,deltaTime);
    this.elapsed+=dt;this.clock+=dt;this.tSpark+=dt;
    if(this.rest>0)this.rest=Math.max(0,this.rest-dt);
    if(!this.primed&&this.clock>=2){this.primed=true;console.log("[Noel] armed");}
    // Never count camera gaps or the interval before the first observed up pose.
    if(dt>.18){this.upSince=-1;this.openTime=0;}
    this.track(Math.min(dt,.085));
    let boost=this.mode===0?0:(this.mode===3?(1-bound(this.clock/.26)):1);
    for(let i=0;i<this.flakes.length;i++)this.flakes[i].step(Math.min(dt,.14),this.elapsed,boost);
    for(let i=0;i<this.sparks.length;i++)this.sparks[i].step(this.gx,this.gy,this.tSpark);
    this.lamps.im.opacity=.8+.045*Math.sin(this.elapsed*1.87);
    this.animate();
  }
}
