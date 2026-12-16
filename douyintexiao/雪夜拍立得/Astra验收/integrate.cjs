'use strict'
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict')
const P=path.dirname(__dirname), v5=path.join(P,'圣诞双人终版')
const {d,pid,baseHash,baseScene}=JSON.parse(fs.readFileSync(path.join(__dirname,'AstraBuild.json'),'utf8'))
assert.equal(d,path.join(P,'圣诞双人真衣留影版_Astra'))
const get=(d,r)=>fs.readFileSync(path.join(d,r),'utf8').replace(/^\ufeff/,'').replace(/\r\n/g,'\n')
const write=(r,t)=>{const f=path.join(d,r);assert(f.startsWith(d+path.sep));fs.writeFileSync(f,t)}
const sha=(fp)=>crypto.createHash('sha256').update(fs.readFileSync(fp)).digest('hex').toUpperCase()
assert.equal(JSON.parse(get(d,'effect.dyehpj')).projectID,pid)
const file='Assets/Scripts/Snowlight.ts',shader='Assets/Materials/NoelTailor.omtl'
assert.equal(sha(path.join(v5,file)),baseHash);assert.equal(sha(path.join(v5,'Assets/main.scene')),baseScene)
let original=get(v5,file),s=original
function change(needle,text){let i=s.indexOf(needle);assert(i>=0,'not found: '+needle); assert(s.indexOf(needle,i+needle.length)<0,'duplicate: '+needle);s=s.slice(0,i)+text+s.slice(i+needle.length)}
function span(begin,end,text){let i=s.indexOf(begin),j=s.indexOf(end,i+1);assert(i>=0&&j>i,'range: '+begin+'/'+end);s=s.slice(0,i)+text+s.slice(j)}
change('RESETTING=3;','RESETTING=3, CHARGING=4;')
change('neckX=0;neckY=0;waistX=0;span=0;slope=0;chinY=0;',`neckX=0;neckY=0;shoulderX=0;span=0;slope=0;chinY=0;faceH=0;
  // A non-identifying style fallback for clients without native face attributes.
  private noRoute=0;`)
change('this.candidate=AUTO;this.gate.latched=false;','this.candidate=AUTO;this.noRoute=0;this.gate.latched=false;')
change('  style():number{return this.mode!==AUTO?this.mode:this.route;}',`  style():number{return this.mode!==AUTO?this.mode:this.route;}
  defaultLook(dt:number,slot:number):void{
    if(this.route!==AUTO)return;
    this.noRoute+=Math.min(.05,dt);
    if(this.noRoute>.26)this.route=slot===0?DEER:SANTA;
  }
  softenLook(alpha:number):void{
    // Fade only face art, never the real shirt: its colour does not depend on the selected look.
    if(alpha>=1||this.style()===AUTO)return;
    for(let i=0;i<this.parts.length;i++)if(i!==10)this.parts[i].im.opacity*=alpha;
  }`)
change('const textureIndex=[0,0,0,0,0,1,1,2,3,3,8,5,6,7,12,12,10,10,11,11];','const textureIndex=[0,0,0,0,0,1,1,2,3,3,4,5,6,7,12,12,10,10,11,11];')
change('let y=chinY-.246*w,span=2.48*w,waist=x;','let y=chinY-.246*w,span=2.48*w,shoulder=x;')
span('      if(ok[8]&&ok[11])waist=','    // Different response rates',`      shoulder=x+bound(tx((a.x+b.x)*.5)-x,-.28*span,.28*span);
    }
    // Shoulder ownership should not jump with the person's moving jaw.
    const height=bound(length2(chinX-(tx(f[74])+tx(f[76]))*.5,
      chinY-(ty(f[75])+ty(f[77]))*.5)+.275*w,.96*w,1.51*w);
    if(this.style()===DEER)y-=.070*height;
`)
change('this.waistX+=(waist-this.waistX)*k;','this.shoulderX+=(shoulder-this.shoulderX)*k;this.faceH+=(height-this.faceH)*k;')
span('    // The neck shadow disappears','    // The alpha scale',`    // The narrow collar casts its own soft shadow. The only body surface
    // is the original camera garment matte, not an image stretched to the edge.
    sprites[15].im.opacity=0;
    if(this.hasSurface){
      sprites[10].im.sortingOrder=other.active&&this.neckY<other.neckY?15:14;
      sprites[10].place(0,0,720,1280,0,1);
    }else sprites[10].im.opacity=0;
`)
change('  @header("双人精修 · Atelier")',`  @header("雪夜留影 · 手势与实衣")
  @serializeProperty @tooltip("剪刀手优先。保持 450ms，松手取消。") victoryOn:boolean=true;
  @serializeProperty @tooltip("张开手掌并保持；过渡成 V 时不抢拍。") palmOn:boolean=true;
  @serializeProperty @tooltip("抬头并保持；回正后才可再次触发。") pitchOn:boolean=true;
  @serializeProperty @slider(0,1,.01) @tooltip("只调原衣料颜色。0 为原色，领饰不受影响。") dyeStrength:number=.98;
  @header("双人精修 · Atelier")`)
