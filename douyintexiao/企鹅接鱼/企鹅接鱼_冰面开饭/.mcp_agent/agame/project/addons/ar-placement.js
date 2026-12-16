"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.applyARCamera = exports.createARPlacement = void 0;
/**
 * Implements placement and touch interaction in Three.js, using PlaceAR's four modes and metre units.
 * Does not copy DeviceTracker.js entity transforms, angle conversions or gesture implementation.
 * Native AR supplies the camera pose; this layer handles prop placement and dragging.
 * World (surface)/World3D use y=0; Ceiling requires an upward-facing camera and flips the prop.
 * Orientation preserves the authored position and aligns the prop with the initial camera heading.
 * @param {object} THREE The loaded Three.js runtime.
 * @param {object} camera The camera receiving native AR poses.
 * @param {object} prop A prop under the scene root, using world coordinates like the camera.
 * @param {object} options trackingMode and maxDistance in metres.
 * @returns {object} Placement state and gesture handlers; does not manage the native AR lifecycle.
 */
const createARPlacement = (THREE, camera, prop, options = {}) => {
    const raycaster = new THREE.Raycaster();
    const orientation = options.trackingMode === 'Orientation';
    const ceiling = options.trackingMode === 'Ceiling';
    const plane = new THREE.Plane(new THREE.Vector3(0, ceiling ? -1 : 1, 0), 0);
    const ceilingMinUp = Math.sin(THREE.MathUtils.degToRad(30));
    const ndc = new THREE.Vector2();
    const offset = new THREE.Vector3();
    const maxDistance = options.maxDistance || 5;
    let placed = false;
    let available = false;
    let gesture = null;
    const isCeilingFacing = () => {
        if (!ceiling) return true;
        const forward = camera.getWorldDirection(new THREE.Vector3());
        return forward.y + 1e-6 >= ceilingMinUp;
    };
    /**
     * Converts a screen point to NDC, then intersects its camera ray with the interaction plane.
     * Returns null for distant hits or no forward intersection, avoiding remote placement at shallow angles.
     * point and view must use the same screen units; successful hits use world coordinates in metres.
     */
    const planePoint = (point, view) => {
        if (!available || !point || view.width <= 0 || view.height <= 0) return null;
        if (!placed && !isCeilingFacing()) return null;
        ndc.set(point.x / view.width * 2 - 1, 1 - point.y / view.height * 2);
        camera.updateMatrixWorld(true);
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.ray.intersectPlane(plane, new THREE.Vector3());
        return hit && hit.distanceTo(raycaster.ray.origin) <= maxDistance ? hit : null;
    };
    /**
     * Starts a drag when the first touch hits a placed prop, or a tap otherwise.
     * Additional touches are ignored.
     * Saves the offset from the grab point to the prop centre so dragging does not snap it under the finger.
     */
    const begin = (points, view) => {
        gesture = null;
        if (!available || !points.length) return;
        const hit = planePoint(points[0], view);
        prop.updateMatrixWorld(true);
        const selected = placed && raycaster.intersectObject(prop, true).length > 0;
        if (selected && hit) offset.copy(prop.position).sub(hit);
        gesture = {type: selected ? 'drag' : 'tap', start: points[0], moved: false};
    };
    /**
     * Updates a drag using the first touch and returns whether the prop changed.
     * Moving over 8 screen units cancels tap detection.
     */
    const move = (points, view) => {
        if (!available || !gesture || !points.length) return false;
        gesture.moved = gesture.moved || Math.hypot(points[0].x - gesture.start.x, points[0].y - gesture.start.y) > 8;
        if (gesture.type !== 'drag') return false;
        const hit = planePoint(points[0], view);
        if (!hit) return false;
        prop.position.copy(hit).add(offset);
        return true;
    };
    /**
     * Places the prop at a valid interaction-plane point, aligning its initial yaw with the camera heading.
     * Ceiling adds a PI rotation around X. Returns false when a prop has already been placed.
     */
    const place = hit => {
        if (placed || !available || !hit || !isCeilingFacing()) return false;
        prop.position.copy(hit);
        const forward = camera.getWorldDirection(new THREE.Vector3());
        prop.rotation.set(ceiling ? Math.PI : 0, Math.atan2(-forward.x, -forward.z), 0);
        placed = true;
        return true;
    };
    /**
     * Ends a gesture. A short drag tap on an already placed prop returns activate.
     * Initial placement is driven by the valid centre-screen ray in the game loop.
     */
    const end = () => {
        const active = gesture;
        gesture = null;
        if (!available || !active || active.moved) return null;
        if (placed) return active.type === 'drag' ? 'activate' : null;
        return null;
    };
    return {
        planePoint, place, begin, move, end,
        /** Whether the prop has been placed; temporary tracking loss does not clear this state. */
        get placed() { return placed; },
        /** Whether a drag is active, allowing callers to pause conflicting animations. */
        get manipulating() { return gesture?.type === 'drag'; },
        /**
         * Enables interaction according to tracking/plane status; disabling cancels gestures but keeps placement.
         * Orientation needs no tracked plane: on first availability, preserves the authored prop position,
         * applies the camera yaw and creates a vertical interaction plane for subsequent ray-based dragging.
         */
        setAvailable(value) {
            available = value;
            if (!value) gesture = null;
            if (value && orientation && !placed) {
                const forward = camera.getWorldDirection(new THREE.Vector3());
                const yaw = Math.atan2(-forward.x, -forward.z);
                const direction = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
                prop.rotation.set(0, yaw, 0);
                plane.setFromNormalAndCoplanarPoint(direction, prop.position);
                placed = true;
            }
        },
        /** Cancels only the current gesture, for TouchCancel or interruptions such as backgrounding. */
        cancel() { gesture = null; },
        /** Clears placement/gestures and restores scale and rotation; the next placement sets the position. */
        reset() { placed = false; gesture = null; prop.scale.setScalar(1); prop.rotation.set(0, 0, 0); },
    };
};
exports.createARPlacement = createARPlacement;

/**
 * Decomposes native view (the camera world transform, not its inverse) into position/quaternion and sets projection.
 * Orientation preserves the virtual camera position and updates rotation; other modes apply the full device pose.
 * Updates projectionMatrixInverse as well so screen rays and rendering use the same projection.
 * @param {object} camera A Three.js camera under the scene root.
 * @param {object} frame A validated readonly AR frame with Tracking status.
 * @param {string} trackingMode World/World3D/Orientation/Ceiling.
 */
const applyARCamera = (camera, frame, trackingMode) => {
    const position = camera.position.clone();
    camera.matrix.fromArray(frame.view);
    camera.matrix.decompose(camera.position, camera.quaternion, camera.scale);
    if (trackingMode === 'Orientation') camera.position.copy(position);
    camera.scale.set(1, 1, 1);
    camera.updateMatrixWorld(true);
    camera.projectionMatrix.fromArray(frame.projection);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
};
exports.applyARCamera = applyARCamera;
