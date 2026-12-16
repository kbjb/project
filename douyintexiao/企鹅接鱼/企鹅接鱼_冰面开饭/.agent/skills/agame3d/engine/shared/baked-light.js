"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBakedLightRestorer = void 0;
const createBakedLightRestorer = (THREE) => {
    const restored = new WeakSet();
    return (root) => {
        const variants = new Map();
        root.traverse(node => {
            var _a, _b;
            const mesh = node;
            if (!mesh.isMesh || !((_a = mesh.geometry) === null || _a === void 0 ? void 0 : _a.getAttribute('bakedLight')) || Array.isArray(mesh.material)) {
                return;
            }
            const source = mesh.material;
            // Double-sided receivers keep real-time diffuse light, which flips their
            // normal per face. The baker exports diffuse light only for static single faces.
            if (restored.has(source) || !source.isMeshStandardMaterial || !source.clone || source.side === THREE.DoubleSide) {
                return;
            }
            let material = variants.get(source);
            if (!material) {
                material = source.clone();
                const previous = source.onBeforeCompile, previousKey = (_b = source.customProgramCacheKey) === null || _b === void 0 ? void 0 : _b.call(source);
                material.onBeforeCompile = (shader, renderer) => {
                    previous === null || previous === void 0 ? void 0 : previous(shader, renderer);
                    if (!shader.fragmentShader.includes('#include <lights_fragment_end>') ||
                        !shader.vertexShader.includes('#include <begin_vertex>')) {
                        throw new Error('Baked lighting requires the standard Three PBR shader chunks.');
                    }
                    shader.vertexShader = 'attribute vec4 bakedLight;\nvarying vec4 vKitLight;\n' + shader.vertexShader;
                    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvKitLight = bakedLight;');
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
                material.customProgramCacheKey = () => `kit-offline-v2:${previousKey !== null && previousKey !== void 0 ? previousKey : ''}`;
                material.userData = { ...source.userData, kitOfflineLight: 2 };
                material.needsUpdate = true;
                restored.add(material);
                variants.set(source, material);
            }
            mesh.material = material;
        });
    };
};
exports.createBakedLightRestorer = createBakedLightRestorer;