for(const prop of ['gown','coat','tagAuto','tagDeer','tagSanta','backup8','backup9'])change('  @serializeProperty '+prop+'!:APJS.Texture;\n','')
change('  @serializeProperty tailor!:APJS.Material;',`  @serializeProperty tailor!:APJS.Material;
  @serializeProperty rawWardrobe!:APJS.Texture;
  @serializeProperty handMatte!:APJS.Texture;
  @serializeProperty hudGlass!:APJS.Material;
  @serializeProperty hudGlassTex!:APJS.Texture;
  @serializeProperty uiModes!:APJS.Texture;
  @serializeProperty uiActive!:APJS.Texture;
  @serializeProperty uiCamera!:APJS.Texture;
  @serializeProperty uiRing!:APJS.Texture;`)
change(' private showUI=false;','')
change('  private openTime=0; private released=.22; private palmLatch=false; private handId=-1;\n','')
span('  private tracks:Outfit[]=[];', '  private emptyTexture!',`  private tracks:Outfit[]=[];
  private selector=new NoelV7Selector(); private victory=new VictoryV7();
  private modeBar!:LayerSprite;private modePick!:LayerSprite;private modeCamera!:LayerSprite;
  private glassUnder!:LayerSprite;
  private orbit!:LayerSprite;private halo!:LayerSprite;private orbitDust:LayerSprite[]=[];
  private shimmer:LayerSprite[]=[];
  private gx=0;private gy=0;private glow=0;private fill=0;private sizeK=1;
  private h0=v4(0,0,0,0);private h1=v4(0,0,0,0);
  private rawReady=false;private clothingReady=false;private hairReady=false;private handReady=false;
  private checked=false;
`)
span('      const p=touch.position;', '    this.start=(e:APJS.IEvent)',`      if(this.mode!==IDLE&&this.mode!==CHARGING)return;
      const p=touch.position,action=this.selector.touch(p.x,p.y,this.tracks);
      if(action==="camera"&&this.mode===IDLE)this.request("camera");
      if(action==="handled")console.log("[Noel] look changed; no shutter");
      this.redrawUI();
    };
`)
change('this.glasses,this.gown,this.coat,this.mist','this.glasses,this.cape,this.cape,this.mist')
change('this.backup7,this.backup8,this.backup9,this.backup10,','this.backup7,this.backup4,this.backup4,this.backup10,')
change('      if(png[i])continue;','      if(i===8||i===9||png[i])continue; // legacy full-body modes have been retired')
change('    this.icons=[this.tagAuto,this.tagDeer,this.tagSanta];','    if(!(this.uiModes&&this.uiActive&&this.uiCamera&&this.uiRing))return false;')
change('    this.cloth0=this.garment0;this.cloth1=this.garment1;','    this.cloth0=this.garment0;this.cloth1=this.garment1;')
change('      this.buttons.push(cloneLayer(this.white,this.icons[0],108));\n    }',`      this.shimmer.push(cloneLayer(this.white,(this.star.getComponent("Image") as APJS.Image).texture,105));
    }
    const star=(this.star.getComponent("Image") as APJS.Image).texture;
    this.glassUnder=cloneLayer(this.white,this.hudGlassTex||this.uiModes,106);
    this.modeBar=cloneLayer(this.white,this.uiModes,107);
    this.modePick=cloneLayer(this.white,this.uiActive,108);
    this.modeCamera=cloneLayer(this.white,this.uiCamera,108);
    this.orbit=cloneLayer(this.white,this.uiRing,104);
    this.halo=cloneLayer(this.white,this.uiRing,105);
    for(let j=0;j<10;j++)this.orbitDust.push(cloneLayer(this.white,star,105));`)
