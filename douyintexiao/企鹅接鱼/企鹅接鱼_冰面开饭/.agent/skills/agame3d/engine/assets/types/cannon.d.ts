/**
 * cannon.js 0.6.2 (`libs/cannon.js`, with the AGame friction / multiplier patch): the public API games use, checked
 * against the shipped runtime. Solver, narrowphase and pooling internals are left out. Load it with
 * `const CANNON = require('libs/cannon.js');`; annotate types as `AGameCannon.Body`.
 */
declare namespace AGameCannon {
  class Vec3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
    set(x: number, y: number, z: number): Vec3;
    setZero(): void;
    copy(source: Vec3): Vec3;
    clone(): Vec3;
    vadd(v: Vec3, target?: Vec3): Vec3;
    vsub(v: Vec3, target?: Vec3): Vec3;
    scale(scalar: number, target?: Vec3): Vec3;
    /** Same as `scale`. */
    mult(scalar: number, target?: Vec3): Vec3;
    cross(v: Vec3, target?: Vec3): Vec3;
    /** Skew-symmetric matrix of this vector, so that `crossmat().vmult(v)` equals `cross(v)`. */
    crossmat(): Mat3;
    dot(v: Vec3): number;
    norm(): number;
    norm2(): number;
    length(): number;
    lengthSquared(): number;
    /** Normalizes in place and returns the previous length. */
    normalize(): number;
    unit(target?: Vec3): Vec3;
    negate(target?: Vec3): Vec3;
    distanceTo(v: Vec3): number;
    distanceSquared(v: Vec3): number;
    /** Writes into `target`; returns nothing. */
    lerp(v: Vec3, t: number, target: Vec3): void;
    /** Two unit vectors perpendicular to this one and to each other. */
    tangents(t1: Vec3, t2: Vec3): void;
    almostEquals(v: Vec3, precision?: number): boolean;
    almostZero(precision?: number): boolean;
    isAntiparallelTo(v: Vec3, precision?: number): boolean;
    isZero(): boolean;
    toArray(): [number, number, number];
    toString(): string;
    static ZERO: Vec3;
    static UNIT_X: Vec3;
    static UNIT_Y: Vec3;
    static UNIT_Z: Vec3;
  }

  /** Mutators (`set`, `setFrom*`, `normalize*`) return nothing; do not chain them. */
  class Quaternion {
    constructor(x?: number, y?: number, z?: number, w?: number);
    x: number;
    y: number;
    z: number;
    w: number;
    set(x: number, y: number, z: number, w: number): void;
    copy(source: Quaternion): Quaternion;
    clone(): Quaternion;
    setFromAxisAngle(axis: Vec3, angle: number): void;
    /** Rotation that turns direction `u` onto direction `v`. */
    setFromVectors(u: Vec3, v: Vec3): void;
    /** Default order 'XYZ', the same as three's `Euler`. */
    setFromEuler(x: number, y: number, z: number, order?: string): Quaternion;
    toEuler(target: Vec3, order?: string): void;
    toAxisAngle(targetAxis?: Vec3): [Vec3, number];
    toArray(): [number, number, number, number];
    toString(): string;
    mult(q: Quaternion, target?: Quaternion): Quaternion;
    inverse(target?: Quaternion): Quaternion;
    conjugate(target?: Quaternion): Quaternion;
    normalize(): void;
    normalizeFast(): void;
    vmult(v: Vec3, target?: Vec3): Vec3;
  }

  /** Row-major 3x3 matrix, used for inertia tensors. */
  class Mat3 {
    constructor(elements?: number[]);
    elements: number[];
    identity(): void;
    setZero(): void;
    setTrace(vec3: Vec3): void;
    getTrace(target: Vec3): void;
    vmult(v: Vec3, target?: Vec3): Vec3;
    smult(s: number): void;
    mmult(m: Mat3, target?: Mat3): Mat3;
    scale(v: Vec3, target?: Mat3): Mat3;
    solve(b: Vec3, target?: Vec3): Vec3;
    /** Reads the element, or writes it when `value` is given. */
    e(row: number, column: number, value?: number): number;
    copy(source: Mat3): Mat3;
    reverse(target?: Mat3): Mat3;
    setRotationFromQuaternion(q: Quaternion): Mat3;
    transpose(target?: Mat3): Mat3;
    toString(): string;
  }

  type Transform = {position: Vec3; quaternion: Quaternion};

  class AABB {
    constructor(options?: {lowerBound?: Vec3; upperBound?: Vec3});
    lowerBound: Vec3;
    upperBound: Vec3;
    setFromPoints(points: Vec3[], position?: Vec3, quaternion?: Quaternion, skinSize?: number): AABB;
    copy(aabb: AABB): AABB;
    clone(): AABB;
    /** Grows this box to include `aabb`. */
    extend(aabb: AABB): void;
    overlaps(aabb: AABB): boolean;
    contains(aabb: AABB): boolean;
    getCorners(a: Vec3, b: Vec3, c: Vec3, d: Vec3, e: Vec3, f: Vec3, g: Vec3, h: Vec3): void;
    toLocalFrame(frame: Transform, target: AABB): AABB;
    toWorldFrame(frame: Transform, target: AABB): AABB;
  }

  class Material {
    constructor(options?: string | {friction?: number; restitution?: number});
    id: number;
    name: string;
    friction: number;
    restitution: number;
  }

  class ContactMaterial {
    constructor(m1: Material, m2: Material, options?: {
      friction?: number;
      restitution?: number;
      contactEquationStiffness?: number;
      contactEquationRelaxation?: number;
      frictionEquationStiffness?: number;
      frictionEquationRelaxation?: number;
    });
    id: number;
    materials: [Material, Material];
    friction: number;
    restitution: number;
    contactEquationStiffness: number;
    contactEquationRelaxation: number;
    frictionEquationStiffness: number;
    frictionEquationRelaxation: number;
  }

  class Shape {
    static types: {
      SPHERE: number;
      PLANE: number;
      BOX: number;
      COMPOUND: number;
      CONVEXPOLYHEDRON: number;
      HEIGHTFIELD: number;
      PARTICLE: number;
      CYLINDER: number;
      TRIMESH: number;
    };
    id: number;
    /** One of `Shape.types`. */
    type: number;
    boundingSphereRadius: number;
    collisionResponse: boolean;
    material: Material | null;
    updateBoundingSphereRadius(): void;
    volume(): number;
    calculateLocalInertia(mass: number, target?: Vec3): Vec3;
  }
  class Sphere extends Shape {
    constructor(radius: number);
    radius: number;
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
  }
  class Box extends Shape {
    constructor(halfExtents: Vec3);
    /** Call `updateConvexPolyhedronRepresentation()` and `updateBoundingSphereRadius()` after changing it. */
    halfExtents: Vec3;
    convexPolyhedronRepresentation: ConvexPolyhedron;
    updateConvexPolyhedronRepresentation(): void;
    getSideNormals(sixTargetVectors: Vec3[], quat?: Quaternion): Vec3[];
    forEachWorldCorner(pos: Vec3, quat: Quaternion, callback: (x: number, y: number, z: number) => void): void;
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
    static calculateInertia(halfExtents: Vec3, mass: number, target: Vec3): void;
  }
  /** Infinite plane facing local +Z; rotate the body by -PI/2 about X for a floor. */
  class Plane extends Shape {
    constructor();
    worldNormal: Vec3;
    worldNormalNeedsUpdate: boolean;
    computeWorldNormal(quat: Quaternion): void;
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
  }
  class Particle extends Shape {
    constructor();
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
  }
  class ConvexPolyhedron extends Shape {
    constructor(points?: Vec3[], faces?: number[][], uniqueAxes?: Vec3[]);
    vertices: Vec3[];
    worldVertices: Vec3[];
    worldVerticesNeedsUpdate: boolean;
    faces: number[][];
    faceNormals: Vec3[];
    worldFaceNormals: Vec3[];
    worldFaceNormalsNeedsUpdate: boolean;
    uniqueEdges: Vec3[];
    uniqueAxes: Vec3[] | null;
    computeEdges(): void;
    computeNormals(): void;
    getFaceNormal(i: number, target: Vec3): void;
    computeWorldVertices(position: Vec3, quat: Quaternion): void;
    computeLocalAABB(aabbmin: Vec3, aabbmax: Vec3): void;
    computeWorldFaceNormals(quat: Quaternion): void;
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
    getAveragePointLocal(target?: Vec3): Vec3;
    transformAllPoints(offset: Vec3, quat: Quaternion): void;
    /** `false` when outside; inside it returns a number, so test `!== false`. */
    pointIsInside(p: Vec3): number | false;
    static computeNormal(va: Vec3, vb: Vec3, vc: Vec3, target: Vec3): void;
  }
  /** The axis is local Z, not Y: pass a quaternion to `addShape` to stand it up. */
  class Cylinder extends ConvexPolyhedron {
    constructor(radiusTop: number, radiusBottom: number, height: number, numSegments: number);
  }
  /** `data[x][y]` heights, laid out on local XY with height along local Z. */
  class Heightfield extends Shape {
    constructor(data: number[][], options?: {elementSize?: number; minValue?: number; maxValue?: number});
    data: number[][];
    minValue: number;
    maxValue: number;
    elementSize: number;
    cacheEnabled: boolean;
    pillarConvex: ConvexPolyhedron;
    pillarOffset: Vec3;
    /** Call after editing `data` directly. */
    update(): void;
    updateMinValue(): void;
    updateMaxValue(): void;
    setHeightValueAtIndex(xi: number, yi: number, value: number): void;
    /** Height at local (x, y). */
    getHeightAt(x: number, y: number, edgeClamp?: boolean): number;
    getIndexOfPosition(x: number, y: number, result: number[], clamp: boolean): boolean;
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
  }
  /** Collides with spheres and planes only. */
  class Trimesh extends Shape {
    constructor(vertices: number[], indices: number[]);
    vertices: Float32Array;
    indices: Int16Array;
    normals: Float32Array;
    edges: Int16Array;
    scale: Vec3;
    aabb: AABB;
    setScale(scale: Vec3): void;
    updateNormals(): void;
    updateEdges(): void;
    updateTree(): void;
    updateAABB(): void;
    getVertex(i: number, out: Vec3): Vec3;
    getWorldVertex(i: number, pos: Vec3, quat: Quaternion, out: Vec3): Vec3;
    getTriangleVertices(i: number, a: Vec3, b: Vec3, c: Vec3): void;
    getNormal(i: number, target: Vec3): Vec3;
    getTrianglesInAABB(aabb: AABB, result: number[]): number[];
    computeLocalAABB(aabb: AABB): void;
    calculateWorldAABB(pos: Vec3, quat: Quaternion, min: Vec3, max: Vec3): void;
    static computeNormal(va: Vec3, vb: Vec3, vc: Vec3, target: Vec3): void;
    static createTorus(radius?: number, tube?: number, radialSegments?: number, tubularSegments?: number, arc?: number): Trimesh;
  }

  type BodyOptions = {
    mass?: number;
    type?: number;
    position?: Vec3;
    velocity?: Vec3;
    angularVelocity?: Vec3;
    quaternion?: Quaternion;
    material?: Material;
    shape?: Shape;
    linearDamping?: number;
    angularDamping?: number;
    fixedRotation?: boolean;
    allowSleep?: boolean;
    sleepSpeedLimit?: number;
    sleepTimeLimit?: number;
    collisionFilterGroup?: number;
    collisionFilterMask?: number;
  };

  type CollideEvent = {type: 'collide'; body: Body; target: Body; contact: ContactEquation};
  type BodySleepEvent = {type: 'sleepy' | 'sleep' | 'wakeup'; target: Body};

  class Body {
    constructor(options?: BodyOptions);
    static DYNAMIC: number;
    static STATIC: number;
    static KINEMATIC: number;
    static AWAKE: number;
    static SLEEPY: number;
    static SLEEPING: number;
    id: number;
    type: number;
    mass: number;
    invMass: number;
    position: Vec3;
    previousPosition: Vec3;
    interpolatedPosition: Vec3;
    initPosition: Vec3;
    velocity: Vec3;
    initVelocity: Vec3;
    angularVelocity: Vec3;
    initAngularVelocity: Vec3;
    quaternion: Quaternion;
    interpolatedQuaternion: Quaternion;
    initQuaternion: Quaternion;
    force: Vec3;
    torque: Vec3;
    material: Material | null;
    linearDamping: number;
    angularDamping: number;
    fixedRotation: boolean;
    allowSleep: boolean;
    sleepState: number;
    sleepSpeedLimit: number;
    sleepTimeLimit: number;
    timeLastSleepy: number;
    collisionResponse: boolean;
    collisionFilterGroup: number;
    collisionFilterMask: number;
    shapes: Shape[];
    shapeOffsets: Vec3[];
    shapeOrientations: Quaternion[];
    /** Local principal moments; recomputed by `updateMassProperties()`. */
    inertia: Vec3;
    invInertia: Vec3;
    invInertiaWorld: Mat3;
    /** World-space bounds; set `aabbNeedsUpdate = true` after moving shapes, then read after `computeAABB()`. */
    aabb: AABB;
    aabbNeedsUpdate: boolean;
    world: World | null;
    /** Called by the world right before / after each internal step. */
    preStep: (() => void) | null;
    postStep: (() => void) | null;
    addShape(shape: Shape, offset?: Vec3, orientation?: Quaternion): Body;
    /** Call after changing `mass` or shapes. */
    updateMassProperties(): void;
    /** Call after changing shape offsets or sizes. */
    updateBoundingRadius(): void;
    computeAABB(): void;
    updateInertiaWorld(force?: boolean): void;
    applyForce(force: Vec3, worldPoint: Vec3): void;
    applyImpulse(impulse: Vec3, worldPoint: Vec3): void;
    applyLocalForce(localForce: Vec3, localPoint: Vec3): void;
    applyLocalImpulse(localImpulse: Vec3, localPoint: Vec3): void;
    getVelocityAtWorldPoint(worldPoint: Vec3, result: Vec3): Vec3;
    pointToLocalFrame(worldPoint: Vec3, result?: Vec3): Vec3;
    pointToWorldFrame(localPoint: Vec3, result?: Vec3): Vec3;
    vectorToLocalFrame(worldVector: Vec3, result?: Vec3): Vec3;
    vectorToWorldFrame(localVector: Vec3, result?: Vec3): Vec3;
    wakeUp(): void;
    sleep(): void;
    sleepTick(time: number): void;
    addEventListener(type: 'collide', listener: (event: CollideEvent) => void): Body;
    addEventListener(type: 'sleepy' | 'sleep' | 'wakeup', listener: (event: BodySleepEvent) => void): Body;
    removeEventListener(type: 'collide', listener: (event: CollideEvent) => void): Body;
    removeEventListener(type: 'sleepy' | 'sleep' | 'wakeup', listener: (event: BodySleepEvent) => void): Body;
    hasEventListener(type: string, listener: (event: never) => void): boolean;
  }

  class Equation {
    constructor(bi: Body, bj: Body, minForce?: number, maxForce?: number);
    id: number;
    bi: Body;
    bj: Body;
    minForce: number;
    maxForce: number;
    enabled: boolean;
    /** Force in newtons from the latest internal step: contacts push positive, a stretched DistanceConstraint reads negative. */
    multiplier: number;
    /** Softens the equation: lower stiffness or higher relaxation gives a springier response. */
    setSpookParams(stiffness: number, relaxation: number, timeStep: number): void;
  }
  class ContactEquation extends Equation {
    constructor(bi: Body, bj: Body, maxForce?: number);
    si: Shape;
    sj: Shape;
    /** Contact normal, pointing from `bi` to `bj`. */
    ni: Vec3;
    /** Contact points relative to each body's centre, in world orientation. */
    ri: Vec3;
    rj: Vec3;
    restitution: number;
    getImpactVelocityAlongNormal(): number;
  }
  class FrictionEquation extends Equation {
    constructor(bi: Body, bj: Body, slipForce: number);
    ri: Vec3;
    rj: Vec3;
    /** Tangent direction. */
    t: Vec3;
  }
  class RotationalEquation extends Equation {
    constructor(bi: Body, bj: Body, options?: {axisA?: Vec3; axisB?: Vec3; maxForce?: number});
    axisA: Vec3;
    axisB: Vec3;
    maxAngle: number;
  }
  class RotationalMotorEquation extends Equation {
    constructor(bi: Body, bj: Body, maxForce?: number);
    axisA: Vec3;
    axisB: Vec3;
    targetVelocity: number;
  }

  class Constraint {
    id: number;
    bodyA: Body;
    bodyB: Body;
    equations: Equation[];
    collideConnected: boolean;
    update(): void;
    enable(): void;
    disable(): void;
  }
  class PointToPointConstraint extends Constraint {
    constructor(bodyA: Body, pivotA: Vec3, bodyB: Body, pivotB: Vec3, maxForce?: number);
    pivotA: Vec3;
    pivotB: Vec3;
    equationX: ContactEquation;
    equationY: ContactEquation;
    equationZ: ContactEquation;
  }
  /** Keeps the two body centres at `distance`; it pushes as well as pulls. */
  class DistanceConstraint extends Constraint {
    constructor(bodyA: Body, bodyB: Body, distance?: number, maxForce?: number);
    distance: number;
    distanceEquation: ContactEquation;
  }
  class LockConstraint extends PointToPointConstraint {
    constructor(bodyA: Body, bodyB: Body, options?: {maxForce?: number});
    rotationalEquation1: RotationalEquation;
    rotationalEquation2: RotationalEquation;
    rotationalEquation3: RotationalEquation;
  }
  class HingeConstraint extends PointToPointConstraint {
    constructor(bodyA: Body, bodyB: Body, options?: {
      pivotA?: Vec3;
      axisA?: Vec3;
      pivotB?: Vec3;
      axisB?: Vec3;
      maxForce?: number;
    });
    axisA: Vec3;
    axisB: Vec3;
    rotationalEquation1: RotationalEquation;
    rotationalEquation2: RotationalEquation;
    motorEquation: RotationalMotorEquation;
    enableMotor(): void;
    disableMotor(): void;
    setMotorSpeed(speed: number): void;
    setMotorMaxForce(maxForce: number): void;
  }
  class ConeTwistConstraint extends PointToPointConstraint {
    constructor(bodyA: Body, bodyB: Body, options?: {
      pivotA?: Vec3;
      pivotB?: Vec3;
      axisA?: Vec3;
      axisB?: Vec3;
      angle?: number;
      twistAngle?: number;
      maxForce?: number;
    });
    axisA: Vec3;
    axisB: Vec3;
    angle: number;
    twistAngle: number;
    coneEquation: Equation;
    twistEquation: RotationalEquation;
  }

  /** Not part of the solver: call `applyForce()` every step, e.g. from `world.addEventListener('postStep', ...)`. */
  class Spring {
    constructor(bodyA: Body, bodyB: Body, options?: {
      restLength?: number;
      stiffness?: number;
      damping?: number;
      localAnchorA?: Vec3;
      localAnchorB?: Vec3;
      worldAnchorA?: Vec3;
      worldAnchorB?: Vec3;
    });
    bodyA: Body;
    bodyB: Body;
    restLength: number;
    stiffness: number;
    damping: number;
    localAnchorA: Vec3;
    localAnchorB: Vec3;
    setWorldAnchorA(worldAnchorA: Vec3): void;
    setWorldAnchorB(worldAnchorB: Vec3): void;
    getWorldAnchorA(result: Vec3): void;
    getWorldAnchorB(result: Vec3): void;
    applyForce(): void;
  }

  class RaycastResult {
    rayFromWorld: Vec3;
    rayToWorld: Vec3;
    hasHit: boolean;
    body: Body | null;
    shape: Shape | null;
    hitPointWorld: Vec3;
    hitNormalWorld: Vec3;
    /** Triangle index for Trimesh hits, otherwise -1. */
    hitFaceIndex: number;
    distance: number;
    /** Stops a `raycastAll` / `Ray.ALL` walk from inside the callback. */
    abort(): void;
    reset(): void;
  }
  type RayOptions = {
    collisionFilterMask?: number;
    collisionFilterGroup?: number;
    skipBackfaces?: boolean;
    checkCollisionResponse?: boolean;
  };
  /** `World.raycastClosest/Any/All` cover most uses; a `Ray` can be reused and tested against single bodies. */
  class Ray {
    constructor(from?: Vec3, to?: Vec3);
    static CLOSEST: number;
    static ANY: number;
    static ALL: number;
    from: Vec3;
    to: Vec3;
    precision: number;
    checkCollisionResponse: boolean;
    skipBackfaces: boolean;
    collisionFilterMask: number;
    collisionFilterGroup: number;
    /** One of `Ray.CLOSEST`, `Ray.ANY`, `Ray.ALL`. */
    mode: number;
    result: RaycastResult;
    hasHit: boolean;
    callback: (result: RaycastResult) => void;
    intersectWorld(world: World, options: RayOptions & {mode?: number; result?: RaycastResult; callback?: (result: RaycastResult) => void}): boolean;
    intersectBody(body: Body, result?: RaycastResult): void;
    intersectBodies(bodies: Body[], result?: RaycastResult): void;
    getAABB(result: AABB): void;
  }

  type WheelOptions = {
    chassisConnectionPointLocal?: Vec3;
    directionLocal?: Vec3;
    axleLocal?: Vec3;
    radius?: number;
    suspensionStiffness?: number;
    suspensionRestLength?: number;
    maxSuspensionTravel?: number;
    maxSuspensionForce?: number;
    dampingRelaxation?: number;
    dampingCompression?: number;
    frictionSlip?: number;
    rollInfluence?: number;
    isFrontWheel?: boolean;
    customSlidingRotationalSpeed?: number;
    useCustomSlidingRotationalSpeed?: boolean;
  };
  /** Live per-wheel state; the tuning fields can be changed between steps. */
  interface WheelInfo {
    chassisConnectionPointLocal: Vec3;
    chassisConnectionPointWorld: Vec3;
    directionLocal: Vec3;
    directionWorld: Vec3;
    axleLocal: Vec3;
    axleWorld: Vec3;
    radius: number;
    suspensionStiffness: number;
    suspensionRestLength: number;
    suspensionMaxLength: number;
    maxSuspensionTravel: number;
    maxSuspensionForce: number;
    dampingCompression: number;
    dampingRelaxation: number;
    frictionSlip: number;
    rollInfluence: number;
    isFrontWheel: boolean;
    customSlidingRotationalSpeed: number;
    useCustomSlidingRotationalSpeed: boolean;
    /** Current steering angle set through `setSteeringValue`. */
    steering: number;
    /** Accumulated spin angle in radians, and its change during the last step. */
    rotation: number;
    deltaRotation: number;
    engineForce: number;
    brake: number;
    sliding: boolean;
    skidInfo: number;
    suspensionLength: number;
    suspensionForce: number;
    suspensionRelativeVelocity: number;
    clippedInvContactDotSuspension: number;
    sideImpulse: number;
    forwardImpulse: number;
    raycastResult: RaycastResult;
    worldTransform: Transform;
    isInContact: boolean;
  }
  class RaycastVehicle {
    constructor(options: {chassisBody: Body; indexRightAxis?: number; indexUpAxis?: number; indexForwardAxis?: number});
    chassisBody: Body;
    wheelInfos: WheelInfo[];
    sliding: boolean;
    world: World | null;
    indexRightAxis: number;
    indexForwardAxis: number;
    indexUpAxis: number;
    /** Returns the new wheel's index. */
    addWheel(options?: WheelOptions): number;
    setSteeringValue(value: number, wheelIndex: number): void;
    applyEngineForce(value: number, wheelIndex: number): void;
    setBrake(brake: number, wheelIndex: number): void;
    addToWorld(world: World): void;
    removeFromWorld(world: World): void;
    /** Writes the chassis axis (`indexRightAxis` etc.) in world space into `result`. */
    getVehicleAxisWorld(axisIndex: number, result: Vec3): void;
    updateWheelTransform(wheelIndex: number): void;
    getWheelTransformWorld(wheelIndex: number): Transform;
  }
  /** Wheels are real bodies joined by hinge constraints, unlike the ray-cast vehicle. */
  class RigidVehicle {
    constructor(options?: {chassisBody?: Body; coordinateSystem?: Vec3});
    chassisBody: Body;
    coordinateSystem: Vec3;
    wheelBodies: Body[];
    wheelAxes: Vec3[];
    wheelForces: number[];
    constraints: HingeConstraint[];
    /** Returns the new wheel's index. */
    addWheel(options?: {body?: Body; position?: Vec3; axis?: Vec3; direction?: Vec3}): number;
    setSteeringValue(value: number, wheelIndex: number): void;
    setMotorSpeed(value: number, wheelIndex: number): void;
    disableMotor(wheelIndex: number): void;
    setWheelForce(value: number, wheelIndex: number): void;
    applyWheelForce(value: number, wheelIndex: number): void;
    getWheelSpeed(wheelIndex: number): number;
    addToWorld(world: World): void;
    removeFromWorld(world: World): void;
  }

  class Broadphase {
    world: World | null;
    useBoundingBoxes: boolean;
    dirty: boolean;
    /** Bodies whose AABB overlaps `aabb`. */
    aabbQuery(world: World, aabb: AABB, result?: Body[]): Body[];
  }
  class NaiveBroadphase extends Broadphase {}
  class SAPBroadphase extends Broadphase {
    constructor(world?: World);
    axisIndex: number;
    autoDetectAxis(): void;
  }
  class GridBroadphase extends Broadphase {
    constructor(aabbMin?: Vec3, aabbMax?: Vec3, nx?: number, ny?: number, nz?: number);
    nx: number;
    ny: number;
    nz: number;
    aabbMin: Vec3;
    aabbMax: Vec3;
  }

  class Solver {
    equations: Equation[];
    addEquation(eq: Equation): void;
    removeEquation(eq: Equation): void;
    removeAllEquations(): void;
  }
  class GSSolver extends Solver {
    constructor();
    iterations: number;
    tolerance: number;
  }
  /** Splits the equations into independent islands and solves each with `subsolver`. */
  class SplitSolver extends Solver {
    constructor(subsolver: GSSolver);
    iterations: number;
    tolerance: number;
    subsolver: GSSolver;
  }

  type WorldBodyEvent = {type: 'addBody' | 'removeBody'; body: Body};

  class World {
    constructor();
    gravity: Vec3;
    broadphase: Broadphase;
    solver: GSSolver | SplitSolver;
    allowSleep: boolean;
    quatNormalizeFast: boolean;
    quatNormalizeSkip: number;
    defaultMaterial: Material;
    defaultContactMaterial: ContactMaterial;
    materials: Material[];
    contactmaterials: ContactMaterial[];
    /** Contacts produced by the most recent internal step. */
    contacts: ContactEquation[];
    frictionEquations: FrictionEquation[];
    bodies: Body[];
    constraints: Constraint[];
    time: number;
    /** Size of the last step, and the number of steps taken. */
    dt: number;
    stepnumber: number;
    doProfiling: boolean;
    profile: {solve: number; makeContactConstraints: number; broadphase: number; integrate: number; narrowphase: number};
    addBody(body: Body): void;
    removeBody(body: Body): void;
    addConstraint(constraint: Constraint): void;
    removeConstraint(constraint: Constraint): void;
    addContactMaterial(material: ContactMaterial): void;
    getContactMaterial(m1: Material, m2: Material): ContactMaterial | undefined;
    numObjects(): number;
    clearForces(): void;
    /**
     * Advances exactly one fixed step. Accumulate the frame time yourself and call this in a loop:
     * cannon's own sub-stepping stops once one step's worth of wall time is spent, which in the
     * interpreted host is after the first step, so physics would run in slow motion.
     */
    step(fixedTimeStep: number): void;
    raycastClosest(from: Vec3, to: Vec3, options: RayOptions, result: RaycastResult): boolean;
    raycastAny(from: Vec3, to: Vec3, options: RayOptions, result: RaycastResult): boolean;
    raycastAll(from: Vec3, to: Vec3, options: RayOptions, callback: (result: RaycastResult) => void): boolean;
    addEventListener(type: 'preStep' | 'postStep', listener: () => void): World;
    addEventListener(type: 'addBody' | 'removeBody', listener: (event: WorldBodyEvent) => void): World;
    removeEventListener(type: 'preStep' | 'postStep', listener: () => void): World;
    removeEventListener(type: 'addBody' | 'removeBody', listener: (event: WorldBodyEvent) => void): World;
    hasEventListener(type: string, listener: (event: never) => void): boolean;
  }

  const version: string;
}
