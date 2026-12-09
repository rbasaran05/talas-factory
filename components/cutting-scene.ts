import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {chipEmission, CUT_DURATION, isHorizontal, isLathe, isSideMilling, isUndercut} from '../lib/cutting-motion';
import {buildCuttingModel, cuttingMaterials} from './cutting-model';

function brushedTexture() {
  const width = 128;
  const height = 128;
  const data = new Uint8Array(width * height * 4);
  let seed = 311;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < height; y++) {
    const grain = noise();
    for (let x = 0; x < width; x++) {
      const value = 190 + 49 * grain + 14 * noise();
      const i = (y * width + x) * 4;
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, width, height);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

function lighting(scene: THREE.Scene, release: (action: () => void) => void) {
  scene.add(new THREE.HemisphereLight(0xe9f3ff, 0x333648, 1.1));
  const addLight = (color: number, power: number, x: number, y: number, z: number) => {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
    release(() => light.dispose());
    return light;
  };
  const key = addLight(0xffecd3, 3.2, -5, 12, 8);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {left: -10, right: 10, top: 9, bottom: -9, near: 1, far: 32});
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -.00018;
  key.shadow.normalBias = .018;
  key.shadow.radius = 2;
  addLight(0xb7d7ff, 1.6, 7, 5, -10);
  addLight(0xe1f2ff, .92, 2, 2, 10);
}

function chipPool(parent: THREE.Group) {
  const points: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = i * .37;
    const r = .062 + i * .005;
    for (const side of [-1, 1]) points.push(Math.cos(a) * r, Math.sin(a) * r, i * .014 + side * .032);
  }
  const indices: number[] = [];
  for (let i = 0; i < 20; i += 2) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({color: 0xa9bfd6, roughness: .22, metalness: .68});
  material.side = THREE.DoubleSide;
  const maxChips = 12;
  const pool = new THREE.InstancedMesh(shape, material, maxChips);
  pool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pool.frustumCulled = false;
  parent.add(pool);
  const pivot = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < pool.count; i++) {
    pool.setColorAt(i, tint.setHex(i % 3 === 0 ? 0x87929c : 0xd9e3ec));
  }
  return (id: string, time: number, on: boolean) => {
    pool.visible = on;
    if (!on) return;
    let visible = 0;
    for (let i = 0; i < maxChips; i++) {
      const chip = chipEmission(id, time, i);
      if (!chip) continue;
      const {age, x, y, z} = chip;
      const a = i * 2.399 + Math.floor(time - age) * .82;
      const distance = age * (1.22 + (i % 4) * .38);
      const lateral = isLathe(id) ? Math.abs(Math.cos(a)) : Math.cos(a);
      pivot.position.set(x + lateral * distance, y + age * (2.8 + (i % 3) * .53) - age ** 2 * 8.4, z + Math.sin(a) * distance);
      pivot.rotation.set(a + age * 11, age * 8 - a, i + age * 12);
      pivot.scale.setScalar(.36 + (i % 3) * .14);
      pivot.updateMatrix();
      pool.setMatrixAt(visible++, pivot.matrix);
    }
    pool.count = visible;
    pool.instanceMatrix.needsUpdate = true;
  };
}

export function createCuttingScene(host: HTMLDivElement, onLost: () => void) {
  const cleanup: (() => void)[] = [];
  const release = (action: () => void) => cleanup.push(action);
  const dispose = () => {
    for (const action of cleanup.splice(0).reverse()) action();
  };
  try {
    return initializeScene(host, onLost, release, dispose);
  } catch (error) {
    dispose();
    throw error;
  }
}