span('  private redrawUI():void{','  private dropPrint():void{',`  // Everything cloned from the upper 9002 pass is absent from the 9001 still.
  private redrawUI():void{
    if(!this.modeBar)return;
    const hide=this.mode!==IDLE&&this.mode!==CHARGING;
    const hud=this.selector.hud(hide,this.tracks[0].active&&this.tracks[1].active),q=NOEL_UI;
    this.glassUnder.place(q.barX,q.barY,q.barW,q.barH,0,this.hudGlass&&this.hudGlassTex&&this.dressedLive?hud.alpha:0);
    this.modeBar.place(q.barX,q.barY,q.barW,q.barH,0,hud.alpha);
    this.modePick.place(q.barX+(hud.selected-1.5)*q.slotW,q.barY,q.chipW,q.chipH,0,hud.selected<0?0:hud.alpha*.83);
    this.modeCamera.place(q.cameraX,q.cameraY,q.cameraSize,q.cameraSize,0,hud.alpha*.94);
    if(hide){
      this.orbit.im.opacity=0;this.halo.im.opacity=0;
      for(const s of this.orbitDust)s.im.opacity=0;
      for(const s of this.shimmer)s.im.opacity=0;
    }
  }
  private pulse(dt:number):void{
    if(this.mode!==IDLE&&this.mode!==CHARGING)return;
    const a=this.tracks[0],b=this.tracks[1];
    const wanted=this.mode===CHARGING?1:0;
    this.glow+=(wanted-this.glow)*(1-Math.exp(-dt*(wanted?28:20)));
    if(wanted===0&&this.glow<.008)this.glow=0;
    const x=this.gx,y=this.gy,t=this.fill,k=this.sizeK;
    const d=(54-16*ease(t))*k,wave=(26+67*t)*k;
    const intensity=this.glow;
    this.orbit.place(x,y,d,d,0,.74*intensity*safeAlpha(a,b,x,y,.71*d,0));
    this.halo.place(x,y,wave,wave,0,intensity*(.16+.30*Math.sin(t*3.14))*safeAlpha(a,b,x,y,.71*wave,0));
    // Two nonuniform orbits contract from outside the V to the centre.
    // Cancel by fading in place; never jump a fading arc to the screen origin.
    for(let j=0;j<this.orbitDust.length;j++){
      const phase=j*2.39996+(j%2?1:-1)*(1.08*t+.47*this.elapsed);
      const r=(14+(j%3)*3+(38-8*(j%3))*(1-ease(t)))*k;
      const xx=x+Math.cos(phase)*r,yy=y+Math.sin(phase)*r;
      const size=(7+5*t+(j%4)*2.1)*k,opacity=(.57+.38*t)*intensity;
      this.orbitDust[j].place(xx,yy,size,size,phase*28,opacity*safeAlpha(a,b,xx,yy,.71*size,0));
    }
    for(let j=0;j<2;j++){
      const o=this.tracks[j],z=this.selector.effect(o).star;
      const xx=o.neckX+.34*o.fw,yy=o.neckY-.18*o.fw,d=12+.37*o.fw*z;
      this.shimmer[j].place(xx,yy,d,d,28*z,o.active?.78*z*safeAlpha(a,b,xx,yy,.71*d,0):0);
    }
  }
`)
span('    this.handId=-1;this.openTime=0;', '    console.log("[Noel] quiet 2s");', `    this.primed=false;this.selector.resetVisuals();this.victory.reset();
    this.glow=0;this.fill=0;this.sizeK=1;this.checked=false;this.redrawUI();
`)
change('    if(this.mode!==IDLE||this.clock<2||this.rest>0){','    if((this.mode!==IDLE&&!(this.mode===CHARGING&&reason==="victory"))||this.clock<2||this.rest>0){')
change('if(reason==="tap")console.log','if(reason==="camera")console.log')
change('this.captured=false;this.showUI=false;this.redrawUI();','this.captured=false;this.glow=0;this.redrawUI();')
span('    this.mattePresent=!!(portrait', '    const count=result?result.getFaceCount()',`    // getPersonMask proves only the portrait detector. Test each wired
    // segmentation provider separately; the shader additionally gates per pixel.
    this.mattePresent=!!(portrait&&portrait.width>1&&portrait.height>1&&this.personMatte);
    this.rawReady=!!(this.rawWardrobe&&this.rawWardrobe.getWidth()>8&&this.rawWardrobe.getHeight()>8);
    this.clothingReady=!!(this.clothMatte&&this.clothMatte.getWidth()>8&&this.clothMatte.getHeight()>8);
    this.hairReady=!!(this.hairMatte&&this.hairMatte.getWidth()>8&&this.hairMatte.getHeight()>8);
    this.handReady=!!(this.handMatte&&this.handMatte.getWidth()>8&&this.handMatte.getHeight()>8);
    this.h0=v4(...handEllipseV7(result,0));this.h1=v4(...handEllipseV7(result,1));
    if(!this.checked&&this.clock>.55){
      this.checked=true;
      console.log("[Noel] Astra 8 / raw="+(this.rawWardrobe?this.rawWardrobe.getWidth()+"x"+this.rawWardrobe.getHeight():"unbound")+
        " masks/PCHA="+this.mattePresent+"/"+this.clothingReady+"/"+this.hairReady+"/"+this.handReady);
    }
    this.selector.tick(dt,players);
    players[0].active=false;players[1].active=false;
    let pitch=false;
`)
change('players[j].assign(f.ID,this.visitorStyle);this.visitorStyle=AUTO;', 'players[j].assign(f.ID,this.selector.preset);')
change('        if(player.gate.sample(-f.pitch*deg,this.elapsed,dt,bound(this.tiltDeg,12,35),bound(this.returnDeg,4,11),bound(this.tiltHold,.1,.8)))this.request("pitch");',`        player.defaultLook(dt,j);
        if(this.pitchOn&&player.gate.sample(-f.pitch*deg,this.elapsed,dt,bound(this.tiltDeg,12,35),bound(this.returnDeg,4,11),bound(this.tiltHold,.1,.8)))pitch=true;`)
