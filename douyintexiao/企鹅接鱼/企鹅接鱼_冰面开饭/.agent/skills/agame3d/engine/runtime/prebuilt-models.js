"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadPrebuiltModel = exports.parsePrebuiltGLB = exports.restorePrebuiltModel = void 0;
const model_runtime_1 = require("./model-runtime.js");
/** Restore authored transforms, physical IOR and the shape-kit baked shader. */
const restorePrebuiltModel = (THREE, root) => {
    root.traverse(node => {
        const transform = node.userData.agameTransform;
        if (transform) {
            if (node.userData.shapeKitDynamic === true && Math.abs(transform.quaternion[0]) < 1e-4 && Math.abs(transform.quaternion[2]) < 1e-4) {
                node.rotation.order = 'YXZ';
            }
            node.position.set(...transform.position);
            node.quaternion.set(...transform.quaternion);
            node.scale.set(...transform.scale);
            node.updateMatrix();
        }
        const mesh = node;
        for (const material of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) {
            const ior = material.userData.agamePhysicalIor;
            if (typeof ior === 'number' && Number.isFinite(ior)) {
                material.ior = ior;
            }
        }
    });
    (0, model_runtime_1.createModelRuntime)(THREE).attachBakedLight(root);
    return root;
};
exports.restorePrebuiltModel = restorePrebuiltModel;
/** Read only editor-produced GLB. External models continue through the regular GLTFLoader. */
const parsePrebuiltGLB = (THREE, input) => {
    var _a, _b, _c, _d, _e;
    // Native file APIs may return a view or an ArrayBuffer from another JS realm.
    const bytes = ArrayBuffer.isView(input)
        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
        : new Uint8Array(input);
    const invalid = () => { throw new Error('Invalid AGame editor GLB. Rebuild with setupAGame publish.'); };
    if (bytes.byteLength < 28) {
        invalid();
    }
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
        header.getUint32(8, true) !== bytes.byteLength || header.getUint32(16, true) !== 0x4e4f534a) {
        invalid();
    }
    const jsonLength = header.getUint32(12, true), binHeader = 20 + jsonLength;
    if (jsonLength % 4 || binHeader + 8 > bytes.byteLength ||
        header.getUint32(binHeader + 4, true) !== 0x004e4942) {
        invalid();
    }
    const binStart = binHeader + 8, binLength = header.getUint32(binHeader, true);
    if (binLength % 4 || binStart + binLength !== bytes.byteLength) {
        invalid();
    }
    // No dependency on TextDecoder, atob, Blob or a DOM image decoder in the native host.
    let encoded = '';
    for (let i = 20; i < binHeader; i += 1) {
        encoded += `%${bytes[i].toString(16).padStart(2, '0')}`;
    }
    const json = JSON.parse(decodeURIComponent(encoded));
    const model = (_a = json.extensions) === null || _a === void 0 ? void 0 : _a.AGAME_model;
    if (((_b = json.asset) === null || _b === void 0 ? void 0 : _b.version) !== '2.0' || !model || model.version !== 1 || ((_c = json.buffers) === null || _c === void 0 ? void 0 : _c.length) !== 1 ||
        json.buffers[0].uri || json.buffers[0].byteLength > binLength) {
        invalid();
    }
    const buffer = (index) => {
        const item = json.bufferViews[index];
        if (!item || item.buffer !== 0 || !Number.isInteger(item.byteOffset) || !Number.isInteger(item.byteLength) ||
            item.byteOffset < 0 || item.byteLength < 0 || item.byteOffset + item.byteLength > json.buffers[0].byteLength) {
            invalid();
        }
        return bytes.slice(binStart + item.byteOffset, binStart + item.byteOffset + item.byteLength).buffer;
    };
    const attribute = (index) => {
        const item = json.accessors[index];
        if (!item) {
            return invalid();
        }
        const constructors = {
            5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array,
        };
        const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
        const Constructor = constructors[item.componentType], size = sizes[item.type];
        if (!Constructor || !size || !Number.isInteger(item.count) || item.count <= 0) {
            return invalid();
        }
        const data = buffer(item.bufferView);
        if (data.byteLength !== item.count * size * Constructor.BYTES_PER_ELEMENT) {
            return invalid();
        }
        return new THREE.BufferAttribute(new Constructor(data), size, item.normalized === true);
    };
    const geometries = {};
    for (const item of model.geometries) {
        const geometry = new THREE.BufferGeometry();
        geometry.uuid = item.uuid;
        geometry.name = item.name;
        for (const [name, index] of Object.entries(item.attributes)) {
            geometry.setAttribute(name, attribute(index));
        }
        if (item.index !== undefined) {
            geometry.setIndex(attribute(item.index));
        }
        for (const group of item.groups) {
            geometry.addGroup(group.start, group.count, group.materialIndex);
        }
        geometry.setDrawRange(item.drawRange.start, (_d = item.drawRange.count) !== null && _d !== void 0 ? _d : Infinity);
        geometry.userData = item.userData;
        geometries[item.uuid] = geometry;
    }
    const images = {};
    for (const image of model.images) {
        const data = new Uint8Array(buffer(image.bufferView));
        if (!Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width <= 0 || image.height <= 0 ||
            data.byteLength !== image.width * image.height * 4) {
            invalid();
        }
        images[image.uuid] = new THREE.TextureSource({ data, width: image.width, height: image.height });
    }
    const loader = new THREE.ObjectLoader();
    const textures = loader.parseTextures(model.textures, images);
    for (const descriptor of model.textures) {
        const state = descriptor.agameTexture;
        const texture = textures[String(descriptor.uuid)];
        if (state) {
            texture.matrix.fromArray(state.matrix);
            texture.matrixAutoUpdate = state.matrixAutoUpdate;
        }
    }
    const materials = loader.parseMaterials(model.materials, textures);
    for (const descriptor of model.materials) {
        const material = materials[String(descriptor.uuid)];
        // JSON encodes the physical material's default infinite attenuation as null.
        if (descriptor.attenuationDistance === null) {
            material.attenuationDistance = Infinity;
        }
        for (const [key, rgb] of Object.entries((_e = descriptor.agameLinearColors) !== null && _e !== void 0 ? _e : {})) {
            const color = material[key];
            if (!(color === null || color === void 0 ? void 0 : color.isColor) || rgb.length !== 3 || !rgb.every(Number.isFinite)) {
                invalid();
            }
            color.setRGB(rgb[0], rgb[1], rgb[2], THREE.LinearSRGBColorSpace);
        }
    }
    const root = loader.parseObject(model.object, geometries, materials, textures, {});
    return (0, exports.restorePrebuiltModel)(THREE, root);
};
exports.parsePrebuiltGLB = parsePrebuiltGLB;
/** Parse a fresh resource tree for each factory so live edits/disposal cannot corrupt another instance. */
const loadPrebuiltModel = (THREE, key, colors = {}) => {
    if (!/^[a-zA-Z0-9_-]+$/.test(key)) {
        throw new Error(`Invalid prebuilt model key: ${key}`);
    }
    const path = `assets/models/${key}.glb`;
    const root = (0, exports.parsePrebuiltGLB)(THREE, tt.getFileSystemManager().readFileSync(path));
    root.traverse(node => {
        var _a, _b, _c, _d;
        const mesh = node;
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        // Colour-bound parts keep their material boundary during editor optimization.
        let preparedColors = false;
        for (let materialIndex = 0; materialIndex < materials.length; materialIndex += 1) {
            const material = materials[materialIndex];
            const binding = material.userData.agameColor;
            if (!binding || colors[binding.key] === undefined || colors[binding.key] === binding.base) {
                continue;
            }
            const base = new THREE.Color(binding.base), tint = new THREE.Color(colors[binding.key]);
            let attribute = (_a = mesh.geometry) === null || _a === void 0 ? void 0 : _a.getAttribute('color');
            const colorMaterial = material;
            if (((_b = mesh.geometry) === null || _b === void 0 ? void 0 : _b.userData.kitColorMode) === 'material' ||
                !attribute || !colorMaterial.vertexColors || colorMaterial.color.getHex() !== 0xffffff) {
                const scale = material.userData.kitColorScale;
                if (Array.isArray(scale) && scale.length === 3 && scale.every(Number.isFinite)) {
                    tint.r *= scale[0];
                    tint.g *= scale[1];
                    tint.b *= scale[2];
                }
                colorMaterial.color.copy(tint);
                continue;
            }
            if (!preparedColors) {
                // Split indexed groups before recolouring so their shared vertices and
                // other nodes sharing this geometry retain independent palette values.
                const source = mesh.geometry;
                mesh.geometry = Array.isArray(mesh.material) && source.index ? source.toNonIndexed() : source.clone();
                mesh.geometry.setDrawRange(source.drawRange.start, source.drawRange.count);
                attribute = mesh.geometry.getAttribute('color');
                if (!(attribute.array instanceof Float32Array) || attribute.normalized) {
                    const values = new Float32Array(attribute.count * attribute.itemSize);
                    for (let i = 0; i < attribute.count; i += 1)
                        for (let c = 0; c < attribute.itemSize; c += 1) {
                            values[i * attribute.itemSize + c] = attribute.getComponent(i, c);
                        }
                    attribute = new THREE.BufferAttribute(values, attribute.itemSize);
                    mesh.geometry.setAttribute('color', attribute);
                }
                preparedColors = true;
            }
            const initial = [base.r, base.g, base.b], target = [tint.r, tint.g, tint.b];
            const lum = base.r * .2126 + base.g * .7152 + base.b * .0722, low = Math.min(...initial);
            const geometry = mesh.geometry, count = (_d = (_c = geometry.index) === null || _c === void 0 ? void 0 : _c.count) !== null && _d !== void 0 ? _d : attribute.count;
            const groups = Array.isArray(mesh.material)
                ? geometry.groups.filter(group => group.materialIndex === materialIndex)
                : [{ start: 0, count }];
            const vertices = new Set();
            for (const group of groups) {
                const end = Math.min(group.start + group.count, geometry.drawRange.start + geometry.drawRange.count, count);
                for (let i = Math.max(group.start, geometry.drawRange.start); i < end; i += 1) {
                    vertices.add(geometry.index ? geometry.index.getX(i) : i);
                }
            }
            for (const i of vertices) {
                const offset = i * attribute.itemSize;
                const r = attribute.array[offset], g = attribute.array[offset + 1], b = attribute.array[offset + 2];
                const scale = lum > 1e-4 ? (r * .2126 + g * .7152 + b * .0722) / lum : 1;
                const highlight = lum > 1e-4 ? Math.max(0, Math.min(r, g, b) - low * scale) : 0;
                for (let c = 0; c < 3; c += 1) {
                    attribute.array[offset + c] = Math.max(0, Math.min(1.5, target[c] * scale + highlight));
                }
            }
            attribute.needsUpdate = true;
        }
    });
    return root;
};
exports.loadPrebuiltModel = loadPrebuiltModel;
