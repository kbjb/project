
// Standard glTF accessors, nodes, PNGs and PBR materials remain usable by ordinary GLTFLoader.
// AGAME_model carries Three-specific state and raw texture pixels for the DOM-free game host.
function exportAGameGLB(THREE, root, snapshot) {
  const chunks = [], bufferViews = [], accessors = [], geometries = [], meshes = [], nodes = [];
  let byteLength = 0;
  const view = bytes => {
    const index = bufferViews.length;
    bufferViews.push({buffer: 0, byteOffset: byteLength, byteLength: bytes.byteLength});
    chunks.push({offset: byteLength, bytes}); byteLength += (bytes.byteLength + 3) & ~3;
    return index;
  };
  const accessor = attribute => {
    if (attribute.isInterleavedBufferAttribute) throw new Error('Deinterleave editor geometry before GLB export.');
    const array = attribute.array;
    const componentType = {Int8Array:5120,Uint8Array:5121,Uint8ClampedArray:5121,Int16Array:5122,
      Uint16Array:5123,Uint32Array:5125,Float32Array:5126}[array.constructor.name];
    const type = {1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4'}[attribute.itemSize];
    if (!componentType || !type || !attribute.count) throw new Error('Unsupported GLB vertex attribute.');
    const data = {bufferView:view(new Uint8Array(array.buffer,array.byteOffset,array.byteLength)),
      componentType,count:attribute.count,type,normalized:attribute.normalized || undefined};
    const min = new Array(attribute.itemSize).fill(Infinity), max = new Array(attribute.itemSize).fill(-Infinity);
    for (let i=0;i<array.length;i++) {
      if (!Number.isFinite(array[i])) throw new Error('GLB attributes must be finite.');
      const c=i%attribute.itemSize; min[c]=Math.min(min[c],array[i]); max[c]=Math.max(max[c],array[i]);
    }
    data.min=min; data.max=max;
    accessors.push(data); return accessors.length-1;
  };
  const sources = new Map(), textures = [], images = [], samplers = [], portableImages = [];
  root.traverse(node => {
    for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
      for (const texture of Object.values(material)) {
        if (texture?.isTexture) sources.set(texture.uuid,texture);
      }
    }
  });
  const png = (data,width,height,flipY) => {
    const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
    const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(width,height);
    for (let y=0;y<height;y++) pixels.data.set(
      data.subarray(y*width*4,(y+1)*width*4),(flipY ? height-y-1 : y)*width*4);
    ctx.putImageData(pixels,0,0);
    const encoded=atob(canvas.toDataURL('image/png').split(',')[1]);
    return Uint8Array.from(encoded,c=>c.charCodeAt(0));
  };
  const textureIndices = new Map();
  for (const descriptor of snapshot.textures || []) {
    const texture=sources.get(descriptor.uuid), image=texture?.image;
    if (!image?.data || !(image.data instanceof Uint8Array) || image.data.length!==image.width*image.height*4 ||
      texture.format!==THREE.RGBAFormat || texture.type!==THREE.UnsignedByteType) {
      throw new Error('Editor GLB textures require portable RGBA8 pixels: '+descriptor.uuid);
    }
    if (texture.matrixAutoUpdate) texture.updateMatrix();
    descriptor.agameTexture={matrix:texture.matrix.toArray(),matrixAutoUpdate:texture.matrixAutoUpdate};
    if (!portableImages.some(item=>item.uuid===descriptor.image)) portableImages.push({
      uuid:descriptor.image,bufferView:view(image.data),width:image.width,height:image.height,
    });
    images.push({bufferView:view(png(image.data,image.width,image.height,texture.flipY)),mimeType:'image/png'});
    const wrap={1000:10497,1001:33071,1002:33648};
    const filter={1003:9728,1004:9984,1005:9986,1006:9729,1007:9985,1008:9987};
    samplers.push({wrapS:wrap[texture.wrapS],wrapT:wrap[texture.wrapT],
      minFilter:filter[texture.minFilter],magFilter:filter[texture.magFilter]});
    textureIndices.set(descriptor.uuid,textures.length);
    textures.push({source:images.length-1,sampler:samplers.length-1,name:texture.name || undefined});
  }
  const extensionsUsed = new Set(['AGAME_model']);
  const materialUvs = new Map();
  let currentUvs;
  const textureInfo = texture => {
    if (!texture) return undefined;
    const info={index:textureIndices.get(texture.uuid)};
    if (info.index===undefined) throw new Error('GLB material texture is missing.');
    // Bake the effective matrix into standard UVs. Three's nonuniform S*R and
    // arbitrary authored matrices cannot always be represented by glTF's R*S.
    const matrix=texture.matrix.toArray(), source=texture.channel || 0;
    const key=JSON.stringify([source,matrix]);
    if (!currentUvs.has(key)) {
      if (currentUvs.size>=4) throw new Error('GLB materials support at most four distinct UV transforms.');
      currentUvs.set(key,{slot:currentUvs.size,source,matrix});
    }
    info.texCoord=currentUvs.get(key).slot;
    return info;
  };
  const materialSources = new Map();
  root.traverse(node => {
    for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
      materialSources.set(material.uuid,material);
    }
  });
  const materialIndices = new Map();
  const materials=(snapshot.materials || []).map((descriptor,index) => {
    const material=materialSources.get(descriptor.uuid);
    if (!material.isMeshStandardMaterial && !material.isMeshBasicMaterial) {
      throw new Error('Editor GLB supports PBR and unlit materials: '+material.type);
    }
    // Three Material.toJSON quantizes colours through an sRGB hex integer.
    // Keep authored linear channels for the exact host reconstruction.
    descriptor.agameLinearColors=Object.fromEntries(Object.entries(material)
      .filter(([,value]) => value?.isColor).map(([key,value]) => [key,value.toArray()]));
    if (Object.values(descriptor.agameLinearColors).some(rgb => !rgb.every(Number.isFinite))) {
      throw new Error('Editor GLB material colours must be finite.');
    }
    materialIndices.set(material.uuid,index);
    currentUvs=new Map(); materialUvs.set(material.uuid,currentUvs);
    const color=material.color, emissive=material.emissive;
    const result={name:material.name || undefined,pbrMetallicRoughness:{
      baseColorFactor:[color.r,color.g,color.b,material.opacity],baseColorTexture:textureInfo(material.map),
      metallicFactor:material.metalness ?? 0,roughnessFactor:material.roughness ?? 1,
    },doubleSided:material.side===THREE.DoubleSide,extras:material.userData};
    if (material.transparent) result.alphaMode='BLEND';
    else if (material.alphaTest>0) {result.alphaMode='MASK';result.alphaCutoff=material.alphaTest;}
    result.normalTexture=textureInfo(material.normalMap);
    if (result.normalTexture) result.normalTexture.scale=material.normalScale.x;
    result.occlusionTexture=textureInfo(material.aoMap);
    if (result.occlusionTexture) result.occlusionTexture.strength=material.aoMapIntensity;
    // glTF packs roughness in G and metalness in B, irrespective of the authored texture sharing.
    if (material.roughnessMap || material.metalnessMap) {
      const rough=material.roughnessMap, metal=material.metalnessMap, base=rough || metal;
      const {width,height}=base.image;
      if (rough && metal && (rough.image.width!==metal.image.width || rough.image.height!==metal.image.height)) {
        throw new Error('GLB roughness and metalness maps must share dimensions.');
      }
      const data=new Uint8Array(width*height*4);
      for (let p=0;p<data.length;p+=4) {
        data[p]=255;data[p+1]=rough ? rough.image.data[p+1] : 255;
        data[p+2]=metal ? metal.image.data[p+2] : 255;data[p+3]=255;
      }
      images.push({bufferView:view(png(data,width,height,base.flipY)),mimeType:'image/png'});
      const sourceIndex=textureIndices.get(base.uuid);
      textures.push({source:images.length-1,sampler:textures[sourceIndex].sampler});
      result.pbrMetallicRoughness.metallicRoughnessTexture={...textureInfo(base),index:textures.length-1};
    }
    const extend=(name,value) => {
      extensionsUsed.add(name); (result.extensions ||= {})[name]=value;
    };
    if (material.isMeshBasicMaterial) extend('KHR_materials_unlit',{});
    if (emissive) {
      const strength=material.emissiveIntensity ?? 1;
      result.emissiveFactor=emissive.toArray(); result.emissiveTexture=textureInfo(material.emissiveMap);
      if (strength!==1) extend('KHR_materials_emissive_strength',{emissiveStrength:strength});
    }
    if (material.isMeshPhysicalMaterial) {
      extend('KHR_materials_ior',{ior:material.ior});
      extend('KHR_materials_specular',{specularFactor:material.specularIntensity,
        specularColorFactor:material.specularColor.toArray(),specularTexture:textureInfo(material.specularIntensityMap),
        specularColorTexture:textureInfo(material.specularColorMap)});
      if (material.clearcoat>0) extend('KHR_materials_clearcoat',{clearcoatFactor:material.clearcoat,
        clearcoatRoughnessFactor:material.clearcoatRoughness,clearcoatTexture:textureInfo(material.clearcoatMap),
        clearcoatRoughnessTexture:textureInfo(material.clearcoatRoughnessMap),clearcoatNormalTexture:textureInfo(material.clearcoatNormalMap)});
      if (material.sheen>0) extend('KHR_materials_sheen',{sheenColorFactor:material.sheenColor.toArray().map(v=>v*material.sheen),
        sheenRoughnessFactor:material.sheenRoughness,sheenColorTexture:textureInfo(material.sheenColorMap),
        sheenRoughnessTexture:textureInfo(material.sheenRoughnessMap)});
      if (material.transmission>0) {
        extend('KHR_materials_transmission',{transmissionFactor:material.transmission,
          transmissionTexture:textureInfo(material.transmissionMap)});
        extend('KHR_materials_volume',{thicknessFactor:material.thickness,thicknessTexture:textureInfo(material.thicknessMap),
          attenuationColor:material.attenuationColor.toArray(),
          attenuationDistance:Number.isFinite(material.attenuationDistance) ? material.attenuationDistance : undefined});
      }
      if (material.anisotropy>0) extend('KHR_materials_anisotropy',{anisotropyStrength:material.anisotropy,
        anisotropyRotation:material.anisotropyRotation,anisotropyTexture:textureInfo(material.anisotropyMap)});
    }
    return result;
  });
  const geometryIndices = new Map(), meshIndices = new Map();
  const processGeometry = geometry => {
    if (geometryIndices.has(geometry)) return geometryIndices.get(geometry);
    if (Object.values(geometry.morphAttributes).some(a=>a.length)) throw new Error('Use register_assets for morph-animated GLB.');
    const attributes={},standard={};
    for (const [name,attribute] of Object.entries(geometry.attributes)) {
      attributes[name]=accessor(attribute);
      const semantic={position:'POSITION',normal:'NORMAL',uv:'TEXCOORD_0',uv1:'TEXCOORD_1',tangent:'TANGENT',color:'COLOR_0'}[name] ||
        '_'+name.replace(/[^a-zA-Z0-9]/g,'_').toUpperCase();
      const colors=name==='color' ? Array.from(attribute.array,(_,i)=>
        attribute.getComponent(Math.floor(i/attribute.itemSize),i%attribute.itemSize)) : undefined;
      if (colors?.some(v=>v<0 || v>1)) {
        const clamped=new THREE.BufferAttribute(Float32Array.from(colors,v=>Math.max(0,Math.min(1,v))),attribute.itemSize);
        standard[semantic]=accessor(clamped); standard._AGAME_COLOR=attributes[name];
      } else standard[semantic]=attributes[name];
    }
    const index=geometry.index ? accessor(geometry.index) : undefined;
    const item={uuid:geometry.uuid,name:geometry.name,attributes,index,groups:geometry.groups,
      drawRange:{start:geometry.drawRange.start,count:Number.isFinite(geometry.drawRange.count) ? geometry.drawRange.count : null},
      userData:geometry.userData};
    const result={runtime:item,standard,index,uvs:new Map()}; geometries.push(item);
    geometryIndices.set(geometry,result); return result;
  };
  const processNode = node => {
    if (!['Mesh','Group','Object3D'].includes(node.type) || node.isSkinnedMesh || node.animations.length) {
      throw new Error('Use register_assets for imported or clip-animated GLB; editor models support Mesh/Group/Object3D.');
    }
    const index=nodes.length, data={name:node.name || undefined,extras:node.userData};
    if (node.matrixAutoUpdate) {
      data.translation=node.position.toArray(); data.rotation=node.quaternion.toArray(); data.scale=node.scale.toArray();
    } else data.matrix=node.matrix.toArray();
    nodes.push(data);
    if (node.isMesh) {
      const geometry=processGeometry(node.geometry);
      const mats=Array.isArray(node.material) ? node.material : [node.material];
      const cacheKey=node.geometry.uuid+':'+mats.map(m=>m.uuid).join(',');
      if (!meshIndices.has(cacheKey)) {
        const length=node.geometry.index?.count ?? node.geometry.attributes.position.count;
        const groups=Array.isArray(node.material) ? node.geometry.groups : [{start:0,count:length,materialIndex:0}];
        const primitives=[];
        for (const group of groups) {
          const start=Math.max(group.start,node.geometry.drawRange.start);
          const end=Math.min(group.start+group.count,node.geometry.drawRange.start+node.geometry.drawRange.count,length);
          if (end<=start) continue;
          let indices=geometry.index;
          if (start!==0 || end!==length) {
            const array=node.geometry.index ? node.geometry.index.array.slice(start,end) : Uint32Array.from({length:end-start},(_,i)=>i+start);
            indices=accessor(new THREE.BufferAttribute(array,1));
          }
          const material=mats[group.materialIndex], attributes={...geometry.standard};
          for (const [key,transform] of materialUvs.get(material?.uuid) || []) {
            if (!geometry.uvs.has(key)) {
              const source=node.geometry.attributes[transform.source ? 'uv'+transform.source : 'uv'];
              if (!source || source.itemSize!==2) throw new Error('GLB material is missing its source UV channel.');
              const values=new Float32Array(source.count*2), m=transform.matrix;
              if (m[2]!==0 || m[5]!==0 || m[8]!==1) throw new Error('GLB requires affine UV matrices.');
              for (let i=0;i<source.count;i++) {
                const u=source.getX(i),v=source.getY(i);
                values[i*2]=m[0]*u+m[3]*v+m[6]; values[i*2+1]=m[1]*u+m[4]*v+m[7];
              }
              geometry.uvs.set(key,accessor(new THREE.BufferAttribute(values,2)));
            }
            attributes['TEXCOORD_'+transform.slot]=geometry.uvs.get(key);
          }
          primitives.push({attributes,indices,material:materialIndices.get(material?.uuid),mode:4});
        }
        if (!primitives.length) throw new Error('GLB mesh has no visible primitives.');
        meshIndices.set(cacheKey,meshes.length); meshes.push({name:node.name || undefined,primitives});
      }
      data.mesh=meshIndices.get(cacheKey);
      if (node.isInstancedMesh) {
        const translations=new Float32Array(node.count*3), rotations=new Float32Array(node.count*4);
        const scales=new Float32Array(node.count*3), matrix=new THREE.Matrix4(), composed=new THREE.Matrix4();
        const position=new THREE.Vector3(), quaternion=new THREE.Quaternion(), scale=new THREE.Vector3();
        for (let i=0;i<node.count;i++) {
          node.getMatrixAt(i,matrix); matrix.decompose(position,quaternion,scale);
          composed.compose(position,quaternion,scale);
          if (matrix.elements.some((v,c) => !Number.isFinite(v) ||
            Math.abs(v-composed.elements[c])>1e-6*Math.max(1,Math.abs(v)))) {
            throw new Error('Editor GLB instance matrices must contain finite translation, rotation and scale.');
          }
          position.toArray(translations,i*3);quaternion.toArray(rotations,i*4);scale.toArray(scales,i*3);
        }
        const attributes={
          TRANSLATION:accessor(new THREE.BufferAttribute(translations,3)),
          ROTATION:accessor(new THREE.BufferAttribute(rotations,4)),
          SCALE:accessor(new THREE.BufferAttribute(scales,3)),
        };
        if (node.instanceColor) {
          const colors=new Float32Array(node.count*3);
          for (let i=0;i<node.count;i++) colors.set([
            node.instanceColor.getX(i),node.instanceColor.getY(i),node.instanceColor.getZ(i),
          ],i*3);
          attributes._COLOR_0=accessor(new THREE.BufferAttribute(colors,3));
        }
        extensionsUsed.add('EXT_mesh_gpu_instancing');
        data.extensions={EXT_mesh_gpu_instancing:{attributes}};
      }
    }
    if (node.children.length) data.children=node.children.map(processNode);
    return index;
  };
  const rootIndex=processNode(root);
  const json={asset:{version:'2.0',generator:'AGame editor shape-kit'},scene:0,scenes:[{nodes:[rootIndex]}],
    nodes,meshes,materials,accessors,bufferViews,buffers:[{byteLength}],extensionsUsed:[...extensionsUsed],
    extensions:{AGAME_model:{version:1,object:snapshot.object,geometries,
      materials:snapshot.materials || [],textures:snapshot.textures || [],images:portableImages}}};
  if (textures.length) Object.assign(json,{textures,images,samplers});
  if (extensionsUsed.has('EXT_mesh_gpu_instancing')) json.extensionsRequired=['EXT_mesh_gpu_instancing'];
  const text=new TextEncoder().encode(JSON.stringify(json)), jsonLength=(text.length+3)&~3;
  const output=new ArrayBuffer(12+8+jsonLength+8+byteLength), header=new DataView(output), bytes=new Uint8Array(output);
  header.setUint32(0,0x46546c67,true);header.setUint32(4,2,true);header.setUint32(8,output.byteLength,true);
  header.setUint32(12,jsonLength,true);header.setUint32(16,0x4e4f534a,true);
  bytes.fill(32,20,20+jsonLength);bytes.set(text,20);
  header.setUint32(20+jsonLength,byteLength,true);header.setUint32(24+jsonLength,0x004e4942,true);
  for (const chunk of chunks) bytes.set(chunk.bytes,28+jsonLength+chunk.offset);
  return output;
}

