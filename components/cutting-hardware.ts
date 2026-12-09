import * as THREE from 'three';
import {isHorizontal, isUndercut, millRadius, SHOULDER_TOOL_Z} from '../lib/cutting-motion.ts';

export interface CutMaterials {
  raw: THREE.MeshStandardMaterial;
  cut: THREE.MeshStandardMaterial;
  carbide: THREE.MeshStandardMaterial;
  bright: THREE.MeshStandardMaterial;
  fixture: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
  insert: THREE.MeshStandardMaterial;
}

function add(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function block(parent: THREE.Group, material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, bevel = 0.06) {
  const shape = new THREE.Shape();
  const a = w / 2 - bevel;
  const b = h / 2 - bevel;
  shape.moveTo(-a, -b);
  shape.lineTo(a, -b);
  shape.lineTo(a, b);
  shape.lineTo(-a, b);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1});
  geometry.translate(0, 0, -d / 2 + bevel);
  return add(parent, geometry, material, x, y, z);
}

function profile(parent: THREE.Group, material: THREE.Material, points: [number, number][], x = 0, y = 0, z = 0) {
  const geometry = new THREE.LatheGeometry(points.map(([r, axial]) => new THREE.Vector2(r, axial)), 72);
  return add(parent, geometry, material, x, y, z);
}

function cylinder(parent: THREE.Group, material: THREE.Material, radius: number, bottom: number, top: number, x = 0, z = 0, bevel = 0.05) {
  return profile(parent, material, [[0, bottom], [radius - bevel, bottom], [radius, bottom + bevel], [radius, top - bevel], [radius - bevel, top], [0, top]], x, 0, z);
}

