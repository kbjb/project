"use strict";
// Reference case from the AGame three benchmarks: a case runner calls create() with the renderer,
// scene and camera, then update(seconds) every frame. Metre-scale scene, so the stock contact
// stiffness and 1/60 step are enough here; small objects need the world setup in 物理与接触.md.

const THREE = require("libs/three.js");
const CANNON = require("libs/cannon.js");

exports.create = ({ renderer, scene, camera }) => {
  camera.fov = 50;
  camera.near = 0.1;
  camera.far = 200;
  camera.position.set(35, 29, 43);
  camera.lookAt(0, 4, 0);
  camera.updateProjectionMatrix();
  scene.background = new THREE.Color(0x18202b);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.position.set(15, 28, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -30;
  sun.shadow.camera.right = sun.shadow.camera.top = 30;
  scene.add(sun);

  const world = new CANNON.World();
  world.gravity.set(0, -9.82, 0);
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.solver.iterations = 12;
  world.allowSleep = true;
  const groundMaterial = new CANNON.Material("ground");
  const dynamicMaterial = new CANNON.Material("dynamic");
  world.addContactMaterial(new CANNON.ContactMaterial(groundMaterial, dynamicMaterial, {
    friction: 0.36, restitution: 0.32
  }));

  const bodies = [];
  const sync = (body, mesh) => bodies.push({ body, mesh });
  const phong = color => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.08 });
  const addBox = (size, position, mass, color, material = dynamicMaterial) => {
    const shape = new CANNON.Box(new CANNON.Vec3(size.x / 2, size.y / 2, size.z / 2));
    // A body's AABB is computed once at construction and static bodies never refresh it, so pass their pose
    // here. A static body moved later needs aabbNeedsUpdate = true, or rays (RaycastVehicle wheels) miss it.
    const body = new CANNON.Body({ mass, material, shape, position: new CANNON.Vec3(position.x, position.y, position.z) });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), phong(color));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    world.addBody(body);
    sync(body, mesh);
    return body;
  };
  const addSphere = (radius, position, mass, color) => {
    const body = new CANNON.Body({
      mass, material: dynamicMaterial, shape: new CANNON.Sphere(radius),
      position: new CANNON.Vec3(position.x, position.y, position.z)
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), phong(color));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    world.addBody(body);
    sync(body, mesh);
    return body;
  };

  addBox(new THREE.Vector3(48, 1, 42), new THREE.Vector3(0, -0.5, 0), 0, 0x33495a, groundMaterial);
  addBox(new THREE.Vector3(1, 7, 32), new THREE.Vector3(-20, 3, 0), 0, 0x263846, groundMaterial);
  addBox(new THREE.Vector3(1, 7, 32), new THREE.Vector3(20, 3, 0), 0, 0x263846, groundMaterial);
  addBox(new THREE.Vector3(40, 7, 1), new THREE.Vector3(0, 3, -16), 0, 0x263846, groundMaterial);

  // Rigid body stack with alternating dimensions exercises contact resolution.
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 4; x++) {
      const box = addBox(
        new THREE.Vector3(y % 2 ? 1.7 : 2.1, 1.1, y % 2 ? 2.1 : 1.7),
        new THREE.Vector3(-10 + x * 2.25, 0.6 + y * 1.14, -5),
        1,
        [0xf5a524, 0xe95c4b, 0x4eb6ac, 0x7c8dd8][(x + y) % 4]
      );
      box.quaternion.setFromEuler(0, y % 2 ? 0.24 : 0, 0);
    }
  }
  for (let i = 0; i < 12; i++) {
    const ball = addSphere(0.7, new THREE.Vector3(4 + (i % 4) * 1.8, 4 + Math.floor(i / 4) * 2, -3), 0.7, 0x79c8f6);
    ball.velocity.set((i % 3 - 1) * 1.5, 0, (i % 2 ? 1 : -1) * 1.2);
  }

  // A motorized hinge exposes constraint limits and angular motor behavior.
  const anchor = addBox(new THREE.Vector3(0.5, 0.5, 0.5), new THREE.Vector3(-13, 11, 7), 0, 0xf8d76e, groundMaterial);
  const pendulum = addBox(new THREE.Vector3(1.2, 7, 1.2), new THREE.Vector3(-13, 7.5, 7), 3, 0xe45d82);
  const hinge = new CANNON.HingeConstraint(anchor, pendulum, {
    pivotA: new CANNON.Vec3(0, 0, 0),
    pivotB: new CANNON.Vec3(0, 3.5, 0),
    axisA: new CANNON.Vec3(0, 0, 1),
    axisB: new CANNON.Vec3(0, 0, 1)
  });
  hinge.enableMotor();
  hinge.setMotorSpeed(0.8);
  hinge.setMotorMaxForce(25);
  world.addConstraint(hinge);

  // A distance-constrained chain adds flexible articulated motion.
  let previous = addSphere(0.35, new THREE.Vector3(11, 12, 6), 0, 0xffd166);
  for (let i = 1; i <= 8; i++) {
    const link = addSphere(0.35, new THREE.Vector3(11, 12 - i * 0.9, 6), 0.4, 0xffd166);
    world.addConstraint(new CANNON.DistanceConstraint(previous, link, 0.9, 1e6));
    previous = link;
  }

  // RaycastVehicle drives autonomously around the contact arena. Its wheels are rays, so they only see static
  // bodies built with their pose (see addBox); otherwise the chassis drags on the ground and hits bumps.
  const chassis = new CANNON.Body({
    mass: 12,
    material: dynamicMaterial,
    shape: new CANNON.Box(new CANNON.Vec3(1.8, 0.45, 3))
  });
  chassis.position.set(8, 3, 9);
  world.addBody(chassis);
  const chassisMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 6), phong(0x7b61ff));
  chassisMesh.castShadow = chassisMesh.receiveShadow = true;
  scene.add(chassisMesh);
  sync(chassis, chassisMesh);
  const vehicle = new CANNON.RaycastVehicle({
    chassisBody: chassis, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2
  });
  const wheelOptions = {
    radius: 0.68, directionLocal: new CANNON.Vec3(0, -1, 0),
    suspensionStiffness: 35, suspensionRestLength: 0.45, frictionSlip: 5,
    dampingRelaxation: 2.3, dampingCompression: 4.4, maxSuspensionForce: 100000,
    rollInfluence: 0.03, axleLocal: new CANNON.Vec3(1, 0, 0),
    chassisConnectionPointLocal: new CANNON.Vec3()
  };
  [[-1.55, 2.25], [1.55, 2.25], [-1.55, -2.25], [1.55, -2.25]].forEach(([x, z]) => {
    wheelOptions.chassisConnectionPointLocal.set(x, 0, z);
    vehicle.addWheel(wheelOptions);
  });
  vehicle.addToWorld(world);
  const wheels = vehicle.wheelInfos.map(() => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.45, 16), phong(0x20242a));
    wheel.rotation.z = Math.PI / 2;
    wheel.castShadow = wheel.receiveShadow = true;
    scene.add(wheel);
    return wheel;
  });

  let accumulator = 0;
  return {
    update: delta => {
      const steering = Math.sin(Date.now() * 0.00045) * 0.32;
      vehicle.setSteeringValue(steering, 0);
      vehicle.setSteeringValue(steering, 1);
      // Total drive force ≈ chassis mass × target acceleration (12 kg × 10 m/s²); much more flips the car over.
      vehicle.applyEngineForce(-60, 2);
      vehicle.applyEngineForce(-60, 3);
      accumulator = Math.min(accumulator + Math.min(delta, 0.1), 3 / 60);
      while (accumulator >= 1 / 60) {
        world.step(1 / 60);
        accumulator -= 1 / 60;
      }
      bodies.forEach(({ body, mesh }) => {
        mesh.position.set(body.position.x, body.position.y, body.position.z);
        mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
      });
      vehicle.wheelInfos.forEach((_, index) => {
        vehicle.updateWheelTransform(index);
        const transform = vehicle.wheelInfos[index].worldTransform;
        wheels[index].position.set(transform.position.x, transform.position.y, transform.position.z);
        wheels[index].quaternion.set(transform.quaternion.x, transform.quaternion.y, transform.quaternion.z, transform.quaternion.w);
        wheels[index].rotateZ(Math.PI / 2);
      });
    },
    dispose: () => vehicle.removeFromWorld(world)
  };
};
