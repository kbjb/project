/** Screen-space, handedness-independent peace-sign tracking for Snowlight.
 * APJS Hand2DInfo uses pixel-normalized Y up and the 22 landmarks documented
 * in APJS.d.ts. Its IDs are not shared by the 3D tracker or face tracker.
 */
type VPoint={x:number,y:number};
type VCandidate={id:number,x:number,y:number,angle:number,score:number,nativeV:boolean};
export interface VictoryFrame {
  owner:number; x:number; y:number; hasCandidate:boolean; valid:boolean;
  charged:boolean; fired:boolean; latched:boolean; progress:number;
  angle:number; held:number; nativeV:boolean;
}
const W=720,H=1280,DEG=180/Math.PI, DWELL=.450;
function vb(n:number,a:number,b:number):number{return Math.max(a,Math.min(b,n));}
function hypot(x:number,y:number):number{return Math.sqrt(x*x+y*y);}
function minus(a:VPoint,b:VPoint):VPoint{return {x:a.x-b.x,y:a.y-b.y};}
function dot(a:VPoint,b:VPoint):number{return a.x*b.x+a.y*b.y;}
function mag(a:VPoint):number{return hypot(a.x,a.y);}
function cosine(a:VPoint,b:VPoint):number{
  return vb(dot(a,b)/Math.max(.0001,mag(a)*mag(b)),-1,1);
}
function finitePoint(p:APJS.Vector2f|undefined):boolean{
  return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
}
function screenLandmarks(hand:APJS.Hand2DInfo):VPoint[]|null{
  const p=hand.landmarks;
  if(!p||p.length<21)return null;
  const points:VPoint[]=[];
  for(let i=0;i<21;i++){
    if(!finitePoint(p[i]))return null;
    points.push({x:(p[i].x-.5)*W,y:(p[i].y-.5)*H});
  }
  return points;
}
function finger(p:VPoint[],i:number){
  const a=minus(p[i+1],p[i]),b=minus(p[i+2],p[i+1]),c=minus(p[i+3],p[i+2]);
  const vec=minus(p[i+3],p[i]),sum=mag(a)+mag(b)+mag(c),reach=mag(vec);
  return {vec,reach,straight:reach/Math.max(sum,.01),kink:Math.min(cosine(a,b),cosine(b,c))};
}
/** Native Victory may slightly relax projected geometry but can never replace it.
 * Dot products, radial distances and absolute tip separation do not require
 * left/right or palm/back classification and survive reflection and rotation.
 */
export function inspectVictoryV7(hand:APJS.Hand2DInfo):VCandidate|null{
  if(!Number.isFinite(hand.ID)||hand.ID===-1)return null;
  const p=screenLandmarks(hand);if(!p)return null;
  const nativeV=hand.action===APJS.HandAction.Victory;
  const axis=minus(p[9],p[0]),height=mag(axis);
  const span=mag(minus(p[5],p[17]));
  const scale=Math.max(span,height*.74);
  if(scale<15||height<18||height>510)return null;
  const index=finger(p,5),middle=finger(p,9),ring=finger(p,13),little=finger(p,17);
  const extended=(f:ReturnType<typeof finger>):boolean=>
    f.reach>scale*(nativeV?.46:.55)&&f.straight>(nativeV?.83:.91)&&
    f.kink>(nativeV?.25:.57)&&cosine(f.vec,axis)>(nativeV?.39:.53);
  if(!extended(index)||!extended(middle))return null;
  const relative=index.reach/Math.max(middle.reach,.1);
  if(relative<.58||relative>1.41)return null;
  const folded=(f:ReturnType<typeof finger>,mcp:number,other:number):boolean=>{
    const outward=dot(f.vec,axis)/height,ray=mag(minus(p[mcp+3],p[0]));
    return outward<other*(nativeV?.46:.35)&&
      (f.straight<(nativeV?.89:.83)||f.kink<.31||ray<height*1.10)&&
      f.reach<Math.max(other*.72,scale*.57);
  };
  const main=(index.reach+middle.reach)*.5;
  if(!folded(ring,13,main)||!folded(little,17,main))return null;
  const spread=mag(minus(p[8],p[12]));
  const angle=DEG*Math.acos(cosine(index.vec,middle.vec));
  if(angle<(nativeV?6:10)||angle>(nativeV?72:64)||
     spread<scale*(nativeV?.195:.28)||spread>scale*1.52)return null;
  const thumb=minus(p[4],p[9]);
  const fwd=dot(thumb,axis)/height;
  const outward=mag(minus(p[4],p[2]));
  const center={x:(p[0].x+p[9].x)*.5,y:(p[0].y+p[9].y)*.5};
  if(fwd>height*.24||mag(minus(p[4],center))>scale*(nativeV?.98:.86)||
     (outward>scale*.59&&mag(thumb)>scale*.78))return null;
  return {id:hand.ID,x:.5*(p[8].x+p[12].x),y:.5*(p[8].y+p[12].y),
          angle,score: (nativeV?.35:0)+.5*(index.straight+middle.straight)+
                  .19*vb(scale/92,0,1),nativeV};
}
/** Ellipse in top-left pixel coordinates, matching the costume shader guards.
 * Normalized tracker rect is bottom-left. Trim to measured landmark bounds
 * when available so a broad detector box does not clip a large area of fabric.
 */