window.runAGameModelBuild = async function (modules, config, environment) {
  const THREE = environment.THREE;

  const cache = {};
  function load(id) {
    if (cache[id]) return cache[id].exports;
    if (!modules[id]) throw new Error('Editor dependency missing: ' + id);
    const module = {exports: {}};
    cache[id] = module;
    function requireLocal(name) {
      if (!name.startsWith('.')) throw new Error('Editor imports must be relative: ' + name);
      const parts = (id.slice(0, id.lastIndexOf('/') + 1) + name).split('/');
      const out = [];
      for (const part of parts) {
        if (part === '..') out.pop();
        else if (part && part !== '.') out.push(part);
      }
      const path = out.join('/');
      return load(path.endsWith('.js') ? path : path + '.js');
    }
    new Function('exports', 'require', 'module', modules[id])(module.exports, requireLocal, module);
    return module.exports;
  }
  const kit = load('editor/shape-kit.js').createShapeKit(THREE);
  const runtimeKit = load('runtime/model-runtime.js').createModelRuntime(THREE);
  const builder = load('editor/model-build.js');
  const loaderModule = {exports: {}};
  const loaderSource = await (await fetch(environment.asset('addons/loaders/GLTFLoader.js'))).text();
  new Function('module', 'exports', 'require', loaderSource)(loaderModule, loaderModule.exports, () => THREE);
  const standardLoader = new loaderModule.exports.GLTFLoader();
  const textures = {};
  for (const [key, path] of Object.entries(builder.buildPlan?.textures || {})) {
    if (typeof path !== 'string' || !/^assets\/[^\\]*$/.test(path) || path.split('/').includes('..')) {
      throw new Error('Use delivered assets/ texture paths: ' + path);
    }
    textures[key] = await new THREE.TextureLoader().loadAsync(environment.asset(path));
    textures[key].colorSpace = THREE.SRGBColorSpace;
  }
  const definitions = await builder.buildModels({THREE, kit, config, textures});
  if (!definitions || typeof definitions !== 'object' || Array.isArray(definitions)) {
    throw new Error('buildModels must return a model dictionary.');
  }
  const canvas = environment.canvas;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: true});
  renderer.setPixelRatio(1);
  const presentation = load('runtime/visual-runtime.js').createPresentation;
  const results = [];
  const pixels = () => {
    const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height;
    const ctx = copy.getContext('2d'); ctx.drawImage(canvas, 0, 0);
    return ctx.getImageData(0, 0, copy.width, copy.height).data;
  };
  const png = () => canvas.toDataURL('image/png').split(',')[1];
  for (const [key, definition] of Object.entries(definitions)) {
    if (!/^[a-zA-Z0-9_-]+$/.test(key) || !definition.root?.isObject3D) throw new Error('Invalid model: ' + key);
    const root = definition.root;
    root.updateMatrixWorld(true);
    const start = performance.now();
    const bake = definition.bake === false ? null : definition.bake?.mode === 'offline'
      ? kit.bakeOfflineLight(root, definition.bake.options)
      : kit.bakeVertexLight(root, definition.bake?.options);
    const optimization = definition.optimize === false ? null : kit.optimizeStatic(root);
    // Normalize DOM-backed textures before either preview. Browser image uploads and typed-array
    // uploads can take different color conversion paths; the game uses the portable RGBA path.
    const portableTextures = new Map();
    root.traverse(node => {
      for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
        for (const [property, texture] of Object.entries(material)) {
          const image = texture?.isTexture && texture.source?.data;
          if (!image || image.data || !(image.width > 0) || !(image.height > 0)) continue;
          let portable = portableTextures.get(texture);
          if (!portable) {
            const copy = document.createElement('canvas'); copy.width = image.width; copy.height = image.height;
            const ctx = copy.getContext('2d'); ctx.drawImage(image, 0, 0);
            const data = new Uint8Array(ctx.getImageData(0, 0, copy.width, copy.height).data);
            portable = new THREE.DataTexture(data, copy.width, copy.height);
            portable.copy(texture);
            portable.source = new THREE.TextureSource({data, width: copy.width, height: copy.height});
            portable.format = THREE.RGBAFormat; portable.type = THREE.UnsignedByteType; portable.needsUpdate = true;
            portableTextures.set(texture, portable);
          }
          material[property] = portable;
        }
      }
    });
    for (const texture of portableTextures.keys()) texture.dispose();
    // Stable material creation order preserves opaque sorting where authored parts touch.
    const materialOrder = new Map();
    root.traverse(node => {
      // ObjectLoader decomposes serialized matrices; its recomposed TRS can shift depth tests
      // at shared edges. Carry authored transforms without a matrix decomposition round trip.
      if (node.matrixAutoUpdate) node.userData.agameTransform = {
        position: node.position.toArray(), quaternion: node.quaternion.toArray(), scale: node.scale.toArray(),
      };
      for (const material of Array.isArray(node.material) ? node.material : node.material ? [node.material] : []) {
        materialOrder.set(material.uuid, material.id);
        // The shipped MaterialLoader reconstructs IOR through reflectivity, which loses precision
        // and clamps high IOR values. Preserve the authored value for the runtime loader.
        if (material.isMeshPhysicalMaterial) material.userData.agamePhysicalIor = material.ior;
      }
    });
    const json = root.toJSON();
    json.materials?.sort((a,b) => materialOrder.get(a.uuid) - materialOrder.get(b.uuid));
    const binary = exportAGameGLB(THREE, root, json);
    // Verify the exact binary and loader that ship to the game, including the DOM-free texture path.
    const parsed = load('runtime/prebuilt-models.js').parsePrebuiltGLB(THREE, binary);
    // Reject malformed standard glTF, even if the AGame extension can reconstruct the model.
    const standard = await standardLoader.parseAsync(binary, '');
    const portableStats = kit.stats(standard.scene);
    runtimeKit.disposeTree(standard.scene);
    root.updateMatrixWorld(true); parsed.updateMatrixWorld(true);
    const serializationDifferences = [];
    const originals = [], copies = [];
    root.traverse(node => {if (node.isMesh) originals.push(node);});
    parsed.traverse(node => {if (node.isMesh) copies.push(node);});
    for (let i = 0; i < originals.length; i++) {
      const a = originals[i], b = copies[i];
      const snapshot = material => Object.fromEntries(Object.entries(material).filter(([key, value]) =>
        !['uuid', 'id', 'version', '_listeners'].includes(key) &&
        (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string' || value?.isColor))
        .map(([key, value]) => [key, value?.isColor ? [value.r, value.g, value.b] : value]));
      if (!b) {serializationDifferences.push({mesh: i, missing: true}); continue;}
      const matsA = Array.isArray(a.material) ? a.material : [a.material], matsB = Array.isArray(b.material) ? b.material : [b.material];
      for (let j = 0; j < matsA.length; j++) {
        const ma = snapshot(matsA[j]), mb = snapshot(matsB[j]);
        for (const key of Object.keys(ma)) {
          if (JSON.stringify(ma[key]) !== JSON.stringify(mb[key])) serializationDifferences.push({mesh: i, property:key, a:ma[key], b:mb[key]});
        }
        for (const [property, texture] of Object.entries(matsA[j])) {
          if (!texture?.isTexture) continue;
          const other = matsB[j][property];
          const ta = snapshot(texture), tb = snapshot(other || {});
          for (const field of Object.keys(ta)) {
            if (JSON.stringify(ta[field]) !== JSON.stringify(tb[field])) serializationDifferences.push({mesh:i,property:property+'.'+field,a:ta[field],b:tb[field]});
          }
          for (const field of ['offset','repeat','center','matrix']) {
            const value = texture[field]?.toArray(), next = other?.[field]?.toArray();
            if (JSON.stringify(value) !== JSON.stringify(next)) serializationDifferences.push({mesh:i,property:property+'.'+field,a:value,b:next});
          }
          const pixels = texture.image?.data, nextPixels = other?.image?.data;
          if (pixels && (!nextPixels || pixels.length !== nextPixels.length || pixels.some((v,k)=>v!==nextPixels[k]))) {
            serializationDifferences.push({mesh:i,property:property+'.pixels',changed:true});
          }
        }
      }
      for (const [attribute, values] of Object.entries(a.geometry.attributes)) {
        const other = b.geometry.attributes[attribute];
        if (!other || values.array.length !== other.array.length) serializationDifferences.push({mesh:i,attribute,missing:true});
        else if (values.array.some((v,k)=>v!==other.array[k])) serializationDifferences.push({mesh:i,attribute,changed:true});
      }
      for (const field of ['position','quaternion','scale','matrix','matrixWorld']) {
        const value = a[field].toArray(), next = b[field].toArray();
        if (JSON.stringify(value) !== JSON.stringify(next)) serializationDifferences.push({mesh:i,transform:field,a:value,b:next});
      }
      const indices = a.geometry.index?.array, otherIndices = b.geometry.index?.array;
      if (JSON.stringify(indices && Array.from(indices)) !== JSON.stringify(otherIndices && Array.from(otherIndices))) {
        serializationDifferences.push({mesh:i,indexChanged:true});
      }
    }
    const bounds = new THREE.Box3().setFromObject(root);
    const center = bounds.getCenter(new THREE.Vector3());
    const radius = Math.max(bounds.getSize(new THREE.Vector3()).length() / 2, 0.01);
    const spec = definition.preview === undefined ? {
      position: [center.x + radius * 2, center.y + radius * 1.5, center.z + radius * 3],
      target: center.toArray(), orthoHeight: radius * 2.4
    } : definition.preview;
    if (!spec || !spec.position || !spec.target || !(spec.orthoHeight > 0)) {
      throw new Error('Every model needs a fixed preview camera: ' + key);
    }
    const crop = definition.reference?.crop;
    const width = spec.width || crop?.[2] || 512, height = spec.height || crop?.[3] || 512;
    if (![width, height].every(v => Number.isInteger(v) && v >= 16 && v <= 2048)) throw new Error('Invalid preview dimensions.');
    renderer.setSize(width, height);
    const scene = new THREE.Scene();
    const visuals = presentation(THREE, renderer, scene, {...config.presentation, cameraBackground: false, background: spec.background ?? 0xffffff, fog: undefined});
    const camera = new THREE.OrthographicCamera(-spec.orthoHeight * width / height / 2,
      spec.orthoHeight * width / height / 2, spec.orthoHeight / 2, -spec.orthoHeight / 2, .01, 1000);
    camera.position.set(...spec.position); camera.lookAt(...spec.target);
    if (definition.preview === undefined) {
      const distance = camera.position.distanceTo(center);
      camera.near = Math.max(radius * 0.001, distance - radius * 1.1);
      camera.far = distance + radius * 1.1;
      camera.updateProjectionMatrix();
    }
    if (spec.floor) {
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1}));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    }
    scene.add(root); renderer.render(scene, camera);
    const before = pixels(), beforePng = png();
    scene.remove(root); scene.add(parsed); renderer.render(scene, camera);
    const after = pixels(), previewPng = png();
    let sum = 0, changed = 0, maximum = 0;
    const diffCanvas = document.createElement('canvas'); diffCanvas.width = width; diffCanvas.height = height;
    const ctx = diffCanvas.getContext('2d'), diff = ctx.createImageData(width, height);
    for (let p = 0; p < after.length; p += 4) {
      let max = 0;
      for (let c = 0; c < 3; c++) {
        const delta = Math.abs(before[p + c] - after[p + c]); sum += delta; max = Math.max(max, delta);
        diff.data[p + c] = Math.min(255, delta * 8);
      }
      diff.data[p + 3] = 255; maximum = Math.max(maximum, max); if (max > 1) changed++;
    }
    ctx.putImageData(diff, 0, 0);
    if (maximum > 1) {
      const compare = (a,b) => {
        let maximum = 0; const changed = [];
        for (let p=0;p<a.length;p+=4) {
          const delta = Math.max(...[0,1,2].map(c=>Math.abs(a[p+c]-b[p+c])));
          maximum = Math.max(maximum,delta);
          if (delta>1 && changed.length<10) changed.push({x:(p/4)%width,y:Math.floor(p/4/width),
            a:Array.from(a.slice(p,p+4)),b:Array.from(b.slice(p,p+4))});
        }
        return {maximum,changed};
      };
      scene.remove(parsed); scene.add(root); renderer.render(scene,camera); const repeatSource = pixels();
      scene.remove(root); scene.add(parsed); renderer.render(scene,camera); const repeatParsed = pixels();
      serializationDifferences.push({renderDiagnostics:{
        sourceVsRepeat:compare(before,repeatSource),parsedVsRepeat:compare(after,repeatParsed),
        repeatRoundTrip:compare(repeatSource,repeatParsed),initialRoundTrip:compare(before,after)}});
    }
    let binaryString = '';
    const bytes = new Uint8Array(binary);
    for (let offset=0;offset<bytes.length;offset+=32768) binaryString+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
    results.push({key, glb: btoa(binaryString), portableStats, bake, optimization, milliseconds: performance.now() - start,
      stats: kit.stats(parsed), previewPng, beforePng, roundTripDiffPng: diffCanvas.toDataURL('image/png').split(',')[1],
      roundTrip: {meanError: sum / (width * height * 3), changedPixelRatio: changed / (width * height), maximum},
      reference: definition.reference, width, height, serializationDifferences});
    visuals.dispose();
    kit.disposeTree(root); runtimeKit.disposeTree(parsed);
  }
  renderer.dispose();
  return results;
};
