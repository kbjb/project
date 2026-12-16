/** Native 720x1280 overlay; APJS TouchData positions are normalized Y down. */
export const NOEL_UI={
  barX:-14,barY:-510,barW:480,barH:60,slotW:120,
  chipW:110,chipH:48,cameraX:265,cameraY:-510,cameraSize:54
};
export interface NoelActor {
  active:boolean;id:number;mode:number;route?:number;
  cx:number;cy:number;fw:number;neckX:number;neckY:number;span:number;shoulderX?:number;
  style():number;
}
type AstraChange={actor:NoelActor;id:number;mode:number;t:number;applied:boolean};
const AS_HALF=.09,AS_FULL=.18;
function asSquare(x:number):number{return x*x;}
function asEase(x:number):number{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);}
export class NoelV7Selector {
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
    return {alpha:.35+.65*(1-asEase((this.idle-4)/.30)),selected:this.flash>0&&dual?3:this.selected,swapDisabled:!dual};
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
  touch(nx:number,ny:number,tracks:ReadonlyArray<NoelActor>):"camera"|"handled"|"none"{
    if(this.locked||!Number.isFinite(nx)||!Number.isFinite(ny)||nx<0||nx>1||ny<0||ny>1)return "none";
    const x=720*nx-360,y=640-1280*ny,ui=NOEL_UI;
    this.wake();
    if(asSquare(x-ui.cameraX)+asSquare(y-ui.cameraY)<=asSquare(33))return "camera";
    const active=tracks.filter(a=>a.active&&a.id!==-1);
    if(Math.abs(y-ui.barY)<=35&&Math.abs(x-ui.barX)<=ui.barW*.5){
      const slot=Math.max(0,Math.min(3,Math.floor((x-ui.barX+ui.barW*.5)/ui.slotW)));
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
    this.put(picked,this.target(picked)===1?2:1);
    this.selected=-1;this.flash=0;
    return "handled";
  }
}
