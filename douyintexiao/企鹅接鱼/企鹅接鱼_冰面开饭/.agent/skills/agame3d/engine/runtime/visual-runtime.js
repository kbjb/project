"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSoundBank = exports.createPresentation = exports.spring = exports.damp = exports.createImageSlot = exports.createModelSlot = exports.configColorCss = exports.configColor = exports.configBool = exports.configString = exports.configNumber = void 0;
// Shared presentation tools. Adapted to the AGame host from agame-skills-core's rendering,
// material and game-ui guidance; no DOM overlays, external fonts or renderer addons.
const model_runtime_1 = require("./model-runtime.js");
const gameplay_config_1 = require("./gameplay-config.js");
const unwrapEntry = (entry) => entry && typeof entry === 'object' && 'value' in entry ? entry.value : entry;
const readGamePlayEntry = (gamePlayConfig, keyOrLiteral) => {
    if (typeof keyOrLiteral === 'number') {
        return keyOrLiteral;
    }
    if (!keyOrLiteral || !gamePlayConfig || !(keyOrLiteral in gamePlayConfig)) {
        return undefined;
    }
    return unwrapEntry(gamePlayConfig[keyOrLiteral]);
};
const configNumber = (entry, fallback) => {
    const num = Number(unwrapEntry(entry));
    return Number.isFinite(num) ? num : fallback;
};
exports.configNumber = configNumber;
const configString = (entry, fallback) => {
    const value = unwrapEntry(entry);
    return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback;
};
exports.configString = configString;
const configBool = (entry, fallback) => {
    const value = unwrapEntry(entry);
    return typeof value === 'boolean' ? value : fallback;
};
exports.configBool = configBool;
const configColor = (entry, fallback) => {
    const value = unwrapEntry(entry);
    if (typeof value === 'number' && Number.isFinite(value)) {
        return Math.max(0, Math.min(0xffffff, Math.round(value)));
    }
    if (typeof value === 'string') {
        const trimmed = value.trim().replace(/^0x/i, '#'), raw = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
        if (/^[0-9a-fA-F]{3}$/.test(raw)) {
            return parseInt(raw.split('').map(ch => ch + ch).join(''), 16);
        }
        if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(raw)) {
            return parseInt(raw.slice(0, 6), 16);
        }
    }
    return fallback;
};
exports.configColor = configColor;
const configColorCss = (entry, fallback) => {
    const fallbackNum = parseInt(fallback.replace(/^#/, '').slice(0, 6), 16);
    return `#${(0, exports.configColor)(entry, Number.isFinite(fallbackNum) ? fallbackNum : 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;
};
exports.configColorCss = configColorCss;
const readGamePlayTuple3 = (raw, fallback) => {
    if (Array.isArray(raw)) {
        const x = Number(raw[0]), y = Number(raw[1]), z = Number(raw[2]);
        return [Number.isFinite(x) ? x : fallback[0], Number.isFinite(y) ? y : fallback[1], Number.isFinite(z) ? z : fallback[2]];
    }
    if (typeof raw === 'string' && raw.trim() !== '') {
        try {
            return readGamePlayTuple3(JSON.parse(raw), fallback);
        }
        catch {
            return fallback;
        }
    }
    return fallback;
};
const readSlotTransform = (gamePlayConfig, slotKey) => {
    var _a, _b, _c;
    const rawEntry = gamePlayConfig && slotKey in gamePlayConfig && typeof gamePlayConfig[slotKey] === 'object' ? gamePlayConfig[slotKey] : undefined;
    return {
        position: readGamePlayTuple3((_a = rawEntry === null || rawEntry === void 0 ? void 0 : rawEntry.position) !== null && _a !== void 0 ? _a : readGamePlayEntry(gamePlayConfig, `${slotKey}__position`), [0, 0, 0]),
        rotation: readGamePlayTuple3((_b = rawEntry === null || rawEntry === void 0 ? void 0 : rawEntry.rotation) !== null && _b !== void 0 ? _b : readGamePlayEntry(gamePlayConfig, `${slotKey}__rotation`), [0, 0, 0]),
        scale: readGamePlayTuple3((_c = rawEntry === null || rawEntry === void 0 ? void 0 : rawEntry.scale) !== null && _c !== void 0 ? _c : readGamePlayEntry(gamePlayConfig, `${slotKey}__scale`), [1, 1, 1]),
    };
};
const createModelSlot = (THREE, modelRuntime, gamePlayConfig, options) => {
    const root = new THREE.Group(), instances = new Set(), fallbackHolder = new THREE.Group();
    root.name = options.slot;
    fallbackHolder.name = `${options.slot}_fallback`;
    const fallbackNode = options.fallback();
    // Measure in slot space: scene/root transforms must not leak into fitting or reported size.
    const localBox = (node) => {
        const parent = node.parent;
        parent === null || parent === void 0 ? void 0 : parent.remove(node);
        node.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(node);
        parent === null || parent === void 0 ? void 0 : parent.add(node);
        return box;
    };
    const normalize = (node, target) => {
        const fit = new THREE.Group();
        fit.add(node);
        const box = localBox(fit), size = box.getSize(new THREE.Vector3());
        if (!box.isEmpty() && target !== undefined) {
            const ratios = typeof target === 'number'
                ? [target / Math.max(size.x, size.y, size.z)]
                : [size.x, size.y, size.z].flatMap((extent, i) => extent > 0 ? [target[i] / extent] : []);
            const scale = Math.min(...ratios);
            if (Number.isFinite(scale) && scale > 0) {
                fit.scale.setScalar(scale);
            }
        }
        return fit;
    };
    fallbackHolder.add(normalize(fallbackNode, options.targetSize));
    const fbSize = localBox(fallbackHolder).getSize(new THREE.Vector3());
    const computeSlotPose = () => {
        const st = readSlotTransform(gamePlayConfig, options.slot);
        const yawRaw = Number(readGamePlayEntry(gamePlayConfig, options.yaw)), yawDeg = Number.isFinite(yawRaw) ? yawRaw : 0;
        const scaleRaw = Number(readGamePlayEntry(gamePlayConfig, options.scale)), scaleMul = Number.isFinite(scaleRaw) && scaleRaw > 0 ? scaleRaw : 1;
        const scale = [st.scale[0] * scaleMul, st.scale[1] * scaleMul, st.scale[2] * scaleMul];
        const rotRad = [(st.rotation[0] * Math.PI) / 180, ((st.rotation[1] + yawDeg) * Math.PI) / 180, (st.rotation[2] * Math.PI) / 180];
        return { position: st.position, rotRad, scale };
    };
    const applySlotPose = (group, pose, reference) => {
        group.position.set(0, 0, 0);
        group.rotation.set(...pose.rotRad);
        group.scale.set(...pose.scale);
        const box = localBox(group), center = box.getCenter(new THREE.Vector3());
        if (box.isEmpty()) {
            return;
        }
        if (options.anchor === 'bottom') {
            group.position.set(-center.x, -box.min.y, -center.z);
        }
        else if (options.anchor === 'center') {
            group.position.set(-center.x, -center.y, -center.z);
        }
        else if (reference && !reference.isEmpty()) {
            const fbCenter = reference.getCenter(new THREE.Vector3());
            group.position.set(fbCenter.x - pose.position[0] - center.x, reference.min.y - pose.position[1] - box.min.y, fbCenter.z - pose.position[2] - center.z);
        }
    };
    const initPose = computeSlotPose(), effScale = initPose.scale;
    const effSize = [0, 0, 0], effHalfExtents = [0, 0, 0];
    applySlotPose(fallbackHolder, initPose);
    fallbackHolder.position.add(new THREE.Vector3(...initPose.position));
    root.add(fallbackHolder);
    let disposed = false, customHolder = null;
    let mixer = null, clips = [], activeAction = null;
    let lastAutoTickMs = -1, manualUpdateCalled = false;
    const refreshSize = () => {
        const size = localBox(customHolder !== null && customHolder !== void 0 ? customHolder : fallbackHolder).getSize(new THREE.Vector3());
        effSize[0] = size.x;
        effSize[1] = size.y;
        effSize[2] = size.z;
        for (let i = 0; i < 3; i++) {
            effHalfExtents[i] = effSize[i] * 0.5;
        }
    };
    refreshSize();
    const syncInstances = () => {
        for (const instance of instances) {
            for (const source of root.children) {
                let target = instance.children.find(child => child.name === source.name);
                if (!target) {
                    target = source.clone(true);
                    instance.add(target);
                }
                target.visible = source.visible;
                target.position.copy(source.position);
                target.rotation.copy(source.rotation);
                target.scale.copy(source.scale);
                if (source === customHolder && target.children[0]) {
                    const orient = source.children[0];
                    target.children[0].position.copy(orient.position);
                    target.children[0].rotation.copy(orient.rotation);
                    target.children[0].scale.copy(orient.scale);
                }
            }
        }
    };
    const copyPose = (dst, src) => {
        dst.position.copy(src.position);
        dst.rotation.copy(src.rotation);
        dst.scale.copy(src.scale);
        dst.visible = src.visible;
        return dst;
    };
    const createInstance = () => {
        if (disposed) {
            throw new Error(`Model slot ${options.slot} is disposed`);
        }
        const instance = new THREE.Group();
        instance.name = options.slot;
        for (const child of root.children) {
            instance.add(child.clone(true));
        }
        instances.add(instance);
        instance.clone = () => copyPose(createInstance(), instance);
        return instance;
    };
    root.clone = () => copyPose(createInstance(), root);
    const slotEntry = gamePlayConfig === null || gamePlayConfig === void 0 ? void 0 : gamePlayConfig[options.slot];
    const transformKinds = ['position', 'rotation', 'scale'];
    const transformLive = (slotEntry === null || slotEntry === void 0 ? void 0 : slotEntry.transformUpdateMode) === 'live' && typeof tt !== 'undefined'
        ? (0, gameplay_config_1.createGamePlayConfig)({ gamePlayConfig: Object.fromEntries(transformKinds.map(kind => [`${options.slot}__${kind}`, { type: 'vector3', updateMode: 'live' }])) }, Object.fromEntries(transformKinds.map(kind => [`${options.slot}__${kind}`, (value) => {
                if (disposed) {
                    return;
                }
                slotEntry[kind] = value;
                const pose = computeSlotPose();
                applySlotPose(fallbackHolder, pose);
                fallbackHolder.position.add(new THREE.Vector3(...pose.position));
                for (let i = 0; i < 3; i++) {
                    effScale[i] = pose.scale[i];
                }
                if (customHolder) {
                    customHolder.position.set(...pose.position);
                    applySlotPose(customHolder.children[0], pose, localBox(fallbackHolder));
                }
                refreshSize();
                syncInstances();
            }])))
        : undefined;
    const rawSlotVal = readGamePlayEntry(gamePlayConfig, options.slot);
    const modelPath = typeof rawSlotVal === 'string' && rawSlotVal.trim() !== '' ? rawSlotVal.trim() : /\.(glb|gltf)$/i.test(options.slot) ? options.slot.trim() : '';
    let isReady = !modelPath, readyTimer = null;
    const markReady = () => { if (readyTimer !== null) {
        clearTimeout(readyTimer);
        readyTimer = null;
    } isReady = true; };
    const playClip = (nameOrIndex = 0) => {
        var _a;
        if (!mixer || clips.length === 0) {
            return;
        }
        const clip = typeof nameOrIndex === 'number' ? clips[Math.max(0, Math.min(clips.length - 1, nameOrIndex))] : (_a = clips.find(c => c.name.toLowerCase().includes(nameOrIndex.toLowerCase()))) !== null && _a !== void 0 ? _a : clips[0];
        if (!clip) {
            return;
        }
        const nextAction = mixer.clipAction(clip);
        if (activeAction && activeAction !== nextAction) {
            activeAction.fadeOut(0.15);
        }
        nextAction.reset().fadeIn(0.15).play();
        activeAction = nextAction;
    };
    if (modelPath) {
        fallbackHolder.visible = false;
        readyTimer = setTimeout(markReady, 8000);
        const restoreFallback = () => { if (!disposed) {
            fallbackHolder.visible = true;
            syncInstances();
        } markReady(); };
        try {
            (typeof GameGlobal !== 'undefined' && GameGlobal ? GameGlobal : globalThis).THREE = THREE;
            const { GLTFLoader } = require("../addons/loaders/GLTFLoader.js");
            new GLTFLoader().load(modelPath, (gltf) => {
                var _a, _b, _c;
                if (disposed || !(gltf === null || gltf === void 0 ? void 0 : gltf.scene)) {
                    restoreFallback();
                    return;
                }
                const model = gltf.scene, castShadow = (_a = options.castShadow) !== null && _a !== void 0 ? _a : true, receiveShadow = (_b = options.receiveShadow) !== null && _b !== void 0 ? _b : true;
                let firstMesh = null;
                model.traverse((node) => {
                    const mesh = node;
                    if (mesh.isMesh) {
                        mesh.castShadow = castShadow;
                        mesh.receiveShadow = receiveShadow;
                        if (!firstMesh) {
                            firstMesh = mesh;
                        }
                    }
                });
                if (localBox(model).isEmpty()) {
                    modelRuntime.disposeTree(model);
                    restoreFallback();
                    return;
                }
                const pose = computeSlotPose(), orientGroup = new THREE.Group(), holder = new THREE.Group();
                orientGroup.add(normalize(model, (_c = options.targetSize) !== null && _c !== void 0 ? _c : [fbSize.x, fbSize.y, fbSize.z]));
                applySlotPose(orientGroup, pose, localBox(fallbackHolder));
                holder.name = `${options.slot}_custom`;
                holder.position.set(...pose.position);
                holder.add(orientGroup);
                fallbackHolder.visible = false;
                customHolder = holder;
                root.add(holder);
                refreshSize();
                syncInstances();
                markReady();
                if (Array.isArray(gltf.animations) && gltf.animations.length > 0) {
                    clips = gltf.animations;
                    mixer = new THREE.AnimationMixer(model);
                    playClip(0);
                    if (firstMesh) {
                        firstMesh.onBeforeRender = () => {
                            if (manualUpdateCalled || !mixer) {
                                return;
                            }
                            const now = Date.now(), dt = lastAutoTickMs < 0 ? 0 : Math.min((now - lastAutoTickMs) / 1000, 0.05);
                            lastAutoTickMs = now;
                            if (dt > 0) {
                                mixer.update(dt);
                            }
                        };
                    }
                }
            }, undefined, restoreFallback);
        }
        catch {
            restoreFallback();
        }
    }
    return {
        root, fallback: fallbackNode, scale: effScale, size: effSize, halfExtents: effHalfExtents,
        get usingCustomModel() { return Boolean(customHolder); },
        get ready() { return isReady; },
        createInstance,
        releaseInstance: instance => { if (instances.delete(instance)) {
            instance.removeFromParent();
            instance.clear();
        } },
        update: (dt) => { manualUpdateCalled = true; if (mixer && dt > 0) {
            mixer.update(Math.min(dt, 0.05));
        } },
        playClip,
        dispose: () => {
            if (disposed) {
                return;
            }
            disposed = true;
            transformLive === null || transformLive === void 0 ? void 0 : transformLive.dispose();
            for (const instance of instances) {
                instance.removeFromParent();
                instance.clear();
            }
            instances.clear();
            markReady();
            if (mixer && customHolder) {
                mixer.stopAllAction();
                mixer.uncacheRoot(customHolder);
                mixer = null;
            }
            modelRuntime.disposeTree(root);
        },
    };
};
exports.createModelSlot = createModelSlot;
const createImageSlot = (THREE, gamePlayConfig, options) => {
    var _a, _b;
    let loadedTexture = (_a = options.fallback) !== null && _a !== void 0 ? _a : null, disposed = false, loadVersion = 0;
    const applyToTarget = (tex) => {
        for (const item of Array.isArray(options.target) ? options.target : options.target ? [options.target] : []) {
            if (item.isMaterial) {
                const mat = item;
                mat.map = tex;
                mat.needsUpdate = true;
            }
            else if (item.isObject3D) {
                item.traverse(node => {
                    const mesh = node;
                    if (!mesh.isMesh || !mesh.material) {
                        return;
                    }
                    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
                        const mat = m;
                        mat.map = tex;
                        mat.needsUpdate = true;
                    }
                });
            }
        }
    };
    if (loadedTexture) {
        applyToTarget(loadedTexture);
    }
    const rawSlotVal = readGamePlayEntry(gamePlayConfig, options.slot);
    const imagePath = typeof rawSlotVal === 'string' && rawSlotVal.trim() !== '' ? rawSlotVal.trim() : /\.(png|jpe?g|webp)$/i.test(options.slot) ? options.slot.trim() : '';
    let isReady = !imagePath, readyTimer = null;
    const markReady = () => { if (readyTimer !== null) {
        clearTimeout(readyTimer);
        readyTimer = null;
    } isReady = true; };
    const loadImage = (path) => {
        const version = ++loadVersion;
        isReady = false;
        if (readyTimer !== null) {
            clearTimeout(readyTimer);
        }
        readyTimer = setTimeout(markReady, 8000);
        try {
            const img = typeof tt !== 'undefined' && typeof tt.createImage === 'function' ? tt.createImage() : typeof Image !== 'undefined' ? new Image() : null;
            if (!img) {
                markReady();
                return;
            }
            img.onload = () => {
                var _a;
                if (disposed || version !== loadVersion) {
                    return;
                }
                const tex = new THREE.Texture();
                tex.image = img;
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.needsUpdate = true;
                const previous = loadedTexture;
                loadedTexture = tex;
                applyToTarget(tex);
                (_a = options.onLoad) === null || _a === void 0 ? void 0 : _a.call(options, tex);
                if (previous && previous !== options.fallback) {
                    previous.dispose();
                }
                markReady();
            };
            img.onerror = () => { if (version === loadVersion) {
                markReady();
            } };
            img.src = path;
        }
        catch {
            markReady();
        }
    };
    if (imagePath) {
        loadImage(imagePath);
    }
    const imageLive = ((_b = gamePlayConfig === null || gamePlayConfig === void 0 ? void 0 : gamePlayConfig[options.slot]) === null || _b === void 0 ? void 0 : _b.updateMode) === 'live' && typeof tt !== 'undefined'
        ? (0, gameplay_config_1.createGamePlayConfig)({ gamePlayConfig }, { [options.slot]: (value) => { if (!disposed) {
                loadImage(value);
            } } })
        : undefined;
    return {
        get texture() { return loadedTexture; },
        get ready() { return isReady; },
        dispose: () => {
            if (disposed) {
                return;
            }
            disposed = true;
            loadVersion++;
            imageLive === null || imageLive === void 0 ? void 0 : imageLive.dispose();
            markReady();
            if (loadedTexture && loadedTexture !== options.fallback) {
                loadedTexture.dispose();
            }
        },
    };
};
exports.createImageSlot = createImageSlot;
const createEnvironment = (renderer, scene, options) => {
    var _a;
    const path = (_a = options.path) !== null && _a !== void 0 ? _a : 'assets/textures/equirectangular/default.pmrem.rgb9e5.agpm.bin';
    let texture = null, disposed = false;
    const host = globalThis;
    const now = () => { var _a, _b; return (_b = (_a = host.performance) === null || _a === void 0 ? void 0 : _a.now()) !== null && _b !== void 0 ? _b : Date.now(); };
    const started = now();
    const ready = new Promise((resolve, reject) => {
        const fail = (error) => {
            var _a;
            (_a = host.console) === null || _a === void 0 ? void 0 : _a.error(`[AGamePMREM] environment load end success=false path=${path} elapsedMs=${(now() - started).toFixed(2)}`, error);
            if (disposed) {
                resolve(null);
            }
            else {
                reject(error);
            }
        };
        try {
            const { PrecomputedPMREMLoader } = require("../addons/loaders/PrecomputedPMREMLoader.js");
            new PrecomputedPMREMLoader().load(path, loaded => {
                var _a;
                if (disposed) {
                    loaded.dispose();
                    resolve(null);
                    return;
                }
                const parsed = now();
                try {
                    const uploaded = Boolean(renderer.getContext());
                    if (uploaded) {
                        renderer.initTexture(loaded);
                    }
                    texture = loaded;
                    scene.environment = loaded;
                    const finished = now();
                    (_a = host.console) === null || _a === void 0 ? void 0 : _a.log(`[AGamePMREM] environment load end success=true path=${path} readParseMs=${(parsed - started).toFixed(2)} uploadMs=${(finished - parsed).toFixed(2)} elapsedMs=${(finished - started).toFixed(2)} uploaded=${uploaded}`);
                    resolve(loaded);
                }
                catch (error) {
                    loaded.dispose();
                    fail(error instanceof Error ? error : new Error(String(error)));
                }
            }, undefined, fail);
        }
        catch (error) {
            fail(error instanceof Error ? error : new Error(String(error)));
        }
    });
    // Existing consumers may not await readiness. Keep failures observable without unhandled rejections.
    void ready.catch(() => { });
    return {
        get texture() { return texture; },
        ready,
        dispose() {
            disposed = true;
            if (texture && scene.environment === texture) {
                scene.environment = null;
            }
            texture === null || texture === void 0 ? void 0 : texture.dispose();
            texture = null;
        },
    };
};
const damp = (current, target, halfLife, dt) => halfLife <= 0 ? target : target + (current - target) * Math.pow(2, -Math.max(0, dt) / halfLife);
exports.damp = damp;
const spring = (state, target, frequency, dt) => {
    const omega = Math.max(0, frequency) * Math.PI * 2, time = Math.max(0, dt), offset = state.value - target;
    const impulse = state.velocity + omega * offset, decay = Math.exp(-omega * time);
    state.value = target + (offset + impulse * time) * decay;
    state.velocity = (state.velocity - omega * impulse * time) * decay;
};
exports.spring = spring;
// Materials may be shared by several editor definitions/presentations. Keep shader calibration
// idempotent across those scenes; this state is deliberately not serialized into material.userData.
const studioMaterialCalibration = new WeakMap();
const createPresentation = (THREE, renderer, scene, options = {}) => {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y;
    options = {
        toneMapping: 'pbr-neutral', exposure: 2.19, shadowRadius: 5, whitePoint: 1.13, pixelRatio: 1,
        ...options,
        shadow: { radius: 4.5, intensity: 0.71, opacity: 0.3, ...options.shadow },
        lighting: {
            key: { color: 0xfffefa, intensity: 1.64, position: ((_b = (_a = options.lighting) === null || _a === void 0 ? void 0 : _a.key) === null || _b === void 0 ? void 0 : _b.direction) ? undefined : [-2.82, 15, 11.08],
                target: [0, 0, 0], ...(_c = options.lighting) === null || _c === void 0 ? void 0 : _c.key },
        },
        environment: options.environment === false ? false :
            { intensity: 1.36, rotationY: 0.40142572795869574, ...options.environment },
    };
    const modelRuntime = (0, model_runtime_1.createModelRuntime)(THREE);
    const background = (_d = options.background) !== null && _d !== void 0 ? _d : 0xe5edf4;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const pixelRatio = (_e = options.pixelRatio) !== null && _e !== void 0 ? _e : 1;
    renderer.setPixelRatio(Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1);
    const toneMapping = (_f = options.toneMapping) !== null && _f !== void 0 ? _f : 'pbr-neutral';
    renderer.toneMapping = toneMapping === 'aces' ? THREE.ACESFilmicToneMapping :
        toneMapping === 'pbr-neutral' ? THREE.NeutralToneMapping : THREE.NoToneMapping;
    const exposure = (_g = options.exposure) !== null && _g !== void 0 ? _g : 2.19;
    renderer.toneMappingExposure = Number.isFinite(exposure) && exposure >= 0 ? exposure : 2.19;
    renderer.setClearColor(background, options.cameraBackground ? 0 : 1);
    scene.background = options.cameraBackground ? null : new THREE.Color(background);
    scene.fog = options.fog
        ? new THREE.Fog((_h = options.fog.color) !== null && _h !== void 0 ? _h : background, options.fog.near, options.fog.far) : null;
    const lights = {
        key: new THREE.DirectionalLight(0xfffefa),
    };
    const directional = (light, setting) => {
        if ((setting === null || setting === void 0 ? void 0 : setting.color) !== undefined) {
            light.color.setHex(setting.color);
        }
        if ((setting === null || setting === void 0 ? void 0 : setting.intensity) !== undefined) {
            light.intensity = setting.intensity;
        }
        if (setting === null || setting === void 0 ? void 0 : setting.position) {
            light.position.set(...setting.position);
        }
        else if (setting === null || setting === void 0 ? void 0 : setting.direction) {
            light.position.set(...setting.direction);
        }
        if (setting === null || setting === void 0 ? void 0 : setting.target) {
            light.target.position.set(...setting.target);
        }
    };
    directional(lights.key, (_j = options.lighting) === null || _j === void 0 ? void 0 : _j.key);
    scene.add(lights.key, lights.key.target);
    const shadowsEnabled = options.shadows !== false;
    renderer.shadowMap.enabled = shadowsEnabled;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const shadowRadius = Math.max(0.5, (_k = options.shadowRadius) !== null && _k !== void 0 ? _k : 5);
    const finiteShadow = (value, fallback, max) => value !== undefined && Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : fallback;
    lights.key.shadow.radius = finiteShadow((_l = options.shadow) === null || _l === void 0 ? void 0 : _l.radius, 4.5, Infinity);
    lights.key.shadow.intensity = finiteShadow((_m = options.shadow) === null || _m === void 0 ? void 0 : _m.intensity, 0.71, 1);
    const shadowOpacity = finiteShadow((_o = options.shadow) === null || _o === void 0 ? void 0 : _o.opacity, 0.3, 1);
    const initializedShadowMaterials = new WeakSet();
    const toKeyOffset = ((_q = (_p = options.lighting) === null || _p === void 0 ? void 0 : _p.key) === null || _q === void 0 ? void 0 : _q.position)
        ? lights.key.position.clone().sub(lights.key.target.position)
        : lights.key.position.clone().normalize().multiplyScalar(shadowRadius * 2.2);
    let manualShadowFocus = Boolean(options.shadowFocus);
    const updateShadowFocus = (fx, fy, fz) => {
        lights.key.position.set(fx + toKeyOffset.x, fy + toKeyOffset.y, fz + toKeyOffset.z);
        lights.key.target.position.set(fx, fy, fz);
        lights.key.target.updateMatrixWorld();
    };
    if (shadowsEnabled) {
        const focus = (_u = (_r = options.shadowFocus) !== null && _r !== void 0 ? _r : (_t = (_s = options.lighting) === null || _s === void 0 ? void 0 : _s.key) === null || _t === void 0 ? void 0 : _t.target) !== null && _u !== void 0 ? _u : [0, 0, 0];
        scene.add(lights.key.target);
        updateShadowFocus(focus[0], focus[1], focus[2]);
        lights.key.castShadow = true;
        lights.key.shadow.mapSize.set(1024, 1024);
        lights.key.shadow.normalBias = shadowRadius * 0.00025;
        lights.key.shadow.bias = -0.00012;
        Object.assign(lights.key.shadow.camera, { left: -shadowRadius, right: shadowRadius, top: shadowRadius, bottom: -shadowRadius,
            near: shadowRadius * 0.02, far: Math.max(shadowRadius * 5.5, toKeyOffset.length() + shadowRadius * 2) });
        lights.key.shadow.camera.updateProjectionMatrix();
    }
    const environmentOptions = options.environment || {};
    scene.environment = null;
    const environment = options.environment === false ? null : createEnvironment(renderer, scene, environmentOptions);
    const environmentReady = (_v = environment === null || environment === void 0 ? void 0 : environment.ready) !== null && _v !== void 0 ? _v : Promise.resolve(null);
    scene.environmentIntensity = (_w = environmentOptions.intensity) !== null && _w !== void 0 ? _w : 1.36;
    scene.environmentRotation.y = (_x = environmentOptions.rotationY) !== null && _x !== void 0 ? _x : 0.40142572795869574;
    let glowTextures = null;
    const textures = () => {
        if (glowTextures) {
            return glowTextures;
        }
        const paint = (horizontal) => {
            const canvas = tt.createCanvas();
            canvas.width = 64;
            canvas.height = 64;
            const context = canvas.getContext('2d');
            if (!context) {
                throw new Error('AGame glow requires a 2D canvas context');
            }
            const gradient = horizontal ? context.createLinearGradient(0, 0, 0, 64) : context.createRadialGradient(32, 32, 0, 32, 32, 32);
            for (const [offset, alpha] of horizontal ? [[0, 0], [0.35, 0.35], [0.5, 1], [0.65, 0.35], [1, 0]] : [[0, 1], [0.25, 0.55], [0.6, 0.12], [1, 0]]) {
                gradient.addColorStop(offset, `rgba(255,255,255,${alpha})`);
            }
            context.fillStyle = gradient;
            context.fillRect(0, 0, 64, 64);
            const texture = new THREE.CanvasTexture(canvas);
            texture.colorSpace = THREE.SRGBColorSpace;
            return texture;
        };
        glowTextures = { radial: paint(false), strip: paint(true) };
        return glowTextures;
    };
    const glowMaterial = (map, color, opacity) => ({ map, color, opacity, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const glow = (parent, glowOptions) => {
        var _a;
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial(glowMaterial(textures().radial, glowOptions.color, (_a = glowOptions.opacity) !== null && _a !== void 0 ? _a : 0.85)));
        sprite.scale.set(glowOptions.size, glowOptions.size, 1);
        if (glowOptions.offset) {
            sprite.position.set(...glowOptions.offset);
        }
        sprite.name = `${parent.name || 'object'}_glow`;
        parent.add(sprite);
        return sprite;
    };
    const glowStrip = (stripOptions) => { var _a; return new THREE.Mesh(new THREE.PlaneGeometry(stripOptions.length, stripOptions.width), new THREE.MeshBasicMaterial({ ...glowMaterial(textures().strip, stripOptions.color, (_a = stripOptions.opacity) !== null && _a !== void 0 ? _a : 0.6), side: THREE.DoubleSide })); };
    const ownedSlots = [];
    const studioWhitePoint = (_y = options.whitePoint) !== null && _y !== void 0 ? _y : 1.13;
    if (!Number.isFinite(studioWhitePoint) || studioWhitePoint <= 0) {
        throw new Error('Presentation whitePoint must be finite and positive.');
    }
    const calibrateStudioMaterials = () => {
        scene.traverse(node => {
            var _a;
            const mesh = node;
            for (const entry of Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []) {
                // Apply once so subsequent live opacity updates survive rendering.
                if (entry instanceof THREE.ShadowMaterial && !initializedShadowMaterials.has(entry)) {
                    entry.opacity = shadowOpacity;
                    initializedShadowMaterials.add(entry);
                }
                if (!entry.toneMapped) {
                    continue;
                }
                const calibrated = studioMaterialCalibration.get(entry);
                if ((calibrated === null || calibrated === void 0 ? void 0 : calibrated.whitePoint) === studioWhitePoint) {
                    continue;
                }
                const material = entry;
                const previous = calibrated ? calibrated.previous : material.onBeforeCompile;
                const key = calibrated ? calibrated.cacheKey : (_a = material.customProgramCacheKey) === null || _a === void 0 ? void 0 : _a.call(material);
                studioMaterialCalibration.set(entry, { whitePoint: studioWhitePoint, previous, cacheKey: key });
                material.onBeforeCompile = (shader, currentRenderer) => {
                    previous === null || previous === void 0 ? void 0 : previous.call(material, shader, currentRenderer);
                    // Apply in linear space after the selected tone mapping and before sRGB.
                    shader.fragmentShader = shader.fragmentShader.replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>\ngl_FragColor.rgb *= ${studioWhitePoint.toFixed(8)};`);
                };
                material.customProgramCacheKey = () => `agame-studio-white-v1:${studioWhitePoint}:${key !== null && key !== void 0 ? key : ''}`;
                material.needsUpdate = true;
            }
        });
    };
    const emptyScene = new THREE.Scene();
    const initialCamPos = new THREE.Vector3();
    const lastCamPos = new THREE.Vector3(0, 1.5, 6);
    let hasInitialCamPos = false;
    let lastRenderMs = 0;
    let vfxTextures = null;
    const getVfxTextures = () => {
        if (vfxTextures) {
            return vfxTextures;
        }
        const makeTex = (drawFn) => {
            const canvas = typeof tt !== 'undefined' && typeof tt.createCanvas === 'function' ? tt.createCanvas() : document.createElement('canvas');
            canvas.width = 64;
            canvas.height = 64;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, 64, 64);
                drawFn(ctx);
            }
            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            return tex;
        };
        const fillRadial = (ctx, x0, y0, r0, r1, stops) => {
            const grad = ctx.createRadialGradient(x0, y0, r0, 32, 32, r1);
            for (const [offset, c] of stops) {
                grad.addColorStop(offset, c);
            }
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(32, 32, r1, 0, Math.PI * 2);
            ctx.fill();
        };
        const droplet = makeTex(ctx => {
            const bodyGrad = ctx.createRadialGradient(40, 30, 2, 34, 32, 26);
            for (const [o, a] of [[0, 1], [0.65, 0.96], [0.92, 0.55], [1, 0]]) {
                bodyGrad.addColorStop(o, `rgba(255,255,255,${a})`);
            }
            ctx.fillStyle = bodyGrad;
            ctx.beginPath();
            ctx.moveTo(8, 32);
            ctx.lineTo(37, 17);
            ctx.arc(42, 32, 16, -1.25, 1.25, false);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.98)';
            ctx.beginPath();
            ctx.arc(44, 26, 5.2, 0, Math.PI * 2);
            ctx.fill();
        });
        const star = makeTex(ctx => {
            const glowGrad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
            for (const [o, a] of [[0, 1], [0.45, 0.55], [1, 0]]) {
                glowGrad.addColorStop(o, `rgba(255,255,255,${a})`);
            }
            ctx.fillStyle = glowGrad;
            ctx.fillRect(0, 0, 64, 64);
            ctx.fillStyle = 'rgba(255,255,255,0.98)';
            ctx.beginPath();
            for (let i = 0; i < 8; i += 1) {
                const a = (i * Math.PI) / 4, r = i % 2 === 0 ? 29 : 8, px = 32 + Math.cos(a) * r, py = 32 + Math.sin(a) * r;
                if (i === 0) {
                    ctx.moveTo(px, py);
                }
                else {
                    ctx.lineTo(px, py);
                }
            }
            ctx.closePath();
            ctx.fill();
        });
        const ring = makeTex(ctx => fillRadial(ctx, 32, 32, 18, 30, [[0, 'rgba(255,255,255,0)'], [0.42, 'rgba(255,255,255,0)'], [0.74, 'rgba(255,255,255,0.88)'], [0.92, 'rgba(255,255,255,0.32)'], [1, 'rgba(255,255,255,0)']]));
        const puff = makeTex(ctx => fillRadial(ctx, 30, 28, 4, 29, [[0, 'rgba(255,255,255,0.92)'], [0.55, 'rgba(255,255,255,0.65)'], [1, 'rgba(255,255,255,0)']]));
        const trail = makeTex(ctx => {
            const horiz = ctx.createLinearGradient(0, 0, 64, 0);
            for (const [o, a] of [[0, 0], [0.22, 0.62], [0.5, 1], [0.78, 0.62], [1, 0]]) {
                horiz.addColorStop(o, `rgba(255,255,255,${a})`);
            }
            ctx.fillStyle = horiz;
            ctx.fillRect(0, 0, 64, 64);
        });
        vfxTextures = { droplet, star, ring, puff, trail };
        return vfxTextures;
    };
    const vfxGroup = new THREE.Group();
    vfxGroup.name = '_agame_vfx_pool';
    const vfxPool = [];
    let vfxCursor = 0, vfxSeed = 0x51f15e;
    const nextVfxRand = () => ((vfxSeed = (Math.imul(vfxSeed, 1664525) + 1013904223) >>> 0), vfxSeed / 4294967296);
    const acquireVfxParticle = () => {
        for (let i = 0; i < vfxPool.length; i += 1) {
            const p = vfxPool[(vfxCursor + i) % vfxPool.length];
            if (!p.active) {
                vfxCursor = (vfxCursor + i + 1) % vfxPool.length;
                return p;
            }
        }
        if (vfxPool.length < 56) {
            const mat = new THREE.SpriteMaterial({ map: getVfxTextures().droplet, color: 0xffffff, transparent: true, opacity: 1, depthTest: false, depthWrite: false, toneMapped: false });
            const sprite = new THREE.Sprite(mat);
            sprite.visible = false;
            sprite.renderOrder = 995;
            vfxGroup.add(sprite);
            const item = { sprite, mat, active: false, isRing: false, age: 0, life: 0.4, vx: 0, vy: 0, vz: 0, gravity: 0, drag: 2, size0: 0.1, size1: 0.02, stretch: 1, spin: 0, alpha0: 1 };
            vfxPool.push(item);
            return item;
        }
        const recycled = vfxPool[vfxCursor % vfxPool.length];
        vfxCursor = (vfxCursor + 1) % vfxPool.length;
        return recycled;
    };
    const activePulses = new Map();
    const shakeState = { intensity: 0, duration: 0, age: 0, phase: 0 };
    const activeTrails = new Set();
    const resolveBurstPosition = (at) => {
        var _a, _b, _c, _d, _e, _f, _g, _h;
        if (Array.isArray(at)) {
            return [Number(at[0]) || 0, Number(at[1]) || 0, Number(at[2]) || 0];
        }
        const obj = at;
        if (obj.isObject3D) {
            (_a = obj.updateMatrixWorld) === null || _a === void 0 ? void 0 : _a.call(obj);
            const el = (_b = obj.matrixWorld) === null || _b === void 0 ? void 0 : _b.elements;
            if (el && el.length >= 15) {
                const px = Number(el[12]) || 0, py = Number(el[13]) || 0, pz = Number(el[14]) || 0;
                if (Math.abs(px) + Math.abs(py) + Math.abs(pz) > 1e-5) {
                    return [px, py, pz];
                }
            }
            return [(_d = (_c = obj.position) === null || _c === void 0 ? void 0 : _c.x) !== null && _d !== void 0 ? _d : 0, (_f = (_e = obj.position) === null || _e === void 0 ? void 0 : _e.y) !== null && _f !== void 0 ? _f : 0, (_h = (_g = obj.position) === null || _g === void 0 ? void 0 : _g.z) !== null && _h !== void 0 ? _h : 0];
        }
        const vec = at;
        return [Number(vec.x) || 0, Number(vec.y) || 0, Number(vec.z) || 0];
    };
    const shake = (intensity = 0.18, duration = 0.24) => {
        shakeState.intensity = Math.max(0, Math.min(1, intensity));
        shakeState.duration = Math.max(0.06, Math.min(0.8, duration));
        shakeState.age = 0;
    };
    const pulse = (target, intensity = 0.24, duration = 0.26) => {
        if (!target || !target.scale) {
            return;
        }
        const existing = activePulses.get(target);
        if (existing) {
            existing.intensity = Math.max(0.05, Math.min(0.6, intensity));
            existing.duration = Math.max(0.08, Math.min(0.8, duration));
            existing.age = 0;
            return;
        }
        activePulses.set(target, {
            target,
            sx0: target.scale.x || 1,
            sy0: target.scale.y || 1,
            sz0: target.scale.z || 1,
            intensity: Math.max(0.05, Math.min(0.6, intensity)),
            duration: Math.max(0.08, Math.min(0.8, duration)),
            age: 0,
        });
    };
    const BURST_PRESETS = {
        splash: { primary: 0xff5a4f, secondary: 0xfff0c2, speedMul: 18, life: 0.52, count: 18, dirY: 0.24, gravity: 1.1 },
        impact: { primary: 0xffaa3b, secondary: 0xfff5d6, speedMul: 20, life: 0.46, count: 16, dirY: 0.14, gravity: 0.7 },
        smoke: { primary: 0xf4efe6, secondary: 0xd8cfc2, speedMul: 14, life: 0.46, count: 16, dirY: 0.18, gravity: -0.15 },
        sparkle: { primary: 0xffd84d, secondary: 0xffffff, speedMul: 14, life: 0.46, count: 16, dirY: 0.12, gravity: -0.06 },
    };
    const sampleConeDir = (dnx, dny, dnz, theta, phi) => {
        const ux = Math.abs(dny) < 0.92 ? -dnz : 1, uz = Math.abs(dny) < 0.92 ? dnx : 0;
        const uLen = Math.hypot(ux, 0, uz) || 1;
        const tx = ux / uLen, tz = uz / uLen;
        const bxAxis = dny * tz, byAxis = dnz * tx - dnx * tz, bzAxis = -dny * tx;
        const sinT = Math.sin(theta), cosT = Math.cos(theta), cosP = Math.cos(phi), sinP = Math.sin(phi);
        return [dnx * cosT + (tx * cosP + bxAxis * sinP) * sinT, dny * cosT + byAxis * sinP * sinT, dnz * cosT + (tz * cosP + bzAxis * sinP) * sinT];
    };
    const burst = (at, burstOptions = {}) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l;
        if (vfxGroup.parent !== scene) {
            scene.add(vfxGroup);
        }
        const [bx, by, bz] = resolveBurstPosition(at);
        const kind = (_a = burstOptions.kind) !== null && _a !== void 0 ? _a : (burstOptions.shape === 'droplet' ? 'splash' : burstOptions.shape === 'puff' ? 'smoke' : 'sparkle');
        const isLiquidSplash = kind === 'splash' || burstOptions.shape === 'droplet';
        const preset = BURST_PRESETS[kind];
        const primaryHex = (0, exports.configColor)(burstOptions.color, preset.primary);
        const secondaryHex = burstOptions.secondaryColor !== undefined
            ? (0, exports.configColor)(burstOptions.secondaryColor, preset.secondary)
            : isLiquidSplash ? new THREE.Color(primaryHex).lerp(new THREE.Color(0xffffff), 0.26).getHex() : preset.secondary;
        const deepPulpHex = isLiquidSplash ? new THREE.Color(primaryHex).multiplyScalar(0.76).getHex() : primaryHex;
        const camDist = Math.max(0.35, Math.hypot(lastCamPos.x - bx, lastCamPos.y - by, lastCamPos.z - bz));
        const unit = (_b = burstOptions.size) !== null && _b !== void 0 ? _b : camDist * (isLiquidSplash ? 0.046 : 0.042);
        const baseSpeed = (_c = burstOptions.speed) !== null && _c !== void 0 ? _c : unit * preset.speedMul;
        const life = Math.max(0.18, Math.min(0.85, (_d = burstOptions.duration) !== null && _d !== void 0 ? _d : preset.life));
        const requestedCount = (_e = burstOptions.count) !== null && _e !== void 0 ? _e : (isLiquidSplash ? 20 : preset.count);
        const count = Math.max(4, Math.min(32, Math.round(isLiquidSplash ? Math.max(16, requestedCount * 1.5) : requestedCount)));
        const texSet = getVfxTextures();
        if ((_f = burstOptions.ring) !== null && _f !== void 0 ? _f : false) {
            const rp = acquireVfxParticle();
            rp.active = true;
            rp.isRing = true;
            rp.age = 0;
            rp.life = life * 0.78;
            rp.vx = 0;
            rp.vy = 0;
            rp.vz = 0;
            rp.gravity = 0;
            rp.drag = 0;
            rp.size0 = unit * 2.2;
            rp.size1 = unit * (kind === 'impact' ? 6.8 : 5.4);
            rp.stretch = 1;
            rp.spin = 0;
            rp.alpha0 = kind === 'smoke' ? 0.45 : 0.68;
            rp.mat.map = texSet.ring;
            rp.mat.color.setHex(isLiquidSplash ? primaryHex : secondaryHex);
            rp.mat.blending = burstOptions.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
            rp.mat.opacity = rp.alpha0;
            rp.mat.rotation = 0;
            rp.mat.needsUpdate = true;
            rp.sprite.position.set(bx, by, bz);
            rp.sprite.scale.set(rp.size0, rp.size0, 1);
            rp.sprite.visible = true;
        }
        const hasExplicitDir = burstOptions.direction !== undefined && Math.hypot(burstOptions.direction[0], burstOptions.direction[1], burstOptions.direction[2]) > 1e-4;
        const coneHalf = (_g = burstOptions.spread) !== null && _g !== void 0 ? _g : (hasExplicitDir ? 0.78 : Math.PI);
        const dirBias = (_h = burstOptions.direction) !== null && _h !== void 0 ? _h : [0, isLiquidSplash ? 0.32 : preset.dirY, 0];
        const dirLen = Math.hypot(dirBias[0], dirBias[1], dirBias[2]) || 1;
        const dnx = dirBias[0] / dirLen, dny = dirBias[1] / dirLen, dnz = dirBias[2] / dirLen;
        const gravityMul = (_j = burstOptions.gravity) !== null && _j !== void 0 ? _j : (isLiquidSplash ? 1.45 : preset.gravity);
        for (let i = 0; i < count; i += 1) {
            const p = acquireVfxParticle();
            const isMistDrop = isLiquidSplash && i >= Math.ceil(count * 0.58), isCoreBlotch = isLiquidSplash && i < 2;
            const angle = (i / count) * Math.PI * 2 + (nextVfxRand() - 0.5) * (isLiquidSplash ? 0.95 : 0.42);
            const speedTier = isCoreBlotch ? 0.25 + nextVfxRand() * 0.28 : isMistDrop ? 0.95 + nextVfxRand() * 0.85 : 0.45 + nextVfxRand() * 0.78;
            const spd = baseSpeed * speedTier;
            p.active = true;
            p.isRing = false;
            p.age = 0;
            p.life = life * (isMistDrop ? 0.58 + nextVfxRand() * 0.32 : 0.78 + nextVfxRand() * 0.35);
            if (hasExplicitDir && coneHalf < Math.PI * 0.95) {
                const [rx, ry, rz] = sampleConeDir(dnx, dny, dnz, (nextVfxRand() * 2 - 1) * coneHalf, angle);
                p.vx = rx * spd * 1.35;
                p.vy = ry * spd * 1.35;
                p.vz = rz * spd * 1.35;
            }
            else {
                p.vx = Math.cos(angle) * spd + dirBias[0] * baseSpeed;
                p.vy = Math.sin(angle) * spd + dirBias[1] * baseSpeed;
                p.vz = (nextVfxRand() - 0.35) * spd * 0.45 + dirBias[2] * baseSpeed;
            }
            p.gravity = gravityMul * unit * (isCoreBlotch ? 14 : 32);
            p.drag = kind === 'smoke' || burstOptions.shape === 'puff' ? 3.8 : isLiquidSplash ? 2.6 : 2.2;
            const sz = unit * (isCoreBlotch ? 1.15 + nextVfxRand() * 0.45 : isMistDrop ? 0.38 + nextVfxRand() * 0.34 : 0.76 + nextVfxRand() * 0.64);
            const isPuff = burstOptions.shape === 'puff' || (!burstOptions.shape && kind === 'smoke');
            p.size0 = isPuff ? sz * 0.9 : sz;
            p.size1 = isPuff ? sz * 2.1 : isLiquidSplash ? sz * 0.28 : sz * 0.18;
            p.stretch = burstOptions.stretch !== undefined ? Math.max(1, burstOptions.stretch) : isCoreBlotch ? 1.12 + nextVfxRand() * 0.25 : isLiquidSplash ? 1.55 + nextVfxRand() * 0.65 : 1;
            p.spin = (nextVfxRand() - 0.5) * 8;
            p.alpha0 = isPuff ? 0.72 : isCoreBlotch ? 0.92 : 0.98;
            const chosenShape = (_k = burstOptions.shape) !== null && _k !== void 0 ? _k : (isCoreBlotch || kind === 'smoke' ? 'puff' : kind === 'sparkle' ? (i % 3 !== 2 ? 'star' : 'droplet') : kind === 'impact' ? (i % 2 === 0 ? 'star' : 'droplet') : 'droplet');
            p.mat.map = texSet[chosenShape];
            p.mat.color.setHex(isLiquidSplash ? (i % 4 === 0 ? secondaryHex : i % 3 === 1 ? deepPulpHex : primaryHex) : (i % 3 === 0 ? secondaryHex : primaryHex));
            p.mat.blending = burstOptions.blending === 'additive' || (burstOptions.blending === undefined && chosenShape === 'star') ? THREE.AdditiveBlending : THREE.NormalBlending;
            p.mat.opacity = p.alpha0;
            p.mat.rotation = p.stretch > 1.02 ? Math.atan2(p.vy, p.vx) : angle;
            p.mat.needsUpdate = true;
            const spawnOffset = unit * (0.42 + nextVfxRand() * 0.28), vLen = Math.hypot(p.vx, p.vy, p.vz) || 1;
            p.sprite.position.set(bx + (p.vx / vLen) * spawnOffset, by + (p.vy / vLen) * spawnOffset, bz + (p.vz / vLen) * spawnOffset);
            p.sprite.scale.set(p.size0 * p.stretch, p.size0, 1);
            p.sprite.visible = true;
        }
        const shakeAmt = (_l = burstOptions.shake) !== null && _l !== void 0 ? _l : (kind === 'impact' ? 0.16 : 0);
        if (shakeAmt > 0) {
            shake(shakeAmt, 0.22);
        }
    };
    const trail = (targetOrOptions, maybeOptions) => {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u;
        const isTargetObj = Boolean(targetOrOptions && typeof targetOrOptions === 'object' && ('isObject3D' in targetOrOptions || 'position' in targetOrOptions));
        const opts = isTargetObj ? { ...maybeOptions, target: targetOrOptions } : ((_a = targetOrOptions) !== null && _a !== void 0 ? _a : {});
        const maxPts = Math.max(6, Math.min(28, Math.round((_b = opts.maxPoints) !== null && _b !== void 0 ? _b : 16)));
        const duration = Math.max(0.08, Math.min(1.2, (_c = opts.duration) !== null && _c !== void 0 ? _c : 0.26));
        const baseWidth = Math.max(0.008, (_d = opts.width) !== null && _d !== void 0 ? _d : 0.22);
        const offset = [(_f = (_e = opts.offset) === null || _e === void 0 ? void 0 : _e[0]) !== null && _f !== void 0 ? _f : 0, (_h = (_g = opts.offset) === null || _g === void 0 ? void 0 : _g[1]) !== null && _h !== void 0 ? _h : 0, (_k = (_j = opts.offset) === null || _j === void 0 ? void 0 : _j[2]) !== null && _k !== void 0 ? _k : 0];
        const ddx = (_m = (_l = opts.direction) === null || _l === void 0 ? void 0 : _l[0]) !== null && _m !== void 0 ? _m : 0, ddy = (_p = (_o = opts.direction) === null || _o === void 0 ? void 0 : _o[1]) !== null && _p !== void 0 ? _p : 1, ddz = (_r = (_q = opts.direction) === null || _q === void 0 ? void 0 : _q[2]) !== null && _r !== void 0 ? _r : 0;
        const ddLen = Math.hypot(ddx, ddy, ddz) || 1;
        const dirNorm = [ddx / ddLen, ddy / ddLen, ddz / ddLen];
        const root = new THREE.Group();
        root.name = (_s = opts.name) !== null && _s !== void 0 ? _s : '_agame_trail';
        scene.add(root);
        const posArr = new Float32Array(maxPts * 6), colArr = new Float32Array(maxPts * 6), uvArr = new Float32Array(maxPts * 4);
        const indices = [];
        for (let i = 0; i < maxPts - 1; i += 1) {
            const v = i * 2;
            indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        }
        const geo = new THREE.BufferGeometry();
        const posAttr = new THREE.BufferAttribute(posArr, 3), colAttr = new THREE.BufferAttribute(colArr, 3), uvAttr = new THREE.BufferAttribute(uvArr, 2);
        geo.setAttribute('position', posAttr);
        geo.setAttribute('color', colAttr);
        geo.setAttribute('uv', uvAttr);
        geo.setIndex(indices);
        const mat = new THREE.MeshBasicMaterial({
            map: getVfxTextures().trail, color: (0, exports.configColor)(opts.color, 0xffae3c), vertexColors: true,
            transparent: true, opacity: (_t = opts.opacity) !== null && _t !== void 0 ? _t : 0.92, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = `${root.name}_ribbon`;
        mesh.frustumCulled = false;
        mesh.renderOrder = 992;
        root.add(mesh);
        const pts = [];
        let isActive = (_u = opts.active) !== null && _u !== void 0 ? _u : true, wasVisible = Boolean(isActive && root.visible), sparkleAccum = 0, disposed = false;
        const recordHead = (wx, wy, wz) => {
            if (pts.length === 0) {
                const tailLen = baseWidth * 1.65;
                pts.push({ x: wx, y: wy, z: wz, age: 0 }, { x: wx + dirNorm[0] * tailLen, y: wy + dirNorm[1] * tailLen, z: wz + dirNorm[2] * tailLen, age: duration * 0.45 });
                return;
            }
            if (pts.length === 1 || Math.hypot(wx - pts[0].x, wy - pts[0].y, wz - pts[0].z) >= baseWidth * 0.16) {
                pts.unshift({ x: wx, y: wy, z: wz, age: 0 });
                if (pts.length > maxPts) {
                    pts.length = maxPts;
                }
            }
            else {
                pts[0].x = wx;
                pts[0].y = wy;
                pts[0].z = wz;
                pts[0].age = 0;
            }
        };
        const syncGeometry = () => {
            const k = pts.length;
            if (k < 2 || !root.visible || !isActive) {
                mesh.visible = false;
                return;
            }
            mesh.visible = true;
            const rx = root.position.x, ry = root.position.y, rz = root.position.z, halfW = baseWidth * 0.5;
            for (let i = 0; i < maxPts; i += 1) {
                const idx = Math.min(i, k - 1), pt = pts[idx], prev = pts[Math.max(0, idx - 1)], next = pts[Math.min(k - 1, idx + 1)];
                let tx = prev.x - next.x, ty = prev.y - next.y, tz = prev.z - next.z;
                const tLen = Math.hypot(tx, ty, tz);
                if (tLen > 1e-5) {
                    tx /= tLen;
                    ty /= tLen;
                    tz /= tLen;
                }
                else {
                    tx = -dirNorm[0];
                    ty = -dirNorm[1];
                    tz = -dirNorm[2];
                }
                const cx = lastCamPos.x - pt.x, cy = lastCamPos.y - pt.y, cz = lastCamPos.z - pt.z;
                let sx = ty * cz - tz * cy, sy = tz * cx - tx * cz, sz = tx * cy - ty * cx;
                const sLen = Math.hypot(sx, sy, sz);
                if (sLen > 1e-5) {
                    sx /= sLen;
                    sy /= sLen;
                    sz /= sLen;
                }
                else {
                    sx = 1;
                    sy = 0;
                    sz = 0;
                }
                const u = k > 1 ? idx / (k - 1) : 0;
                const fade = i >= k ? 0 : Math.max(0, 1 - Math.max(u * 0.82, Math.min(1, pt.age / duration)));
                const w = halfW * (idx === 0 ? 0.78 : 1.0) * Math.pow(fade, 0.78);
                const vOff = i * 6, uOff = i * 4, cFade = Math.pow(fade, 0.65);
                posArr[vOff] = pt.x - rx - sx * w;
                posArr[vOff + 1] = pt.y - ry - sy * w;
                posArr[vOff + 2] = pt.z - rz - sz * w;
                posArr[vOff + 3] = pt.x - rx + sx * w;
                posArr[vOff + 4] = pt.y - ry + sy * w;
                posArr[vOff + 5] = pt.z - rz + sz * w;
                const rCol = Math.min(1, (1.0 - u * 0.12) * cFade), gCol = Math.min(1, (1.0 - u * 0.18) * cFade), bCol = Math.min(1, (1.0 - u * 0.25) * cFade);
                colArr[vOff] = rCol;
                colArr[vOff + 1] = gCol;
                colArr[vOff + 2] = bCol;
                colArr[vOff + 3] = rCol;
                colArr[vOff + 4] = gCol;
                colArr[vOff + 5] = bCol;
                uvArr[uOff] = 0;
                uvArr[uOff + 1] = u;
                uvArr[uOff + 2] = 1;
                uvArr[uOff + 3] = u;
            }
            posAttr.needsUpdate = true;
            colAttr.needsUpdate = true;
            uvAttr.needsUpdate = true;
        };
        const internal = {
            step: (dt) => {
                var _a, _b, _c, _d, _e, _f;
                if (disposed) {
                    return;
                }
                const nowVis = Boolean(isActive && root.visible);
                if (nowVis && !wasVisible) {
                    pts.length = 0;
                }
                wasVisible = nowVis;
                for (let i = pts.length - 1; i >= 0; i -= 1) {
                    pts[i].age += dt;
                    if (pts[i].age >= duration) {
                        pts.splice(i, 1);
                    }
                }
                if (nowVis) {
                    let hx = Number.NaN, hy = Number.NaN, hz = Number.NaN;
                    if (opts.target) {
                        [hx, hy, hz] = resolveBurstPosition(opts.target);
                        hx += offset[0];
                        hy += offset[1];
                        hz += offset[2];
                    }
                    else if (Math.abs(root.position.x) + Math.abs(root.position.y) + Math.abs(root.position.z) > 1e-5) {
                        hx = root.position.x + offset[0];
                        hy = root.position.y + offset[1];
                        hz = root.position.z + offset[2];
                    }
                    if (Number.isFinite(hx)) {
                        const prevX = (_b = (_a = pts[0]) === null || _a === void 0 ? void 0 : _a.x) !== null && _b !== void 0 ? _b : hx, prevY = (_d = (_c = pts[0]) === null || _c === void 0 ? void 0 : _c.y) !== null && _d !== void 0 ? _d : hy, prevZ = (_f = (_e = pts[0]) === null || _e === void 0 ? void 0 : _e.z) !== null && _f !== void 0 ? _f : hz;
                        recordHead(hx, hy, hz);
                        if (opts.sparkles !== false && Math.hypot(hx - prevX, hy - prevY, hz - prevZ) > baseWidth * 0.05) {
                            sparkleAccum += dt;
                            if (sparkleAccum >= 0.045) {
                                sparkleAccum = 0;
                                if (vfxGroup.parent !== scene) {
                                    scene.add(vfxGroup);
                                }
                                const sp = acquireVfxParticle();
                                sp.active = true;
                                sp.isRing = false;
                                sp.age = 0;
                                sp.life = duration * 0.85;
                                sp.vx = (nextVfxRand() - 0.5) * baseWidth * 2.2;
                                sp.vy = dirNorm[1] * baseWidth * 2.5 + (nextVfxRand() - 0.5) * baseWidth * 1.5;
                                sp.vz = (nextVfxRand() - 0.5) * baseWidth * 1.5;
                                sp.gravity = 0;
                                sp.drag = 3.0;
                                sp.size0 = baseWidth * (0.36 + nextVfxRand() * 0.28);
                                sp.size1 = sp.size0 * 0.15;
                                sp.stretch = 1;
                                sp.spin = (nextVfxRand() - 0.5) * 6;
                                sp.alpha0 = 0.88;
                                sp.mat.map = getVfxTextures().star;
                                sp.mat.color.copy(mat.color);
                                sp.mat.blending = THREE.AdditiveBlending;
                                sp.mat.opacity = sp.alpha0;
                                sp.mat.needsUpdate = true;
                                sp.sprite.position.set(hx + (nextVfxRand() - 0.5) * baseWidth * 0.45, hy + (nextVfxRand() - 0.5) * baseWidth * 0.45, hz);
                                sp.sprite.scale.set(sp.size0, sp.size0, 1);
                                sp.sprite.visible = true;
                            }
                        }
                    }
                }
                syncGeometry();
            },
            clear: () => { pts.length = 0; mesh.visible = false; },
            dispose: () => {
                var _a;
                if (disposed) {
                    return;
                }
                disposed = true;
                activeTrails.delete(internal);
                pts.length = 0;
                (_a = root.parent) === null || _a === void 0 ? void 0 : _a.remove(root);
                geo.dispose();
                mat.dispose();
            },
        };
        activeTrails.add(internal);
        const setActiveFlag = (active) => {
            const next = Boolean(active);
            if (next && (!isActive || !root.visible)) {
                pts.length = 0;
            }
            isActive = next;
            root.visible = next;
            if (!next) {
                mesh.visible = false;
            }
        };
        return {
            root, mesh, material: mat,
            get visible() { return Boolean(isActive && root.visible); },
            set visible(v) { setActiveFlag(v); },
            get position() { return root.position; },
            setActive: setActiveFlag,
            push: (x, y, z = 0) => {
                if (disposed) {
                    return;
                }
                if (!isActive || !root.visible) {
                    isActive = true;
                    root.visible = true;
                    wasVisible = true;
                }
                recordHead(x + offset[0], y + offset[1], z + offset[2]);
                syncGeometry();
            },
            setColor: (colorVal) => { mat.color.setHex((0, exports.configColor)(colorVal, 0xffae3c)); },
            clear: () => internal.clear(),
            dispose: () => internal.dispose(),
        };
    };
    const activePieceEmitters = new Set();
    const emitterMeasureBox = new THREE.Box3(), emitterMeasureSize = new THREE.Vector3();
    const emitterUpAxis = new THREE.Vector3(0, 1, 0), emitterVelDir = new THREE.Vector3();
    const emitter = (buildPiece, defaults = {}) => {
        const poolGroup = new THREE.Group();
        poolGroup.name = '_agame_piece_emitter';
        const items = [];
        let cursor = 0, emitterDisposed = false;
        const acquireItem = () => {
            for (let i = 0; i < items.length; i += 1) {
                const cand = items[(cursor + i) % items.length];
                if (!cand.active) {
                    cursor = (cursor + i + 1) % items.length;
                    return cand;
                }
            }
            if (items.length < 24) {
                const rawNode = buildPiece(), mats = [], baseColors = [];
                rawNode.traverse(child => {
                    var _a;
                    const mesh = child;
                    if (!mesh.isMesh || !mesh.material) {
                        return;
                    }
                    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(m => m.clone()) : mesh.material.clone();
                    // Material.clone drops shader callbacks; restore baked lighting before retaining pool materials.
                    modelRuntime.attachBakedLight(mesh);
                    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
                        const c = material;
                        mats.push(c);
                        baseColors.push(typeof ((_a = c.color) === null || _a === void 0 ? void 0 : _a.getHex) === 'function' ? c.color.getHex() : 0xffffff);
                    }
                });
                rawNode.visible = false;
                poolGroup.add(rawNode);
                const created = {
                    node: rawNode, mats, baseColors, active: false, age: 0, life: 0.45,
                    vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, gravity: 9.8, drag: 1.8, s0: 1, s1: 0.15, align: false,
                };
                items.push(created);
                cursor = items.length % 24;
                return created;
            }
            const fallback = items[cursor % items.length];
            cursor = (cursor + 1) % items.length;
            return fallback;
        };
        const internal = {
            step(dt) {
                for (const it of items) {
                    if (!it.active) {
                        continue;
                    }
                    it.age += dt;
                    if (it.age >= it.life) {
                        it.active = false;
                        it.node.visible = false;
                        continue;
                    }
                    const t = it.age / it.life, dampK = Math.exp(-it.drag * dt);
                    it.vx *= dampK;
                    it.vz *= dampK;
                    it.vy = it.vy * dampK - it.gravity * dt;
                    it.node.position.set(it.node.position.x + it.vx * dt, it.node.position.y + it.vy * dt, it.node.position.z + it.vz * dt);
                    if (it.align) {
                        const vLen = Math.hypot(it.vx, it.vy, it.vz);
                        if (vLen > 1e-4) {
                            it.node.quaternion.setFromUnitVectors(emitterUpAxis, emitterVelDir.set(it.vx / vLen, it.vy / vLen, it.vz / vLen));
                        }
                    }
                    else {
                        it.node.rotation.set(it.node.rotation.x + it.rx * dt, it.node.rotation.y + it.ry * dt, it.node.rotation.z + it.rz * dt);
                    }
                    it.node.scale.setScalar(Math.max(1e-3, it.s0 + (it.s1 - it.s0) * (t * t)));
                }
            },
            clear() { for (const it of items) {
                it.active = false;
                it.node.visible = false;
            } },
            dispose() {
                var _a;
                emitterDisposed = true;
                internal.clear();
                activePieceEmitters.delete(internal);
                (_a = poolGroup.parent) === null || _a === void 0 ? void 0 : _a.remove(poolGroup);
                const seenGeos = new Set();
                for (const it of items) {
                    for (const m of it.mats) {
                        m.dispose();
                    }
                    it.node.traverse(child => {
                        const mesh = child;
                        if (mesh.isMesh && mesh.geometry && !seenGeos.has(mesh.geometry)) {
                            seenGeos.add(mesh.geometry);
                            mesh.geometry.dispose();
                        }
                    });
                }
                items.length = 0;
            },
        };
        activePieceEmitters.add(internal);
        return {
            emit(at, opts = {}) {
                var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z;
                if (emitterDisposed) {
                    return;
                }
                if (poolGroup.parent !== scene) {
                    scene.add(poolGroup);
                }
                const [bx, by, bz] = resolveBurstPosition(at);
                const dirOpt = (_a = opts.dir) !== null && _a !== void 0 ? _a : defaults.dir;
                const hasDir = Boolean(dirOpt && Math.hypot(dirOpt[0], dirOpt[1], dirOpt[2]) > 1e-4);
                const rawDir = hasDir && dirOpt ? dirOpt : [0, 1, 0];
                const dLen = Math.hypot(rawDir[0], rawDir[1], rawDir[2]) || 1;
                const dnx = rawDir[0] / dLen, dny = rawDir[1] / dLen, dnz = rawDir[2] / dLen;
                const cone = (_c = (_b = opts.spread) !== null && _b !== void 0 ? _b : defaults.spread) !== null && _c !== void 0 ? _c : (hasDir ? 0.72 : Math.PI * 0.85);
                const count = Math.max(2, Math.min(18, Math.round((_e = (_d = opts.count) !== null && _d !== void 0 ? _d : defaults.count) !== null && _e !== void 0 ? _e : 8)));
                const camDist = Math.max(0.4, Math.hypot(lastCamPos.x - bx, lastCamPos.y - by, lastCamPos.z - bz));
                const baseSpeed = (_g = (_f = opts.speed) !== null && _f !== void 0 ? _f : defaults.speed) !== null && _g !== void 0 ? _g : camDist * 0.55;
                const life = Math.max(0.16, Math.min(1.1, (_j = (_h = opts.duration) !== null && _h !== void 0 ? _h : defaults.duration) !== null && _j !== void 0 ? _j : 0.44));
                const grav = (_l = (_k = opts.gravity) !== null && _k !== void 0 ? _k : defaults.gravity) !== null && _l !== void 0 ? _l : camDist * 1.45, drag = (_o = (_m = opts.drag) !== null && _m !== void 0 ? _m : defaults.drag) !== null && _o !== void 0 ? _o : 1.8;
                const spinAmp = (_q = (_p = opts.spin) !== null && _p !== void 0 ? _p : defaults.spin) !== null && _q !== void 0 ? _q : 9.5;
                const s0 = (_s = (_r = opts.scaleFrom) !== null && _r !== void 0 ? _r : defaults.scaleFrom) !== null && _s !== void 0 ? _s : 1, s1 = (_u = (_t = opts.scaleTo) !== null && _t !== void 0 ? _t : defaults.scaleTo) !== null && _u !== void 0 ? _u : 0.16;
                const align = (_w = (_v = opts.alignToVelocity) !== null && _v !== void 0 ? _v : defaults.alignToVelocity) !== null && _w !== void 0 ? _w : false;
                const tintVal = (_x = opts.color) !== null && _x !== void 0 ? _x : defaults.color, hasTint = tintVal !== undefined;
                const tintHex = hasTint ? (0, exports.configColor)(tintVal, 0xffffff) : 0xffffff;
                let autoClearance = camDist * 0.028;
                const maybeObj = at;
                if ((maybeObj === null || maybeObj === void 0 ? void 0 : maybeObj.isObject3D) && opts.spawnOffset === undefined && defaults.spawnOffset === undefined) {
                    emitterMeasureBox.setFromObject(maybeObj);
                    if (!emitterMeasureBox.isEmpty()) {
                        emitterMeasureBox.getSize(emitterMeasureSize);
                        autoClearance = Math.max(autoClearance, Math.min(emitterMeasureSize.x, emitterMeasureSize.y, emitterMeasureSize.z) * 0.42);
                    }
                }
                const clearance = (_z = (_y = opts.spawnOffset) !== null && _y !== void 0 ? _y : defaults.spawnOffset) !== null && _z !== void 0 ? _z : autoClearance;
                for (let i = 0; i < count; i += 1) {
                    const it = acquireItem();
                    const phi = (i / count) * Math.PI * 2 + (nextVfxRand() - 0.5) * 0.55;
                    const [rx, ry, rz] = sampleConeDir(dnx, dny, dnz, (0.22 + nextVfxRand() * 0.78) * cone, phi);
                    const spd = baseSpeed * (0.68 + nextVfxRand() * 0.64);
                    it.active = true;
                    it.age = 0;
                    it.life = life * (0.82 + nextVfxRand() * 0.34);
                    it.vx = rx * spd;
                    it.vy = ry * spd;
                    it.vz = rz * spd;
                    it.rx = (nextVfxRand() - 0.5) * 2 * spinAmp;
                    it.ry = (nextVfxRand() - 0.5) * 2 * spinAmp;
                    it.rz = (nextVfxRand() - 0.5) * 2 * spinAmp;
                    it.gravity = grav;
                    it.drag = drag;
                    it.s0 = s0 * (0.82 + nextVfxRand() * 0.36);
                    it.s1 = s1;
                    it.align = align;
                    for (let mIdx = 0; mIdx < it.mats.length; mIdx += 1) {
                        const m = it.mats[mIdx];
                        if (m.color) {
                            m.color.setHex(hasTint ? tintHex : it.baseColors[mIdx]);
                        }
                    }
                    const startOff = clearance * (0.85 + nextVfxRand() * 0.3);
                    it.node.position.set(bx + rx * startOff, by + ry * startOff, bz + rz * startOff);
                    if (align) {
                        it.node.quaternion.setFromUnitVectors(emitterUpAxis, emitterVelDir.set(rx, ry, rz));
                    }
                    else {
                        it.node.rotation.set(nextVfxRand() * 6.28, nextVfxRand() * 6.28, nextVfxRand() * 6.28);
                    }
                    it.node.scale.setScalar(it.s0);
                    it.node.visible = true;
                }
            },
            clear: () => internal.clear(),
            dispose: () => internal.dispose(),
        };
    };
    const activeFlashes = new Map();
    const isolatedFlashMeshes = new WeakSet();
    const flashScratchColor = new THREE.Color(), flashBaseColor = new THREE.Color();
    const restoreFlashState = (st) => {
        st.target.scale.set(st.sx0, st.sy0, st.sz0);
        for (const mb of st.mats) {
            if (mb.hasEmissive && mb.mat.emissive) {
                mb.mat.emissive.setHex(mb.emissiveHex);
                mb.mat.emissiveIntensity = mb.emissiveIntensity;
            }
            else if (mb.mat.color) {
                flashBaseColor.setHex(mb.colorHex);
                mb.mat.color.setRGB(flashBaseColor.r, flashBaseColor.g, flashBaseColor.b);
            }
        }
    };
    const flash = (target, flashOptions = {}) => {
        var _a, _b, _c, _d, _e, _f;
        if (!target || !target.scale) {
            return;
        }
        const prev = activeFlashes.get(target);
        if (prev) {
            restoreFlashState(prev);
            activeFlashes.delete(target);
        }
        const mats = [];
        target.traverse(child => {
            const mesh = child;
            if (!mesh.isMesh || !mesh.material) {
                return;
            }
            if (!isolatedFlashMeshes.has(mesh)) {
                mesh.material = Array.isArray(mesh.material) ? mesh.material.map(m => m.clone()) : mesh.material.clone();
                modelRuntime.attachBakedLight(mesh);
                isolatedFlashMeshes.add(mesh);
            }
            for (const rawMat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
                const m = rawMat, hasEmissive = Boolean(m.emissive && typeof m.emissive.getHex === 'function');
                mats.push({
                    mat: m, hasEmissive,
                    emissiveHex: hasEmissive && m.emissive ? m.emissive.getHex() : 0x000000,
                    emissiveIntensity: typeof m.emissiveIntensity === 'number' ? m.emissiveIntensity : 1,
                    colorHex: m.color && typeof m.color.getHex === 'function' ? m.color.getHex() : 0xffffff,
                });
            }
        });
        const fallbackHex = (_b = (_a = mats[0]) === null || _a === void 0 ? void 0 : _a.colorHex) !== null && _b !== void 0 ? _b : 0xffffff;
        activeFlashes.set(target, {
            target, mats, sx0: target.scale.x || 1, sy0: target.scale.y || 1, sz0: target.scale.z || 1,
            flashHex: flashOptions.color !== undefined ? (0, exports.configColor)(flashOptions.color, fallbackHex) : fallbackHex,
            peakEmissive: Math.max(0, Math.min(2.5, (_c = flashOptions.emissive) !== null && _c !== void 0 ? _c : 0.75)),
            squash: (_d = flashOptions.squash) !== null && _d !== void 0 ? _d : null, amount: Math.max(0, Math.min(0.45, (_e = flashOptions.amount) !== null && _e !== void 0 ? _e : 0.18)),
            duration: Math.max(0.08, Math.min(1.2, (_f = flashOptions.duration) !== null && _f !== void 0 ? _f : 0.28)), age: 0,
        });
    };
    const activeAnims = new Set();
    const animate = (duration, onStep, onRestore) => {
        const task = { duration: Math.max(0.05, Math.min(4.0, duration)), age: 0, onStep, onRestore, cancelled: false };
        activeAnims.add(task);
        onStep(0, 0);
        return {
            cancel(restore = true) {
                var _a;
                if (task.cancelled) {
                    return;
                }
                task.cancelled = true;
                activeAnims.delete(task);
                if (restore) {
                    (_a = task.onRestore) === null || _a === void 0 ? void 0 : _a.call(task);
                }
            },
        };
    };
    const clearEffects = () => {
        var _a;
        for (const p of vfxPool) {
            p.active = false;
            p.sprite.visible = false;
        }
        for (const [, state] of activePulses) {
            state.target.scale.set(state.sx0, state.sy0, state.sz0);
        }
        activePulses.clear();
        for (const [, st] of activeFlashes) {
            restoreFlashState(st);
        }
        activeFlashes.clear();
        for (const em of activePieceEmitters) {
            em.clear();
        }
        for (const task of Array.from(activeAnims)) {
            task.cancelled = true;
            (_a = task.onRestore) === null || _a === void 0 ? void 0 : _a.call(task);
        }
        activeAnims.clear();
        for (const t of activeTrails) {
            t.clear();
        }
        shakeState.intensity = 0;
        shakeState.duration = 0;
        shakeState.age = 0;
    };
    const stepEffects = (dt) => {
        var _a;
        for (const p of vfxPool) {
            if (!p.active) {
                continue;
            }
            p.age += dt;
            if (p.age >= p.life) {
                p.active = false;
                p.sprite.visible = false;
                continue;
            }
            const t = p.age / p.life;
            if (p.isRing) {
                const s = p.size0 + (p.size1 - p.size0) * (1 - Math.pow(1 - t, 2.4));
                p.sprite.scale.set(s, s, 1);
                p.mat.opacity = p.alpha0 * (1 - t) * (1 - t);
            }
            else {
                const dampFactor = Math.exp(-p.drag * dt);
                p.vx *= dampFactor;
                p.vz *= dampFactor;
                p.vy = p.vy * dampFactor - p.gravity * dt;
                p.sprite.position.set(p.sprite.position.x + p.vx * dt, p.sprite.position.y + p.vy * dt, p.sprite.position.z + p.vz * dt);
                const s = p.size0 + (p.size1 - p.size0) * (t * t);
                if (p.stretch > 1.02) {
                    p.mat.rotation = Math.atan2(p.vy, p.vx);
                    p.sprite.scale.set(s * p.stretch, s, 1);
                }
                else {
                    p.mat.rotation += p.spin * dt;
                    p.sprite.scale.set(s, s, 1);
                }
                p.mat.opacity = p.alpha0 * (1 - Math.pow(t, 1.6));
            }
        }
        for (const [obj, st] of activePulses) {
            st.age += dt;
            if (st.age >= st.duration) {
                obj.scale.set(st.sx0, st.sy0, st.sz0);
                activePulses.delete(obj);
                continue;
            }
            const p = st.age / st.duration, k = st.intensity * Math.sin(p * Math.PI * 2) * (1 - p);
            obj.scale.set(st.sx0 * (1 + k), st.sy0 * (1 - k * 0.72), st.sz0 * (1 + k));
        }
        for (const [obj, st] of activeFlashes) {
            st.age += dt;
            if (st.age >= st.duration) {
                restoreFlashState(st);
                activeFlashes.delete(obj);
                continue;
            }
            const p = st.age / st.duration, w = Math.sin(Math.min(1, p * 2.6) * (Math.PI * 0.5)) * Math.pow(1 - p, 1.35);
            flashScratchColor.setHex(st.flashHex);
            for (const mb of st.mats) {
                if (mb.hasEmissive && mb.mat.emissive) {
                    flashBaseColor.setHex(mb.emissiveHex).lerp(flashScratchColor, w);
                    mb.mat.emissive.setRGB(flashBaseColor.r, flashBaseColor.g, flashBaseColor.b);
                    mb.mat.emissiveIntensity = mb.emissiveIntensity + st.peakEmissive * w;
                }
                else if (mb.mat.color) {
                    flashBaseColor.setHex(mb.colorHex).lerp(flashScratchColor, w * 0.75);
                    mb.mat.color.setRGB(flashBaseColor.r, flashBaseColor.g, flashBaseColor.b);
                }
            }
            if (st.squash) {
                const ax = Math.abs(st.squash[0]), ay = Math.abs(st.squash[1]), az = Math.abs(st.squash[2]), aSum = ax + ay + az || 1;
                const osc = st.amount * Math.sin(p * Math.PI * 2) * (1 - p);
                obj.scale.set(st.sx0 * (1 - osc * (ax / aSum) + osc * 0.5 * ((ay + az) / aSum)), st.sy0 * (1 - osc * (ay / aSum) + osc * 0.5 * ((ax + az) / aSum)), st.sz0 * (1 - osc * (az / aSum) + osc * 0.5 * ((ax + ay) / aSum)));
            }
        }
        for (const em of activePieceEmitters) {
            em.step(dt);
        }
        for (const task of Array.from(activeAnims)) {
            if (task.cancelled) {
                continue;
            }
            task.age += dt;
            if (task.age >= task.duration) {
                task.cancelled = true;
                activeAnims.delete(task);
                task.onStep(1, 1);
                (_a = task.onRestore) === null || _a === void 0 ? void 0 : _a.call(task);
                continue;
            }
            const t = task.age / task.duration;
            task.onStep(t, 1 - Math.pow(1 - t, 2.4));
        }
        for (const t of activeTrails) {
            t.step(dt);
        }
    };
    const activeOutlines = new Set();
    let outlinePipeline = null;
    const ensureOutlinePipeline = (w, h) => {
        var _a;
        if (!((_a = renderer.getContext) === null || _a === void 0 ? void 0 : _a.call(renderer))) {
            return null;
        }
        const rtW = Math.max(64, Math.min(720, Math.round(w * 0.5)));
        const rtH = Math.max(64, Math.min(1280, Math.round(h * 0.5)));
        if (!outlinePipeline) {
            const ShaderMat = THREE.ShaderMaterial;
            if (!ShaderMat) {
                return null;
            }
            const rt = new THREE.WebGLRenderTarget(rtW, rtH, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false });
            const maskScene = new THREE.Scene();
            const maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
            maskScene.overrideMaterial = maskMat;
            const quadScene = new THREE.Scene();
            const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
            const quadGeo = new THREE.PlaneGeometry(2, 2);
            const quadMat = new ShaderMat({
                uniforms: {
                    tMask: { value: rt.texture },
                    uTexel: { value: new THREE.Vector2(1 / rtW, 1 / rtH) },
                    uColor: { value: new THREE.Color(0xffffff) },
                    uOpacity: { value: 1 },
                    uRadius: { value: 2.5 },
                },
                vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
                fragmentShader: [
                    'uniform sampler2D tMask; uniform vec2 uTexel; uniform vec3 uColor; uniform float uOpacity; uniform float uRadius; varying vec2 vUv;',
                    'void main(){',
                    '  if (texture2D(tMask, vUv).a > 0.5) discard;',
                    '  float e = 0.0;',
                    '  for (int i = 0; i < 12; i++) {',
                    '    float a = float(i) * 0.52359877; vec2 d = vec2(cos(a), sin(a));',
                    '    e = max(e, texture2D(tMask, vUv + d * uTexel * uRadius).a);',
                    '    e = max(e, texture2D(tMask, vUv + d * uTexel * (uRadius * 0.55)).a);',
                    '  }',
                    '  float alpha = smoothstep(0.15, 0.75, e) * uOpacity;',
                    '  if (alpha < 0.01) discard;',
                    '  gl_FragColor = vec4(uColor, alpha);',
                    '}',
                ].join('\n'),
                transparent: true,
                depthTest: false,
                depthWrite: false,
            });
            quadScene.add(new THREE.Mesh(quadGeo, quadMat));
            outlinePipeline = {
                rt, rtW, rtH, maskScene, maskMat, quadScene, quadCam, quadGeo, quadMat,
                bufVec: new THREE.Vector2(), clearCol: new THREE.Color(),
                scratchPos: new THREE.Vector3(), scratchQuat: new THREE.Quaternion(), scratchScale: new THREE.Vector3(),
            };
        }
        else if (outlinePipeline.rtW !== rtW || outlinePipeline.rtH !== rtH) {
            outlinePipeline.rtW = rtW;
            outlinePipeline.rtH = rtH;
            outlinePipeline.rt.setSize(rtW, rtH);
            outlinePipeline.quadMat.uniforms.uTexel.value.set(1 / rtW, 1 / rtH);
        }
        return outlinePipeline;
    };
    const renderOutlines = (targetCamera) => {
        var _a, _b, _c, _d, _e;
        if (activeOutlines.size === 0 || !((_a = renderer.getContext) === null || _a === void 0 ? void 0 : _a.call(renderer))) {
            return;
        }
        let hasVisible = false;
        for (const item of activeOutlines) {
            if (!item.disposed && item.visible && item.target) {
                hasVisible = true;
                break;
            }
        }
        if (!hasVisible) {
            return;
        }
        const buf = renderer.getDrawingBufferSize(new THREE.Vector2());
        const pipe = ensureOutlinePipeline(buf.x || 720, buf.y || 1280);
        if (!pipe) {
            return;
        }
        const prevRt = (_c = (_b = renderer.getRenderTarget) === null || _b === void 0 ? void 0 : _b.call(renderer)) !== null && _c !== void 0 ? _c : null;
        const prevAutoClear = renderer.autoClear;
        const prevClearAlpha = typeof renderer.getClearAlpha === 'function' ? renderer.getClearAlpha() : 1;
        (_d = renderer.getClearColor) === null || _d === void 0 ? void 0 : _d.call(renderer, pipe.clearCol);
        for (const item of activeOutlines) {
            const obj = item.target;
            if (item.disposed || !item.visible || !obj) {
                continue;
            }
            const prevParent = obj.parent;
            const prevVis = obj.visible;
            pipe.scratchPos.copy(obj.position);
            pipe.scratchQuat.copy(obj.quaternion);
            pipe.scratchScale.copy(obj.scale);
            if (prevParent && prevParent !== scene) {
                (_e = obj.updateMatrixWorld) === null || _e === void 0 ? void 0 : _e.call(obj, true);
                obj.matrixWorld.decompose(obj.position, obj.quaternion, obj.scale);
            }
            pipe.maskScene.add(obj);
            obj.visible = true;
            try {
                renderer.setRenderTarget(pipe.rt);
                renderer.autoClear = true;
                renderer.setClearColor(0x000000, 0);
                renderer.clear();
                rawRender(pipe.maskScene, targetCamera);
                renderer.setRenderTarget(prevRt);
                renderer.setClearColor(pipe.clearCol.getHex(), prevClearAlpha);
                renderer.autoClear = false;
                pipe.quadMat.uniforms.uColor.value.setHex(item.colorHex);
                pipe.quadMat.uniforms.uOpacity.value = item.opacity;
                pipe.quadMat.uniforms.uRadius.value = Math.max(1, item.width * (pipe.rtW / Math.max(1, buf.x || 720)) * (buf.x / 720));
                rawRender(pipe.quadScene, pipe.quadCam);
            }
            finally {
                obj.visible = prevVis;
                obj.position.copy(pipe.scratchPos);
                obj.quaternion.copy(pipe.scratchQuat);
                obj.scale.copy(pipe.scratchScale);
                if (prevParent) {
                    prevParent.add(obj);
                }
                else {
                    pipe.maskScene.remove(obj);
                }
                renderer.setRenderTarget(prevRt);
                renderer.setClearColor(pipe.clearCol.getHex(), prevClearAlpha);
                renderer.autoClear = prevAutoClear;
            }
        }
    };
    const outline = (target, outlineOptions = {}) => {
        var _a, _b, _c;
        const internal = {
            target: target !== null && target !== void 0 ? target : null,
            colorHex: outlineOptions.color !== undefined ? (0, exports.configColor)(outlineOptions.color, 0xffffff) : 0xffffff,
            width: Math.max(1, Math.min(16, (_a = outlineOptions.width) !== null && _a !== void 0 ? _a : 4)),
            opacity: Math.max(0, Math.min(1, (_b = outlineOptions.opacity) !== null && _b !== void 0 ? _b : 1)),
            visible: (_c = outlineOptions.visible) !== null && _c !== void 0 ? _c : true,
            disposed: false,
        };
        activeOutlines.add(internal);
        return {
            get visible() { return !internal.disposed && internal.visible; },
            set visible(v) { if (!internal.disposed) {
                internal.visible = Boolean(v);
            } },
            setTarget: next => { if (!internal.disposed) {
                internal.target = next !== null && next !== void 0 ? next : null;
            } },
            setColor: next => { if (!internal.disposed) {
                internal.colorHex = (0, exports.configColor)(next, 0xffffff);
            } },
            setWidth: next => { if (!internal.disposed) {
                internal.width = Math.max(1, Math.min(16, next));
            } },
            setOpacity: next => { if (!internal.disposed) {
                internal.opacity = Math.max(0, Math.min(1, next));
            } },
            dispose: () => { internal.disposed = true; internal.target = null; activeOutlines.delete(internal); },
        };
    };
    const rawRender = renderer.render.bind(renderer);
    renderer.render = ((targetScene, targetCamera) => {
        var _a, _b, _c, _d, _e, _f;
        if (targetScene === scene) {
            if (ownedSlots.some(slot => !slot.ready)) {
                rawRender(emptyScene, targetCamera);
                return;
            }
            if (targetCamera === null || targetCamera === void 0 ? void 0 : targetCamera.position) {
                lastCamPos.copy(targetCamera.position);
            }
            const nowMs = Date.now();
            const rawDt = lastRenderMs > 0 ? (nowMs - lastRenderMs) / 1000 : 1 / 60;
            const vfxDt = rawDt < 0.004 ? 1 / 60 : Math.min(rawDt, 0.05);
            lastRenderMs = nowMs;
            stepEffects(vfxDt);
            // Editor-built materials/vertex colours already include their intended lighting.
            // Legacy enhancement rewrites uniform decal colours and shadow flags at first render.
            calibrateStudioMaterials();
            if (options.shadows && !manualShadowFocus && (targetCamera === null || targetCamera === void 0 ? void 0 : targetCamera.position)) {
                if (!hasInitialCamPos) {
                    initialCamPos.copy(targetCamera.position);
                    hasInitialCamPos = true;
                }
                else {
                    const dx = targetCamera.position.x - initialCamPos.x;
                    const dz = targetCamera.position.z - initialCamPos.z;
                    const baseFocus = (_d = (_a = options.shadowFocus) !== null && _a !== void 0 ? _a : (_c = (_b = options.lighting) === null || _b === void 0 ? void 0 : _b.key) === null || _c === void 0 ? void 0 : _c.target) !== null && _d !== void 0 ? _d : [0, 0, 0];
                    updateShadowFocus(baseFocus[0] + dx, baseFocus[1], baseFocus[2] + dz);
                }
            }
            if (shakeState.intensity > 0 && shakeState.age < shakeState.duration && (targetCamera === null || targetCamera === void 0 ? void 0 : targetCamera.position)) {
                shakeState.age += vfxDt;
                shakeState.phase += vfxDt * 58;
                const decay = Math.max(0, 1 - shakeState.age / shakeState.duration);
                const amp = shakeState.intensity * Math.pow(decay, 1.25) * Math.max(0.04, lastCamPos.length() * 0.032);
                const ox = Math.sin(shakeState.phase) * amp;
                const oy = Math.cos(shakeState.phase * 1.37) * amp * 0.85;
                targetCamera.position.x += ox;
                targetCamera.position.y += oy;
                (_e = targetCamera.updateMatrixWorld) === null || _e === void 0 ? void 0 : _e.call(targetCamera);
                try {
                    rawRender(targetScene, targetCamera);
                }
                finally {
                    targetCamera.position.x -= ox;
                    targetCamera.position.y -= oy;
                    (_f = targetCamera.updateMatrixWorld) === null || _f === void 0 ? void 0 : _f.call(targetCamera);
                }
                renderOutlines(targetCamera);
                return;
            }
        }
        rawRender(targetScene, targetCamera);
        if (targetScene === scene) {
            renderOutlines(targetCamera);
        }
    });
    const trackSlot = (handle) => {
        ownedSlots.push(handle);
        const origDispose = handle.dispose.bind(handle);
        handle.dispose = () => {
            const idx = ownedSlots.indexOf(handle);
            if (idx >= 0) {
                ownedSlots.splice(idx, 1);
            }
            origDispose();
        };
        return handle;
    };
    const modelSlot = (gamePlayConfig, slotOptions) => trackSlot((0, exports.createModelSlot)(THREE, modelRuntime, gamePlayConfig, slotOptions));
    const imageSlot = (gamePlayConfig, slotOptions) => trackSlot((0, exports.createImageSlot)(THREE, gamePlayConfig, slotOptions));
    const ownedSoundBanks = [];
    const soundBank = (clips, gamePlayConfig) => {
        const bank = (0, exports.createSoundBank)(clips, gamePlayConfig);
        ownedSoundBanks.push(bank);
        return bank;
    };
    return {
        modelRuntime, lights, get environment() { return Boolean(environment === null || environment === void 0 ? void 0 : environment.texture); }, environmentReady, glow, glowStrip,
        burst, emitter, flash, animate, outline, trail, shake, pulse, clearEffects,
        setShadowFocus: (x, y, z) => { manualShadowFocus = true; updateShadowFocus(x, y, z); },
        modelSlot, imageSlot, soundBank,
        dispose: () => {
            var _a;
            renderer.render = rawRender;
            clearEffects();
            activeOutlines.clear();
            if (outlinePipeline) {
                outlinePipeline.rt.dispose();
                outlinePipeline.maskMat.dispose();
                outlinePipeline.quadGeo.dispose();
                outlinePipeline.quadMat.dispose();
                outlinePipeline = null;
            }
            for (const em of Array.from(activePieceEmitters)) {
                em.dispose();
            }
            activePieceEmitters.clear();
            for (const t of Array.from(activeTrails)) {
                t.dispose();
            }
            activeTrails.clear();
            for (const p of vfxPool) {
                p.mat.dispose();
            }
            vfxPool.length = 0;
            (_a = vfxGroup.parent) === null || _a === void 0 ? void 0 : _a.remove(vfxGroup);
            if (vfxTextures) {
                for (const tex of Object.values(vfxTextures)) {
                    tex.dispose();
                }
                vfxTextures = null;
            }
            for (const bank of ownedSoundBanks) {
                bank.dispose();
            }
            ownedSoundBanks.length = 0;
            for (const slot of ownedSlots) {
                slot.dispose();
            }
            ownedSlots.length = 0;
            scene.remove(lights.key, lights.key.target);
            environment === null || environment === void 0 ? void 0 : environment.dispose();
            glowTextures === null || glowTextures === void 0 ? void 0 : glowTextures.radial.dispose();
            glowTextures === null || glowTextures === void 0 ? void 0 : glowTextures.strip.dispose();
            lights.key.shadow.dispose();
        },
    };
};
exports.createPresentation = createPresentation;
const readHostGamePlayConfig = () => {
    try {
        const fs = typeof tt !== 'undefined' && typeof tt.getFileSystemManager === 'function' ? tt.getFileSystemManager() : undefined;
        const parsed = (fs === null || fs === void 0 ? void 0 : fs.readFileSync) ? JSON.parse(fs.readFileSync('game.config.json', 'utf8')) : undefined;
        return (parsed === null || parsed === void 0 ? void 0 : parsed.gamePlayConfig) && typeof parsed.gamePlayConfig === 'object' ? parsed.gamePlayConfig : {};
    }
    catch {
        return {};
    }
};
const createSoundBank = (clips, gamePlayConfig) => {
    const gp = gamePlayConfig !== null && gamePlayConfig !== void 0 ? gamePlayConfig : readHostGamePlayConfig(), contexts = new Map(), lastPlayedAt = new Map();
    let disposed = false;
    const resolveClipPath = (key) => {
        const fallback = clips[key], stem = fallback ? fallback.replace(/^.*\//, '').replace(/\.[^.]+$/, '') : '';
        for (const candidate of [String(key), `${String(key)}Sound`, `${String(key)}Audio`, stem]) {
            const override = candidate ? readGamePlayEntry(gp, candidate) : undefined;
            if (typeof override === 'string' && override.trim() !== '') {
                return override.trim();
            }
        }
        return fallback;
    };
    const ensure = (key) => {
        if (disposed || typeof tt === 'undefined' || typeof tt.createInnerAudioContext !== 'function') {
            return undefined;
        }
        const src = resolveClipPath(key);
        if (!src) {
            return undefined;
        }
        let ctx = contexts.get(key);
        if (!ctx) {
            try {
                ctx = tt.createInnerAudioContext();
                ctx.src = src;
                contexts.set(key, ctx);
            }
            catch {
                return undefined;
            }
        }
        return ctx;
    };
    return {
        play(key, options) {
            var _a, _b, _c;
            const now = Date.now();
            if (!(options === null || options === void 0 ? void 0 : options.loop) && now - ((_a = lastPlayedAt.get(key)) !== null && _a !== void 0 ? _a : -Infinity) < ((_b = options === null || options === void 0 ? void 0 : options.cooldownMs) !== null && _b !== void 0 ? _b : 40)) {
                return;
            }
            const ctx = ensure(key);
            if (!ctx) {
                return;
            }
            lastPlayedAt.set(key, now);
            try {
                ctx.loop = Boolean(options === null || options === void 0 ? void 0 : options.loop);
                ctx.volume = Math.max(0, Math.min(1, (_c = options === null || options === void 0 ? void 0 : options.volume) !== null && _c !== void 0 ? _c : 1));
                if (!(options === null || options === void 0 ? void 0 : options.loop)) {
                    ctx.stop();
                }
                ctx.play();
            }
            catch { /* ignore */ }
        },
        stop(key) { var _a; try {
            (_a = contexts.get(key)) === null || _a === void 0 ? void 0 : _a.stop();
        }
        catch { /* ignore */ } },
        stopAll() { for (const ctx of contexts.values()) {
            try {
                ctx.stop();
            }
            catch { /* ignore */ }
        } },
        dispose() {
            if (disposed) {
                return;
            }
            disposed = true;
            for (const ctx of contexts.values()) {
                try {
                    ctx.stop();
                    ctx.destroy();
                }
                catch { /* ignore */ }
            }
            contexts.clear();
            lastPlayedAt.clear();
        },
    };
};
exports.createSoundBank = createSoundBank;
