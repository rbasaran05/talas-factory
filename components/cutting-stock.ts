import * as THREE from 'three';
import {BAR_END, BAR_RADIUS, clamp, isSideMilling, milledHeight, SHOULDER_FLOOR, shoulderWallZ, STOCK_EDGE, toolX, turnedRadius} from '../lib/cutting-motion.ts';

type Point = readonly [number, number, number];
type Sample = (u: number, v: number, feed: number) => Point;
export type StockUpdate = (feed: number) => void;

function surface(group: THREE.Group, width: number, height: number, material: THREE.Material, sample: Sample, reverse = false): StockUpdate {
  const points = new Float32Array((width + 1) * (height + 1) * 3);
  const uv = new Float32Array((width + 1) * (height + 1) * 2);
  const index: number[] = [];
  for (let row = 0; row <= height; row++) {
    for (let col = 0; col <= width; col++) {
      const i = row * (width + 1) + col;
      uv[2 * i] = col / width;
      uv[2 * i + 1] = row / height;
      if (row < height && col < width) {
        const j = i + width + 1;
        if (reverse) index.push(i, j, i + 1, i + 1, j, j + 1);
        else index.push(i, i + 1, j, i + 1, j + 1, j);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(points, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  return (feed) => {
    for (let row = 0, i = 0; row <= height; row++) {
      for (let col = 0; col <= width; col++, i++) {
        const [x, y, z] = sample(col / width, row / height, feed);
        position.setXYZ(i, x, y, z);
      }
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

const halfDepth = 2.73;
const bottom = -1.64;
const lerp = THREE.MathUtils.lerp;

export function millingStock(parent: THREE.Group, id: string, metal: THREE.Material, cut: THREE.Material): StockUpdate {
  const updates: StockUpdate[] = [];
  const stock = new THREE.Group();
  parent.add(stock);
  const radialOffset = id === 'shell' ? 0.85 : 0;
  const heightAt = (x: number, z: number, f: number) => milledHeight(id, x, z, f, z - radialOffset);
  updates.push(surface(stock, 1, 1, metal, (u, v) => [lerp(-4, 4, u), bottom, lerp(-halfDepth, halfDepth, v)]));
  for (const sign of [-1, 1]) {
    updates.push(surface(stock, 88, 1, metal, (u, v, f) => {
      const x = lerp(-4, 4, u);
      const z = sign * halfDepth;
      return [x, lerp(bottom, heightAt(x, z, f), v), z];
    }, sign < 0));
  }
  if (isSideMilling(id)) {
    // An existing relief exposes the wall. The vertical cutter only trims its flank.
    updates.push(surface(stock, 112, 1, metal, (u, v, f) => {
      const x = lerp(-4, 4, u);
      return [x, 0, lerp(-halfDepth, shoulderWallZ(x, f), v)];
    }, true));
    updates.push(surface(stock, 112, 1, cut, (u, v, f) => {
      const x = lerp(-4, 4, u);
      return [x, lerp(SHOULDER_FLOOR, 0, v), shoulderWallZ(x, f)];
    }));
    updates.push(surface(stock, 112, 1, metal, (u, v, f) => {
      const x = lerp(-4, 4, u);
      return [x, SHOULDER_FLOOR, lerp(shoulderWallZ(x, f), halfDepth, v)];
    }, true));
    for (const x of [-4, 4]) {
      updates.push(surface(stock, 1, 1, metal, (u, v) => [x, lerp(bottom, SHOULDER_FLOOR, v), lerp(-halfDepth, halfDepth, u)], x > 0));
      updates.push(surface(stock, 1, 1, metal, (u, v, f) => [x, lerp(SHOULDER_FLOOR, 0, v), lerp(-halfDepth, shoulderWallZ(x, f), u)], x > 0));
    }
  } else if (id === 'tslot' || id === 'dovetail') {
    // Each strip is a face of the prepared channel or its progressively widened profile.
    const narrow = id === 'tslot' ? 0.42 : 0.48;
    const profile = (index: number, wide: number): readonly [number, number] => [
      [-halfDepth, 0], [-narrow, 0], [-narrow, id === 'tslot' ? -0.57 : -0.12],
      [-wide, id === 'tslot' ? -0.57 : -0.91], [-wide, -0.94], [wide, -0.94],
      [wide, id === 'tslot' ? -0.57 : -0.91], [narrow, id === 'tslot' ? -0.57 : -0.12], [narrow, 0], [halfDepth, 0]
    ][index] as [number, number];
    const widthAt = (x: number, f: number) => {
      const dx = Math.max(0, x - toolX(id, f));
      return Math.max(narrow, Math.sqrt(Math.max(0, 0.89 ** 2 - dx ** 2)));
    };
    for (let index = 0; index < 9; index++) {
      const material = index === 0 || index === 8 ? metal : cut;
      updates.push(surface(stock, 112, 1, material, (u, v, f) => {
        const x = lerp(-4, 4, u);
        const a = profile(index, widthAt(x, f));
        const b = profile(index + 1, widthAt(x, f));
        return [x, lerp(a[1], b[1], v), lerp(a[0], b[0], v)];
      }, true));
    }
    const neck = id === 'tslot' ? -0.57 : -0.12;
    const lower = id === 'tslot' ? -0.57 : -0.91;
    for (const x of [-4, 4]) {
      updates.push(surface(stock, 1, 1, metal, (u, v) => [x, lerp(bottom, -.94, v), lerp(-halfDepth, halfDepth, u)], x > 0));
      for (const side of [-1, 1]) {
        for (const [lo, hi] of [[-.94, lower], [lower, neck], [neck, 0]]) {
          if (lo === hi) continue;
          updates.push(surface(stock, 1, 1, metal, (u, v, f) => {
            const y = lerp(lo, hi, v);
            const wide = widthAt(x, f);
            const inner = hi <= lower ? wide : lo >= neck ? narrow : lerp(wide, narrow, v);
            return [x, y, side * lerp(inner, halfDepth, u)];
          }, x * side > 0));
        }
      }
    }
  } else if (id === 'drill') {
    const radius = 0.59;
    const bore = (f: number) => Math.min(radius, radius * f * 1.45 / 0.32);
    const wall = (f: number) => Math.max(0, f * 1.45 - 0.32);
    const polar = (v: number) => {
      // Match the outer ring to the four stock corners, then reuse its rays for the bore.
      const quarter = v * 4;
      const n = 2 * (quarter - Math.floor(quarter)) - 1;
      const side = Math.floor(quarter) % 4;
      const x = side === 0 ? STOCK_EDGE : side === 2 ? -STOCK_EDGE : side === 1 ? -n * STOCK_EDGE : n * STOCK_EDGE;
      const z = side === 1 ? halfDepth : side === 3 ? -halfDepth : side === 0 ? n * halfDepth : -n * halfDepth;
      const length = Math.hypot(x, z);
      return [x / length, z / length] as const;
    };
    updates.push(surface(stock, 10, 96, metal, (u, v, f) => {
      const [x, z] = polar(v);
      const edge = Math.min(STOCK_EDGE / Math.abs(x), halfDepth / Math.abs(z));
      const r = lerp(bore(f), edge, u);
      return [x * r, 0, z * r];
    }, true));
    updates.push(surface(stock, 1, 96, cut, (u, v, f) => {
      const [x, z] = polar(v);
      return [x * bore(f), -wall(f) * u, z * bore(f)];
    }));
    updates.push(surface(stock, 6, 96, cut, (u, v, f) => {
      const [x, z] = polar(v);
      return [x * u * bore(f), -lerp(f * 1.45, wall(f), u), z * u * bore(f)];
    }, true));
    for (const x of [-4, 4]) {
      updates.push(surface(stock, 1, 1, metal, (u, v) => [x, lerp(bottom, 0, v), lerp(-halfDepth, halfDepth, u)], x > 0));
    }
  } else {
    const top = metal.clone() as THREE.MeshStandardMaterial;
    top.vertexColors = true;
    updates.push(surface(stock, 112, 72, top, (u, v, f) => {
      const x = lerp(-4, 4, u);
      const z = lerp(-halfDepth, halfDepth, v);
      return [x, heightAt(x, z, f), z];
    }, true));
    const geom = (stock.children.at(-1) as THREE.Mesh).geometry;
    const pos = geom.getAttribute('position');
    const tones = new Float32Array(pos.count * 3);
    const gray = new THREE.BufferAttribute(tones, 3).setUsage(THREE.DynamicDrawUsage);
    geom.setAttribute('color', gray);
    updates.push(() => {
      for (let i = 0; i < pos.count; i++) {
        const shade = 0.78 + clamp(-pos.getY(i) * 26) * 0.22;
        gray.setXYZ(i, shade, shade, shade);
      }
      gray.needsUpdate = true;
    });
    for (const x of [-4, 4]) {
      updates.push(surface(stock, 72, 1, metal, (u, v, f) => {
        const z = lerp(-halfDepth, halfDepth, u);
        return [x, lerp(bottom, heightAt(x, z, f), v), z];
      }, x > 0));
    }
  }
  return f => updates.forEach(update => update(f));
}

export function latheStock(bar: THREE.Group, id: string, metal: THREE.Material): StockUpdate {
  const angle = (v: number) => v * Math.PI * 2;
  const endX = BAR_END;
  const start = -3.85;
  const outer = surface(bar, id === 'thread' ? 176 : 116, 84, metal, (u, v, f) => {
    const x = lerp(start, endX, u);
    const r = Math.min(turnedRadius(id, x, angle(v), f), BAR_RADIUS - Math.max(0, 0.045 - Math.min(x - start, endX - x)));
    return [r * Math.cos(angle(v)), x, r * Math.sin(angle(v))];
  });
  const ends = [start, endX].map(x => surface(bar, 5, 84, metal, (u, v, f) => {
    const r = u * Math.min(BAR_RADIUS - 0.045, turnedRadius(id, x, angle(v), f));
    return [r * Math.cos(angle(v)), x, r * Math.sin(angle(v))];
  }, x === endX));
  return f => {
    outer(f);
    ends.forEach(update => update(f));
  };
}
