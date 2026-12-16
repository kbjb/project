"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCameraWindow = void 0;
// Owned by `setupAGame init` and overwritten on every init. Style the frame through the options;
// put anything else (labels, badges) in game code next to the window.
//
// A live camera picture inside part of the screen: a corner picture-in-picture, a portrait card,
// a mirror on a wall. Only for an opaque scene (`presentation.cameraBackground: false`); with a
// transparent scene the host already shows the camera full screen behind the game.
const view_projection_1 = require("./view-projection.js");
const createCameraWindow = (THREE, camera, options) => {
    var _a, _b, _c;
    const depth = (_a = options.depth) !== null && _a !== void 0 ? _a : Math.max(camera.near * 4, 0.3);
    const renderOrder = (_b = options.renderOrder) !== null && _b !== void 0 ? _b : 1000;
    // `aeOutput` is the host picture before the game layer: the live camera plus any non-game
    // effects. `AlgoTextureType.Camera` has no producer in the desktop preview and stays black.
    const source = tt.createAlgoTexture('aeOutput');
    const texture = new THREE.VideoTexture(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    // Screen-space content: no tone mapping or fog washing out the picture, and no depth test so a
    // scene object closer than `depth` cannot cut into it. Draw order alone decides what is on top.
    const overlay = { toneMapped: false, fog: false, depthTest: false, depthWrite: false };
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture, ...overlay }));
    picture.name = 'camera_preview';
    picture.renderOrder = renderOrder + 1;
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: (_c = options.borderColor) !== null && _c !== void 0 ? _c : 0xffffff, ...overlay }));
    frame.name = 'camera_preview_frame';
    frame.renderOrder = renderOrder;
    const group = new THREE.Group();
    group.name = 'camera_window';
    group.add(frame, picture);
    camera.add(group);
    const cover = (aspect) => {
        const width = source.videoWidth || source.width || 0;
        const height = source.videoHeight || source.height || 0;
        texture.repeat.set(options.mirror ? -1 : 1, 1);
        texture.offset.set(options.mirror ? 1 : 0, 0);
        if (!width || !height) {
            return;
        }
        const sourceAspect = width / height;
        if (sourceAspect > aspect) {
            const share = aspect / sourceAspect;
            texture.repeat.x = options.mirror ? -share : share;
            texture.offset.x = options.mirror ? (1 + share) / 2 : (1 - share) / 2;
        }
        else {
            texture.repeat.y = sourceAspect / aspect;
            texture.offset.y = (1 - texture.repeat.y) / 2;
        }
    };
    const fitSpan = (box) => {
        const width = source.videoWidth || source.width || 0;
        const height = source.videoHeight || source.height || 0;
        if (options.fit === 'cover' || !width || !height) {
            return box;
        }
        const sourceAspect = width / height;
        return box.width / box.height > sourceAspect
            ? { width: box.height * sourceAspect, height: box.height }
            : { width: box.width, height: box.width / sourceAspect };
    };
    const layout = () => {
        var _a;
        const plane = (0, view_projection_1.createViewPlane)(camera, depth);
        const at = (0, view_projection_1.viewUvToPlane)(plane, options.center);
        const size = fitSpan((0, view_projection_1.viewSpanToPlane)(plane, options.span.x, options.span.y));
        const edge = ((_a = options.border) !== null && _a !== void 0 ? _a : 0.012) * 2 * plane.halfWidth;
        picture.position.set(at.x, at.y, at.z);
        picture.scale.set(size.width, size.height, 1);
        frame.position.set(at.x, at.y, at.z);
        frame.scale.set(size.width + edge * 2, size.height + edge * 2, 1);
        frame.visible = edge > 0;
        cover(size.width / size.height);
    };
    layout();
    // The source reports its size once the stream is open; crop again when it does.
    source.addEventListener('loadedmetadata', layout);
    return {
        group,
        source,
        layout,
        setVisible(visible) {
            group.visible = visible;
        },
        dispose() {
            source.removeEventListener('loadedmetadata', layout);
            source.pause();
            camera.remove(group);
            texture.dispose();
            for (const mesh of [picture, frame]) {
                mesh.geometry.dispose();
                mesh.material.dispose();
            }
        },
    };
};
exports.createCameraWindow = createCameraWindow;