function initializeScene(host: HTMLDivElement, onLost: () => void, release: (action: () => void) => void, dispose: () => void) {
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'low-power'});
  release(() => {
    renderer.domElement.removeEventListener('webglcontextlost', onLost);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.addEventListener('webglcontextlost', onLost);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111721);
  scene.fog = new THREE.FogExp2(0x111721, .021);
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    const reflections = generator.fromScene(room, .025, .1, 65, {size: 128});
    release(() => reflections.dispose());
    scene.environment = reflections.texture;
  } finally {
    generator.dispose();
    room.dispose();
  }
  lighting(scene, release);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), new THREE.MeshStandardMaterial({color: 0x202a37, roughness: .86, metalness: .12}));
  release(() => {
    floor.geometry.dispose();
    floor.material.dispose();
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -3.26;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(36, 1, .21, 105);
  const control = new OrbitControls(camera, renderer.domElement);
  release(() => control.dispose());
  control.enablePan = false;
  control.enableDamping = false;
  control.minDistance = 11;
  control.maxDistance = 53;
  control.minPolarAngle = .22;
  control.maxPolarAngle = Math.PI * .49;
  const grain = brushedTexture();
  release(() => grain.dispose());
  const m = cuttingMaterials();
  const sharedMaterials = new Set(Object.values(m));
  release(() => sharedMaterials.forEach(material => material.dispose()));
  m.raw.bumpMap = grain;
  m.raw.bumpScale = .035;
  m.cut.bumpMap = grain;
  m.cut.bumpScale = .018;
  m.bright.bumpMap = grain;
  m.bright.bumpScale = .015;
  const model = new THREE.Group();
  scene.add(model);
  let updateChips: ReturnType<typeof chipPool> | null = null;
  let lessonId = '';
  let lathe = false;
  let undercut = false;
  let pose: ReturnType<typeof buildCuttingModel> | null = null;
  const removeModel = () => {
    model.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!sharedMaterials.has(material)) material.dispose();
        }
        if (object instanceof THREE.InstancedMesh) object.dispose();
      }
    });
    model.clear();
  };
  release(removeModel);
  const render = () => renderer.render(scene, camera);
  control.addEventListener('change', render);
  release(() => control.removeEventListener('change', render));

  function orient() {
    const side = isSideMilling(lessonId), slab = isHorizontal(lessonId);
    control.target.set(lathe ? -.75 : 0, lathe ? -.6 : side ? .65 : slab ? -.42 : .92, lathe ? .35 : side ? 1.35 : -.08);
    const widthFactor = camera.aspect < 1.42 ? 1.42 / camera.aspect : 1;
    camera.position.set(lathe ? 11 : undercut || side ? -10.3 : slab ? 13 : 10.3, lathe ? 9 : side ? 8.2 : slab ? 13.2 : 10.7, lathe ? 21 : side ? 21.5 : slab ? 17.5 : 20.5).sub(control.target).multiplyScalar(widthFactor).add(control.target);
    control.maxDistance = Math.max(53, camera.position.distanceTo(control.target) * 1.25);
    control.update();
  }
  function size(width: number, height: number) {
    if (!width || !height) return;
    const oldAspect = camera.aspect;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (Math.abs(oldAspect - camera.aspect) > .27) orient();
    else render();
  }
  const resize = new ResizeObserver(([entry]) => size(entry.contentRect.width, entry.contentRect.height));
  release(() => resize.disconnect());
  resize.observe(host);
  size(host.clientWidth, host.clientHeight);

  function choose(next: string) {
    lessonId = next;
    removeModel();
    lathe = isLathe(next);
    undercut = isUndercut(next);
    floor.position.y = lathe ? -3.228 : -3.317;
    pose = buildCuttingModel(model, next, m);
    updateChips = chipPool(model);
    orient();
    draw(0, true);
  }

  function draw(progress: number, force = false) {
    const result = pose?.(progress, force);
    if (result) updateChips?.(lessonId, progress * CUT_DURATION, result.engaged);
    render();
  }

  const orbit = (azimuth: number, polar: number) => {
    const offset = camera.position.clone().sub(control.target);
    const angle = new THREE.Spherical().setFromVector3(offset);
    angle.theta += azimuth;
    angle.phi = THREE.MathUtils.clamp(angle.phi + polar, control.minPolarAngle, control.maxPolarAngle);
    camera.position.copy(control.target).add(offset.setFromSpherical(angle));
    control.update();
  };

  return {choose, draw, orient, orbit, dispose};
}
