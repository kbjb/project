export const NOEL_UI = {
  barX: -14, barY: -510, barW: 480, barH: 60, slotW: 120,
  chipW: 110, chipH: 48, cameraX: 265, cameraY: -510, cameraSize: 54
};
export interface NoelActor {
  active: boolean; id: number; mode: number;
  cx: number; cy: number; fw: number; neckX: number; neckY: number; span: number;
  style(): number;
}
type Change = { t: number; mode: number; applied: boolean };
const sat=(x:number):number=>Math.max(0,Math.min(1,x));
const sm=(x:number):number=>{const q=sat(x);return q*q*(3-2*q);};
const DEER=1,SANTA=2;
const HALF=.09,DURATION=.18;
const look=(v:number):number=>v===SANTA?SANTA:DEER;
const sq=(x:number):number=>x*x;
export class NoelV7Selector {
  preset=0;
  private selected=0;
  private swapReset=-1;
  private idle=0;
  private changes: {[id:string]:Change}={};
  wake():void{this.idle=0;}
  resetVisuals():void{this.changes={};this.selected=this.preset;this.swapReset=-1;this.wake();}
  private target(a:NoelActor):number{
    const c=this.changes[a.id];
    return c&&c.mode!==0?c.mode:look(a.style());
  }
  private put(a:NoelActor,mode:number):void{
    const change=this.changes[a.id];
    if(change&&change.mode===mode)return;
    if(!change&&a.mode===mode)return;
    if(change&&!change.applied){change.mode=mode;return;}
    this.changes[a.id]={t:0,mode,applied:false};
  }
  tick(dt:number,tracks:ReadonlyArray<NoelActor>):void{
    const d=Math.max(0,dt);
    this.idle+=d;
    if(this.swapReset>=0) {
      this.swapReset-=d;
      if(this.swapReset<0&&this.selected===3)this.selected=-1;
    }
    for(const id of Object.keys(this.changes)){
      const c=this.changes[id];
      const a=tracks.find(t=>t.id===+id);
      if(!a){delete this.changes[id];continue;}
      c.t+=d;
      if(!c.applied&&c.t>=HALF){a.mode=c.mode;c.applied=true;}
      if(c.t>=DURATION)delete this.changes[id];
    }
  }
  effect(a:NoelActor):{fade:number;star:number}{
    const c=this.changes[a.id];
    if(!c)return {fade:1,star:0};
    const q=sat(c.t/DURATION);
    const phase=q<.5?sm(q*2):sm((1-q)*2);
    return {fade:1-.92*phase,star:Math.sin(q*Math.PI)};
  }
  hud(hidden:boolean,dual:boolean):{alpha:number;selected:number;swapDisabled:boolean}{
    return {alpha:hidden?0:.35+.65*(1-sm((this.idle-4)/.33)),selected:this.selected,swapDisabled:!dual};
  }
  touch(nx:number,ny:number,tracks:ReadonlyArray<NoelActor>):"camera"|"handled"|"none"{
    if(!isFinite(nx)||!isFinite(ny))return "none";
    const x=720*nx-360,y=640-1280*ny;
    const ui=NOEL_UI;
    this.wake();
    const active=tracks.filter(a=>a.active).sort((a,b)=>a.cx-b.cx);
    if(sq(x-ui.cameraX)+sq(y-ui.cameraY)<=sq(33))return "camera";
    if(Math.abs(y-ui.barY)<=35&&Math.abs(x-ui.barX)<=ui.barW*.5){
      const slot=Math.max(0,Math.min(3,Math.floor((x-ui.barX+ui.barW*.5)/ui.slotW)));
      if(slot===3){
        if(active.length>=2){
          const a=active[0],b=active[1],am=this.target(a),bm=this.target(b);
          this.put(a,bm);this.put(b,am);
          this.selected=3;this.swapReset=.64;
        }
      } else {
        this.preset=slot;this.selected=slot;this.swapReset=-1;
        for(const a of active)this.put(a,slot);
      }
      return "handled";
    }
    let picked:NoelActor|undefined;
    let min=Infinity;
    for(const a of active){
      const w=Math.max(28,a.fw);
      const face=sq((x-a.cx)/(.70*w))+sq((y-a.cy)/(.80*w));
      const down=a.neckY-y;
      const torso=sq((x-a.neckX)/Math.max(.81*w,.51*a.span))+sq((down-.88*w)/(1.30*w));
      const score=face<=1?face-1.1:(down>=-.12*w&&torso<=1?torso:Infinity);
      if(score<min){min=score;picked=a;}
    }
    if(!picked)return "none";
    this.put(picked,this.target(picked)===DEER?SANTA:DEER);
    this.selected=-1;this.swapReset=-1;
    return "handled";
  }
}
