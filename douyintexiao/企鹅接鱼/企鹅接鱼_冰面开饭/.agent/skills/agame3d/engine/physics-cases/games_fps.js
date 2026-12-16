"use strict";
// Reference case from the AGame three benchmarks: a case runner calls create() with the renderer,
// scene, camera and an asset() path resolver, then update(seconds, time) every frame.
// models/gltf/collision-world.glb is not shipped; any laid-out level Group works with fromGraphNode.

const THREE = require("libs/three.js");
const { GLTFLoader } = require("./addons/loaders/GLTFLoader.js");
const { Octree } = require("./addons/math/Octree.js");
const { Capsule } = require("./addons/math/Capsule.js");

exports.create = ({ renderer, scene, camera, asset }) => {
  camera.fov = 70;
  camera.near = 0.1;
  camera.far = 1000;
  camera.rotation.order = "YXZ";
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.background = new THREE.Color(0x88ccee);
  scene.fog = new THREE.Fog(0x88ccee, 0, 50);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(-5, 25, -1);
  sun.castShadow = true;
  sun.shadow.camera.near = 0.01;
  sun.shadow.camera.far = 500;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -30;
  sun.shadow.camera.right = sun.shadow.camera.top = 30;
  sun.shadow.mapSize.setScalar(1024);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.00006;
  scene.add(sun);

  const world = new Octree();
  const capsule = new Capsule(new THREE.Vector3(0, 0.35, 0), new THREE.Vector3(0, 1, 0), 0.35);
  const velocity = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const spheres = [];
  const sphereGeometry = new THREE.IcosahedronGeometry(0.2, 3);
  const sphereMaterial = new THREE.MeshLambertMaterial({ color: 0xdede8d });
  for (let i = 0; i < 32; i++) {
    const mesh = new THREE.Mesh(sphereGeometry, sphereMaterial);
    mesh.position.y = -100;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    spheres.push({ mesh, collider: new THREE.Sphere(mesh.position.clone(), 0.2), velocity: new THREE.Vector3() });
  }

  let ready = false;
  new GLTFLoader().load(asset("models/gltf/collision-world.glb"), gltf => {
    gltf.scene.traverse(child => {
      if (!child.isMesh) return;
      child.castShadow = child.receiveShadow = true;
      if (child.material.map) child.material.map.anisotropy = 4;
    });
    scene.add(gltf.scene);
    world.fromGraphNode(gltf.scene);
    ready = true;
  });

  const respawn = () => {
    capsule.start.set(0, 0.35, 0);
    capsule.end.set(0, 1, 0);
    velocity.set(0, 0, 0);
  };
  const shoot = (index, time) => {
    const ball = spheres[index % spheres.length];
    camera.getWorldDirection(direction);
    ball.collider.center.copy(capsule.end).addScaledVector(direction, 0.6);
    ball.velocity.copy(direction).multiplyScalar(18 + Math.sin(time) * 5);
  };
  return {
    update: (delta, time) => {
      if (!ready) return;
      const step = Math.min(delta, 0.05) / 5;
      for (let i = 0; i < 5; i++) {
        velocity.y -= 30 * step;
        velocity.multiplyScalar(Math.exp(-4 * step));
        direction.set(Math.sin(time * 0.35), 0, Math.cos(time * 0.35)).multiplyScalar(step * 8);
        capsule.translate(direction.addScaledVector(velocity, step));
        const playerHit = world.capsuleIntersect(capsule);
        if (playerHit) {
          if (playerHit.normal.y >= 0.15 && velocity.y < 0) velocity.y = 0;
          else velocity.addScaledVector(playerHit.normal, -playerHit.normal.dot(velocity));
          capsule.translate(playerHit.normal.multiplyScalar(playerHit.depth));
        }
        for (const ball of spheres) {
          ball.collider.center.addScaledVector(ball.velocity, step);
          const hit = world.sphereIntersect(ball.collider);
          if (hit) {
            ball.velocity.addScaledVector(hit.normal, -1.5 * hit.normal.dot(ball.velocity));
            ball.collider.center.addScaledVector(hit.normal, hit.depth);
          } else {
            ball.velocity.y -= 30 * step;
          }
          ball.velocity.multiplyScalar(Math.exp(-1.5 * step));
          ball.mesh.position.copy(ball.collider.center);
        }
      }
      if (Math.floor(time * 1.5) !== Math.floor((time - delta) * 1.5)) shoot(Math.floor(time * 1.5), time);
      if (capsule.end.y < -25) respawn();
      camera.position.copy(capsule.end);
      camera.lookAt(capsule.end.x + Math.sin(time * 0.35) * 8, capsule.end.y, capsule.end.z + Math.cos(time * 0.35) * 8);
    }
  };
};