span('      if(this.screenL<0)this.screenL=j;', '    for(let i=0;i<2;i++){\n      if(!players[i].active)',`      player.softenLook(this.selector.effect(player).fade);
    }
`)
span('    this.redrawUI();\n    let open=false;', '  private shield(',`    const eligible=(players[0].active||players[1].active)&&(this.mode===IDLE||this.mode===CHARGING)&&this.clock>=2&&this.rest<=0;
    // Keep observing releases even while the card is on screen. No held
    // gesture may immediately fire another exposure on cooldown expiry.
    const v=this.victory.sample(result,dt,eligible,this.victoryOn,this.palmOn,this.pitchOn&&pitch);
    if(eligible&&this.victoryOn&&v.owner!==-1&&(v.valid||this.mode===CHARGING)){
      if(this.mode!==CHARGING)console.log("[Noel] victory charging");
      this.mode=CHARGING;this.gx=v.x;this.gy=v.y;this.fill=v.progress;
      this.sizeK=bound(.86+v.angle*.0058,.88,1.2);
      if(v.fired)console.log("[Noel] victory held "+v.held.toFixed(3));
    }else if(this.mode===CHARGING){
      this.mode=IDLE;console.log("[Noel] victory cancelled");
    }
    if(v.trigger!=="")this.request(v.trigger);
    this.redrawUI();
  }
`)
span('    const cloth=this.wardrobe[a.style()', '  private prepareLayers():void{',`    const cape=this.wardrobe[4],raw=this.rawWardrobe||cape,portrait=this.personMatte||cape;
    const k=new APJS.MaterialPropertyBlock();
    k.setTexture("u_Raw",raw);k.setTexture("u_Cape",cape);
    k.setTexture("u_Hair",this.hairMatte||portrait);k.setTexture("u_Cloth",this.clothMatte||portrait);
    k.setTexture("u_Portrait",portrait);k.setTexture("u_Hands",this.handMatte||portrait);
    k.setFloat("u_HasHands",this.handReady&&(this.h0.z>0||this.h1.z>0)?1:0);
    k.setFloat("u_Acc",this.selector.effect(a).fade);
    k.setVector("u_Hand0",this.h0);k.setVector("u_Hand1",this.h1);
    k.setVector("u_Fabric",v4(this.clothingReady?1:0,this.rawReady?1:0,bound(this.dyeStrength),this.hairReady?1:0));
    k.setVector("u_Bust",v4(a.neckX+360,640-a.neckY,a.span,a.slope));
    k.setVector("u_Lines",v4(a.faceH,a.shoulderX+360,a.style()===DEER?1:0,this.mattePresent?1:0));
    k.setVector("u_Peer",b.active&&b.style()!==AUTO?v4(b.shoulderX+360,640-b.neckY,b.span,0):v4(0,0,0,0));
    k.setVector("u_Self",a.guard());k.setVector("u_Protect",b.guard());
    c.blitWithMaterial(raw,target,this.tailor,0,false,k);
  }
`)
change('    this.tailorOne(c,a,b,this.cloth0);this.tailorOne(c,b,a,this.cloth1);',`    this.tailorOne(c,a,b,this.cloth0);this.tailorOne(c,b,a,this.cloth1);
    if((this.mode===IDLE||this.mode===CHARGING)&&this.dressedLive&&this.hudGlass&&this.hudGlassTex){
      const k=new APJS.MaterialPropertyBlock(),q=NOEL_UI;
      k.setTexture("_MainTex",this.dressedLive);
      k.setVector("u_Box",v4(q.barX,q.barY,q.barW,q.barH));
      c.blitWithMaterial(this.dressedLive,this.hudGlassTex,this.hudGlass,0,false,k);
    }`)
