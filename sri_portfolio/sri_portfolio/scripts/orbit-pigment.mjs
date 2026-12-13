import sharp from "sharp";

// At orbital distance the camera cannot resolve the weave. Bake filtered albedo
// into the existing vertex stream in linear light, without any runtime textures.
const linear = Array.from({length:256},(_,i)=>{
  const s=i/255;
  return s<=.04045 ? s/12.92 : ((s+.055)/1.055)**2.4;
});
export async function orbitPigment(primitive, cache) {
  const material=primitive.getMaterial(), texture=material?.getBaseColorTexture();
  if (!texture) return null;
  const info=material.getBaseColorTextureInfo(), transform=info.getExtension("KHR_texture_transform");
  const uv=primitive.getAttribute("TEXCOORD_"+(transform?.getTexCoord() ?? info.getTexCoord()));
  if (!uv) return null;
  if (!cache.has(texture)) {
    cache.set(texture, await sharp(texture.getImage()).resize({width:96,height:96,fit:"fill"})
      .removeAlpha().toColourspace("srgb").raw().toBuffer({resolveWithObject:true}));
  }
  const {data,info:{width,height,channels}}=cache.get(texture);
  const [su,sv]=transform?.getScale() ?? [1,1], [ou,ov]=transform?.getOffset() ?? [0,0];
  const rot=transform?.getRotation() ?? 0, c=Math.cos(rot), s=Math.sin(rot);
  const temp=[];
  function wrap(x,mode) {
    if(mode===33071) return Math.min(1,Math.max(0,x));
    if(mode===33648) return 1-Math.abs(((x%2+2)%2)-1);
    return x-Math.floor(x);
  }
  return (index,out)=>{
    const [u,v]=uv.getElement(index,temp);
    const x=Math.min(width-1,Math.floor(wrap(ou+c*u*su-s*v*sv,info.getWrapS())*width));
    const y=Math.min(height-1,Math.floor(wrap(ov+s*u*su+c*v*sv,info.getWrapT())*height));
    for(let k=0;k<3;k++)out[k]=linear[data[(y*width+x)*channels+k]];
  };
}
