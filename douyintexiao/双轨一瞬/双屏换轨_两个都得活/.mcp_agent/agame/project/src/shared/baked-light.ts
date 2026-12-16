/** The same diffuse-light shader is used by the editor preview and the GLB runtime. */
type Shader = {vertexShader: string; fragmentShader: string};
type Material = AGameThree.MeshStandardMaterial & {
  isMeshStandardMaterial?: boolean;
  onBeforeCompile?: (shader: Shader, renderer: unknown) => void;
  customProgramCacheKey?: () => string;
};

export const createBakedLightRestorer = (THREE: typeof AGameThree) => {
  const restored = new WeakSet<Material>();
  return (root: AGameThree.Object3D): void => {
    const variants = new Map<Material, Material>();
    root.traverse(node => {
      const mesh = node as AGameThree.Mesh;
      if (!mesh.isMesh || !mesh.geometry?.getAttribute('bakedLight') || Array.isArray(mesh.material)) {return;}
      const source = mesh.material as Material;
      // Double-sided receivers keep real-time diffuse light, which flips their
      // normal per face. The baker exports diffuse light only for static single faces.
      if (restored.has(source) || !source.isMeshStandardMaterial || !source.clone || source.side === THREE.DoubleSide) {return;}
      let material = variants.get(source);
      if (!material) {
        material = source.clone() as Material;
        const previous = source.onBeforeCompile, previousKey = source.customProgramCacheKey?.();
        material.onBeforeCompile = (shader, renderer) => {
          previous?.(shader, renderer);
          if (!shader.fragmentShader.includes('#include <lights_fragment_end>') ||
            !shader.vertexShader.includes('#include <begin_vertex>')) {
            throw new Error('Baked lighting requires the standard Three PBR shader chunks.');
          }
          shader.vertexShader = 'attribute vec4 bakedLight;\nvarying vec4 vKitLight;\n' + shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nvKitLight = bakedLight;');
          shader.fragmentShader = 'varying vec4 vKitLight;\n' + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `
#include <lights_fragment_end>
reflectedLight.directDiffuse = vec3(0.0);
reflectedLight.indirectDiffuse = vec3(0.0);
RE_IndirectDiffuse(vKitLight.rgb * PI, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
reflectedLight.indirectSpecular *= mix(1.0, sqrt(clamp(vKitLight.a, 0.0, 1.0)), material.roughness);
`);
        };
        // Direct and clearcoat specular retain Three's per-light real-time shadows.
        material.customProgramCacheKey = () => `kit-offline-v2:${previousKey ?? ''}`;
        material.userData = {...source.userData, kitOfflineLight: 2};
        material.needsUpdate = true;
        restored.add(material); variants.set(source, material);
      }
      mesh.material = material;
    });
  };
};