change('    this.track(dt);','    this.track(dt);this.pulse(dt);')
change('const boost=this.mode===IDLE?0:', 'const boost=(this.mode===IDLE||this.mode===CHARGING)?0:')
const modules=['AstraVictory.ts','AstraSelector.ts'].map(r=>get(P,'AstraInputs/'+r).replace(/^export /gm,'').trim())
s='// Snowlight V8 · Christmas for two. Native APJS; input, wardrobe selector, then scene component.\n\n'+modules.join('\n\n')+'\n\n'+s
assert.equal((s.match(/^export /gm)||[]).length,1)
for(const term of ['this.gown','this.coat','this.buttons','this.openTime','this.showUI','this.screenL','this.waistX','this.palmLatch'])assert(!s.includes(term),term)
const sc=get(d,'Assets/main.scene')
const keys=[...s.matchAll(/@serializeProperty (?:[^;\n]*? )?(\w+)!?:(?:APJS\.\w+|boolean|number)(?=[;=])/g)].map(m=>m[1])
for(const key of keys)assert(sc.includes('            '+key+': '),key)
assert(keys.length>60)
const tailor=get(P,'AstraNoelTailor.omtl')
for(const uni of ['u_Raw','u_Cape','u_Hair','u_Cloth','u_Portrait','u_Hands','u_HasHands','u_Acc','u_Fabric','u_Bust','u_Lines','u_Peer','u_Hand0','u_Hand1','u_Self','u_Protect'])assert(tailor.includes(uni)&&s.includes('"'+uni+'"'),uni)
write(shader,tailor);write(file,s)
console.log('Astra standalone component:',s.length,'chars;',keys.length,'bound slots; script',sha(path.join(d,file)),'shader',sha(path.join(d,shader)))