/** The recessed flute and the cutting margin share a twisted solid cross-section. */
function flutes(parent: THREE.Group, material: THREE.Material, edge: THREE.Material, teeth: number, turns: number, radii: [number, number][]) {
  const stride = teeth * 7;
  const length = Math.max(...radii.map(([y]) => y)) - radii[0][0];
  const geometry = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const section = [[0, 1], [0.075, 1], [0.19, 0.94], [0.39, 0.62], [0.6, 0.57], [0.8, 0.66], [0.94, 0.89]];
  for (let row = 0; row < radii.length; row++) {
    const [y, r] = radii[row];
    for (let col = 0; col < stride; col++) {
      const [fraction, depth] = section[col % 7];
      const a = (Math.floor(col / 7) + fraction) * Math.PI * 2 / teeth + (y - radii[0][0]) / length * turns * Math.PI * 2;
      positions.push(r * depth * Math.cos(a), y, r * depth * Math.sin(a));
      uv.push(col / stride, row / (radii.length - 1));
      if (row < radii.length - 1) {
        const i = row * stride + col;
        const j = row * stride + (col + 1) % stride;
        geometry.addGroup(index.length, 6, col % 7 < 2 ? 1 : 0);
        index.push(i, i + stride, j, j, i + stride, j + stride);
      }
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const groupedIndices = [[], []] as number[][];
  for (const group of geometry.groups) groupedIndices[group.materialIndex ?? 0].push(...index.slice(group.start, group.start + group.count));
  geometry.clearGroups();
  geometry.setIndex(groupedIndices.flat());
  geometry.addGroup(0, groupedIndices[0].length, 0);
  geometry.addGroup(groupedIndices[0].length, groupedIndices[1].length, 1);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, [material, edge]);
  mesh.castShadow = true;
  parent.add(mesh);
}

function screw(parent: THREE.Group, material: THREE.Material, radius: number, x: number, y: number, z: number) {
  const bolt = add(parent, new THREE.CylinderGeometry(radius, radius * 0.85, 0.13, 6), material, x, y, z);
  bolt.rotation.y = Math.PI / 6;
}

function holder(parent: THREE.Group, m: CutMaterials, height: number, horizontal: boolean) {
  if (horizontal) {
    cylinder(parent, m.bright, 0.35, -4.05, 4.2);
    cylinder(parent, m.fixture, 0.73, -4.5, -2.91);
    cylinder(parent, m.fixture, 0.65, 2.94, 4.48);
    cylinder(parent, m.bright, 0.62, -3.12, -2.81);
    cylinder(parent, m.bright, 0.62, 2.82, 3.14);
    return;
  }
  profile(parent, m.bright, [[0, height], [.69, height], [.86, height + .14], [1.04, height + .52], [1.16, height + .6], [1.16, height + .79], [1.08, height + .9], [1.08, height + 1.15], [.87, height + 1.19], [.82, height + 2.37], [0, height + 2.37]]);
  cylinder(parent, m.black, 1.12, height + .93, height + 1.03, 0, 0, .025);
  cylinder(parent, m.fixture, 1.01, height + 1.92, height + 2.53);
  cylinder(parent, m.bright, 1.04, height + 2.42, height + 2.63);
}

export function rotaryTool(tool: THREE.Group, id: string, m: CutMaterials) {
  const spin = new THREE.Group();
  tool.add(spin);
  const radius = millRadius(id);
  if (isHorizontal(id)) {
    const core = new THREE.Group();
    core.rotation.x = Math.PI / 2;
    tool.add(core);
    core.add(spin);
    const halfLength = 2.48;
    const teeth = 16;
    const twist = .12;
    const rings = Array.from({length: 32}, (_, i): [number, number] => [-halfLength + i * halfLength * 2 / 31, i === 0 || i === 31 ? radius - .12 : radius]);
    flutes(spin, m.carbide, m.bright, teeth, twist, [[-halfLength - .001, .43], ...rings, [halfLength + .001, .43]]);
    holder(spin, m, 0, true);
  } else if (id === 'face' || id === 'shell') {
    const hub = id === 'shell' ? .49 : .05;
    profile(spin, m.fixture, [[hub, .11], [radius - .22, .11], [radius - .11, .23], [radius - .11, .72], [radius - .23, .86], [hub, .86], [hub, .11]]);
    cylinder(spin, m.bright, radius * .64, .84, 1.07);
    if (id === 'shell') cylinder(spin, m.black, .35, -.012, .89);
    for (let i = 0; i < (id === 'face' ? 6 : 5); i++) {
      const pocket = new THREE.Group();
      pocket.rotation.y = i * Math.PI * 2 / (id === 'face' ? 6 : 5);
      spin.add(pocket);
      block(pocket, m.black, .43, .33, .51, radius - .22, .21, -.13, .035);
      const tooth = block(pocket, m.insert, .39, .29, .38, radius - .2, .125, .09, .042);
      tooth.rotation.z = -.23;
      screw(pocket, m.black, .071, radius - .22, .27, .09);
    }
    cylinder(spin, m.bright, .59, 1, 1.63);
    holder(spin, m, 1.58, false);
  } else if (isUndercut(id)) {
    const top = id === 'tslot' ? .365 : .82;
    const topRadius = id === 'tslot' ? radius : .47;
    const rings = Array.from({length: 10}, (_, i): [number, number] => [top * i / 9, THREE.MathUtils.lerp(radius, topRadius, i / 9)]);
    flutes(spin, m.carbide, m.bright, id === 'tslot' ? 8 : 6, .04, [[-.016, .05], ...rings, [top + .014, .31]]);
    cylinder(spin, m.bright, .31, top, 2.49);
    holder(spin, m, 2.35, false);
  } else {
    const drill = id === 'drill';
    const cutterRadius = drill ? .59 : radius;
    const rings = Array.from({length: 48}, (_, i): [number, number] => {
      const y = i * (drill ? 2.82 : 2.22) / 47;
      const r = id === 'ball' && y < radius ? Math.sqrt(radius ** 2 - (radius - y) ** 2)
        : drill && y < .32 ? cutterRadius * y / .32 : cutterRadius;
      return [y, r];
    });
    flutes(spin, m.carbide, m.bright, drill ? 2 : id === 'ball' ? 3 : 4, drill ? .86 : .49, [[-.005, .04], ...rings, [rings.at(-1)![0] + .22, cutterRadius]]);
    cylinder(spin, m.bright, cutterRadius, rings.at(-1)![0] + .22, 3.55);
    holder(spin, m, 3.32, false);
  }
  return spin;
}

// Fixed machine frame; the vise and stock slide together along the X guides.
export function millingBed(parent: THREE.Group, m: CutMaterials, vertical: boolean) {
  block(parent, m.black, 24.1, .42, 8.8, 0, -3.1, -.2, .12);
  for (const z of [-3.02, 3.02]) block(parent, m.bright, 23.6, .23, .33, 0, -2.819, z, .046);
  if (vertical) {
    block(parent, m.fixture, 2.3, 11.53, 1.34, 0, 2.67, -5.41, .19);
    for (const x of [-.75, .75]) block(parent, m.bright, .14, 10.19, .12, x, 3.08, -4.69, .031);
    block(parent, m.black, 3.5, .48, 2.5, 0, -3.07, -5.14, .16);
  }
}

/** Non-rotating housing of the Z carriage. Only the spindle/tool turns. */
export function millingZHead(parent: THREE.Group, id: string, m: CutMaterials) {
  const holderTop = id === 'face' || id === 'shell' ? 4.21 : isUndercut(id) ? 4.98 : 5.95;
  block(parent, m.fixture, 1.95, .87, 1.97, 0, holderTop + .28, 0, .115);
  const extension = 4.09 + (id === 'shell' ? .85 : id === 'peripheral' ? SHOULDER_TOOL_Z : 0);
  block(parent, m.fixture, 1.53, .65, extension, 0, holderTop + .37, -.95 - extension / 2, .092);
}

export function millingFixture(parent: THREE.Group, m: CutMaterials) {
  block(parent, m.fixture, 11.5, .47, 8.42, 0, -2.47, 0, .13);
  block(parent, m.black, 10.95, .39, 7.71, 0, -2.08, 0, .10);
  for (const z of [-3.29, 3.29]) {
    block(parent, m.fixture, 9.04, 1.21, .96, 0, -1.58, z, .085);
    block(parent, m.bright, 8.88, .69, .26, 0, -1.22, z - Math.sign(z) * .47, .035);
    block(parent, m.black, 7.72, .055, .035, 0, -.965, z - Math.sign(z) * .597, .007);
    for (const x of [-3.14, 0, 3.14]) {
      screw(parent, m.black, .134, x, -.97, z);
    }
  }
  for (const x of [-4.86, 4.86]) for (const z of [-3.42, 3.42]) screw(parent, m.bright, .22, x, -2.18, z);
}

export function latheFixture(parent: THREE.Group, m: CutMaterials) {
  block(parent, m.fixture, 12.94, .55, 7.24, -.35, -2.95, .08, .1);
  for (const z of [-2.77, 2.68]) block(parent, m.bright, 12.44, .19, .27, -.28, -2.63, z, .044);
  block(parent, m.black, 2.42, 4.72, 5.55, -5.87, -.22, 0, .16);
  const spindle = new THREE.Group();
  spindle.rotation.z = -Math.PI / 2;
  parent.add(spindle);
  const bar = new THREE.Group();
  spindle.add(bar);
  cylinder(bar, m.black, 2.12, -5.12, -4.71);
  cylinder(bar, m.fixture, 2.16, -4.96, -4.19);
  cylinder(bar, m.bright, 2.06, -4.32, -4.12);
  cylinder(bar, m.black, 1.72, -4.14, -4.07);
  for (let i = 0; i < 3; i++) {
    const jaw = new THREE.Group();
    jaw.rotation.y = i * Math.PI * 2 / 3;
    bar.add(jaw);
    block(jaw, m.fixture, .99, .6, .81, 1.59, -3.97, 0, .08);
    block(jaw, m.bright, .43, .46, .66, 1.33, -3.68, 0, .045);
    screw(jaw, m.black, .18, 1.75, -3.63, 0);
  }
  return bar;
}

export function latheSaddle(parent: THREE.Group, m: CutMaterials) {
  const saddle = new THREE.Group();
  parent.add(saddle);
  block(saddle, m.fixture, 2.12, .34, 3.7, -.26, -2.5, 1.75, .075);
  for (const x of [-.97, .45]) block(saddle, m.bright, .14, .1, 3.38, x, -2.3, 1.76, .026);
  return saddle;
}

export function stationaryTool(holder: THREE.Group, id: string, m: CutMaterials) {
  block(holder, m.black, 1.53, .32, 1.47, -.26, -2.14, 1.42, .07);
  block(holder, m.fixture, .92, 1.4, 1.04, -.26, -1.29, 1.52, .08);
  const width = id === 'part' ? .34 : .56;
  block(holder, m.fixture, .83, .69, 2.83, -.26, -.3, 1.82);
  block(holder, m.black, 1.06, .75, .66, -.26, -.31, 3.05);
  const shape = new THREE.Shape();
  if (id === 'part') {
    shape.moveTo(-width / 2, -.03);
    shape.lineTo(width / 2, -.03);
    shape.lineTo(width / 2, .92);
    shape.lineTo(-width / 2, .92);
  } else {
    shape.moveTo(0, -.04);
    shape.lineTo(id === 'thread' ? width * .4 : width * .72, .48);
    shape.lineTo(-.05, .96);
    shape.lineTo(-width * .8, .51);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {depth: .11, bevelEnabled: true, bevelThickness: .025, bevelSize: .024, bevelSegments: 2, steps: 1});
  geo.rotateX(Math.PI / 2);
  add(holder, geo, m.insert, 0, -.016, 0);
  screw(holder, m.black, .08, 0, .02, .5);
}
