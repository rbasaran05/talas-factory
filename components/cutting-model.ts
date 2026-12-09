import * as THREE from 'three';
import {BAR_RADIUS, cuttingFrame, isHorizontal, isLathe, millingPose, toolX} from '../lib/cutting-motion.ts';
import {latheStock, millingStock} from './cutting-stock.ts';
import {latheFixture, latheSaddle, millingBed, millingFixture, millingZHead, rotaryTool, stationaryTool, type CutMaterials} from './cutting-hardware.ts';

const steel = (color: number, roughness: number, metalness = .84) => new THREE.MeshStandardMaterial({color, roughness, metalness, envMapIntensity: .95});

export function cuttingMaterials(): CutMaterials {
  return {
    raw: steel(0x9ca8b1, .41, .67),
    cut: steel(0xb5c1ca, .31, .68),
    carbide: steel(0x566277, .35),
    bright: steel(0xb1bdcd, .26),
    fixture: steel(0x435268, .4, .67),
    black: steel(0x1c2631, .43, .53),
    insert: steel(0xbda876, .31, .7),
  };
}

export function buildCuttingModel(model: THREE.Group, id: string, m: CutMaterials) {
  const lathe = isLathe(id);
  const horizontal = isHorizontal(id);
  const tool = new THREE.Group();
  let spin: THREE.Group;
  let saddle: THREE.Group | undefined;
  let table: THREE.Group | undefined;
  let updateStock: (feed: number) => void;
  let lastFeed = -1;
  let lastEngaged = false;
  tool.name = lathe ? 'stationary-insert-holder' : 'spindle-head';
  model.add(tool);
  if (lathe) {
    spin = latheFixture(model, m);
    saddle = latheSaddle(model, m);
    stationaryTool(tool, id, m);
    updateStock = latheStock(spin, id, m.raw);
  } else {
    millingBed(model, m, !horizontal);
    table = new THREE.Group();
    table.name = 'clamped-x-table';
    model.add(table);
    millingFixture(table, m);
    spin = rotaryTool(tool, id, m);
    spin.name = 'rotating-cutting-tool';
    if (!horizontal) millingZHead(tool, id, m);
    updateStock = millingStock(table, id, m.raw, m.cut);
  }
  return (progress: number, force = false) => {
    const mill = lathe ? undefined : millingPose(id, progress);
    const {feed, clearance, angle, engaged} = mill ?? cuttingFrame(id, progress);
    if (force || lastEngaged !== engaged || Math.abs(lastFeed - feed) >= 1 / 112 || (feed !== lastFeed && (feed === 0 || feed === 1))) {
      // Mesh updates have a lower cadence than spindle rotation and camera movement.
      lastFeed = feed;
      lastEngaged = engaged;
      updateStock(feed);
    }
    const x = toolX(id, feed);
    if (lathe) {
      const depth = id === 'part' ? .78 * feed : id === 'thread' ? .25 : .33;
      const z = BAR_RADIUS - depth + clearance * 1.42;
      tool.position.set(x, 0, z);
      spin.rotation.y = angle;
      if (saddle) saddle.position.x = x;
    } else if (mill && table) {
      table.position.x = mill.tableX;
      tool.position.set(mill.toolX, mill.toolY, mill.toolZ);
      spin.rotation.y = angle;
    }
    return {engaged};
  };
}
