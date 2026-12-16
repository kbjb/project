// Standalone integration sketch: caller must commit in its known local render
// phase and put the returned overlay (RT2) behind the photograph, above live.
function queueNoelBackdrop(
  scene: APJS.Scene,
  source: APJS.Texture,
  blurX: APJS.RenderTexture,
  blurXY: APJS.RenderTexture,
  material: APJS.Material,
  zoomIn: number=1.9,
  shade: number=.39,
  haze: number=.02
): void {
  // The passes use distinct target textures and immutable blocks.
  // Do not pass a snapshot as source, or the background will also freeze.
  const bx = new APJS.MaterialPropertyBlock();
  bx.setTexture("_MainTex",source);
  bx.setVec2("u_Direction",new APJS.Vector2f(zoomIn/blurX.getWidth(),0));
  bx.setFloat("u_Shade",0);
  bx.setFloat("u_Haze",0);
  const by = new APJS.MaterialPropertyBlock();
  by.setTexture("_MainTex",blurX);
  by.setVec2("u_Direction",new APJS.Vector2f(0,zoomIn/blurXY.getHeight()));
  by.setFloat("u_Shade",shade);
  by.setFloat("u_Haze",haze);
  const c=new APJS.CommandBuffer();
  c.blitWithMaterial(source,blurX,material,0,false,bx);
  c.blitWithMaterial(blurX,blurXY,material,0,false,by);
  scene.commitCommandBuffer(c);
}