export function handEllipseV7(r:APJS.AlgorithmResult|null,i:number):[number,number,number,number]{
  const h=r&&i>=0&&i<r.getHand2DCount()?r.getHand2DInfo(i):null;
  if(!h)return [0,0,0,0];
  const p=screenLandmarks(h);
  if(p){
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    for(const q of p){
      x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);
    }
    const width=x1-x0,height=y1-y0;
    if(width>5&&height>5)
      return [W*.5+.5*(x0+x1),H*.5-.5*(y0+y1),.64*width+8,.64*height+8];
  }
  const a=h.rect;
  if(!a||![a.x,a.y,a.width,a.height].every(Number.isFinite)||a.width<.008||a.height<.008)
    return [0,0,0,0];
  return [W*(a.x+a.width*.5),H*(1-a.y-a.height*.5),W*a.width*.63+4,H*a.height*.63+4];
}
export class VictoryV7 {
  private owner=-1; private x=0; private y=0; private angle=0; private nativeV=false;
  private held=0; private lost=0; private released=0; private latched=false;private wasValid=false;
  reset():void{
    this.owner=-1;this.x=0;this.y=0;this.angle=0;this.nativeV=false;this.held=0;
    this.lost=0;this.released=0;this.latched=false;this.wasValid=false;
  }
  private drop():void{this.owner=-1;this.held=0;this.lost=0;this.wasValid=false;}
  sample(r:APJS.AlgorithmResult|null,dt:number,eligible:boolean):VictoryFrame{
    const raw=Number.isFinite(dt)?Math.max(dt,0):0;
    const step=vb(raw,0,.072);
    let current:VCandidate|null=null,best:VCandidate|null=null,ownerSeen=false;
    const count=r?Math.min(8,r.getHand2DCount()):0;
    for(let i=0;i<count;i++){
      const h=r!.getHand2DInfo(i);if(!h)continue;
      if(h.ID===this.owner)ownerSeen=true;
      const q=inspectVictoryV7(h);if(!q)continue;
      if(q.id===this.owner)current=q;
      if(!best||q.score>best.score)best=q;
    }
    let fired=false;
    if(this.latched){
      if(best)this.released=0;else this.released+=step;
      if(this.released>=.16){this.latched=false;this.released=0;}
      this.drop();
    }
    if(!eligible||raw>.115){this.drop();}
    if(eligible&&!this.latched){
      // A conflicting observation of the same ID is a deliberate release.
      // A missing ID can keep the UI anchored briefly but cannot earn charge.
      if(this.owner!==-1&&!current){
        this.lost+=step;this.wasValid=false;
        if(ownerSeen||this.lost>.074){this.drop();}
      }
      const pick=(this.owner===-1?best:current);
      if(pick){
        const fresh=this.owner!==pick.id;
        this.owner=pick.id;this.lost=0;
        // Count only intervals bounded by two valid observations of this ID.
        if(this.wasValid&&!fresh&&raw<=.115)this.held+=step;
        this.wasValid=true;this.angle=pick.angle;this.nativeV=pick.nativeV;
        const k=fresh?1:1-Math.exp(-step*28);
        this.x+=(pick.x-this.x)*k;this.y+=(pick.y-this.y)*k;
        if(this.held>=DWELL-1e-8){
          this.held=DWELL;this.latched=true;this.released=0;fired=true;
        }
      }
    }
    const held=this.held,active=this.owner!==-1;
    return {owner:this.owner,x:this.x,y:this.y,hasCandidate:best!==null,
            valid: active&&this.wasValid,charged:fired,fired,latched:this.latched,
            progress:vb(held/DWELL,0,1),angle:this.angle,held,nativeV:this.nativeV};
  }
}
