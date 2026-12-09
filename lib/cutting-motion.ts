export const CUT_DURATION = 12;
export const STOCK_EDGE = 4;
export const MILL_START = -6.05;
export const MILL_END = 6.05;
export const TURN_START = 3.45;
export const BAR_END = 3.305;
export const TURN_END = -1.85;
export const BAR_RADIUS = 1.22;
export const THREAD_PITCH = 0.59;

export type CutStage = 'approach' | 'cut' | 'withdraw';

export interface CutFrame {
  stage: CutStage;
  feed: number;
  clearance: number;
  angle: number;
  engaged: boolean;
}

export const isLathe = (id: string) => id === 'turn' || id === 'part' || id === 'thread';
export const isHorizontal = (id: string) => id === 'cylindrical';
export const isSideMilling = (id: string) => id === 'peripheral';
export const SHOULDER_Z = 1.82;
export const SHOULDER_FLOOR = -.94;
const SHOULDER_BITE = .33;
export const SHOULDER_TOOL_Z = SHOULDER_Z + .6 - SHOULDER_BITE;
export const isUndercut = (id: string) => id === 'tslot' || id === 'dovetail';
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => n * n * (3 - 2 * n);
const trapFeed = (p: number) => {
 const ramp = .045, scale = 1 / (1 - ramp);
 if (p < ramp) return p * p * scale / (2 * ramp);
 if (p > 1 - ramp) return 1 - (1 - p) ** 2 * scale / (2 * ramp);
 return (p - ramp / 2) * scale;
};
export const toolX = (id: string, feed: number) => {
 if (id === 'part') return .95;
 if (id === 'drill') return 0;
 if (isLathe(id)) return TURN_START + (TURN_END - TURN_START) * feed;
 if (id === 'endmill' || id === 'ball' || isSideMilling(id)) return 4.95 * (2 * feed - 1);
 return MILL_START + (MILL_END - MILL_START) * feed;
};

export function millRadius(id: string) {
  if (id === 'face') return 2;
  if (id === 'shell') return 1.52;
  if (isHorizontal(id)) return 1.38;
  if (id === 'ball') return 0.8;
  if (isUndercut(id)) return 0.89;
  return 0.6;
}

/** The material-contact footprint at the raw top, not the cutter body radius. */
export function millingReach(id: string) {
  const radius = millRadius(id);
  const profileOffset = isSideMilling(id) ? radius - SHOULDER_BITE : isHorizontal(id) ? .99 : id === 'ball' ? .25 : id === 'tslot' ? .42 : id === 'dovetail' ? .48 : 0;
  return Math.sqrt(Math.max(0, radius ** 2 - profileOffset ** 2));
}

export function cuttingFrame(id: string, progress: number): CutFrame {
  const p = clamp(progress);
  const stage = p < 0.19 ? 'approach' : p < 0.81 ? 'cut' : 'withdraw';
  const linearFeed = clamp((p - 0.19) / 0.62);
  const feed = isLathe(id) ? linearFeed : trapFeed(linearFeed);
  const clearance = stage === 'approach' ? 1 - ease(p / 0.19) : stage === 'withdraw' ? ease((p - 0.81) / 0.19) : 0;
  const reach = millingReach(id);
  const x = toolX(id, feed);
  const engaged = stage === 'cut' && (id === 'part' || id === 'drill'
    ? feed > 0
    : isLathe(id) ? x <= BAR_END + .045 : Math.abs(x) < STOCK_EDGE + reach);
  const rate = id === 'thread' ? (TURN_START - TURN_END) * Math.PI * 2 / (THREAD_PITCH * 0.62) : (isLathe(id) ? 39 : 64);
  return {stage, feed, clearance, engaged, angle: (p - 0.19) * rate};
}

/**
 * X travel is expressed by the clamped table, not by a floating spindle.
 * For drilling only the spindle's vertical axis moves.
 */
export function millingPose(id: string, progress: number) {
  const frame = cuttingFrame(id, progress);
  const horizontal = isHorizontal(id), side = isSideMilling(id), z = side ? SHOULDER_TOOL_Z : id === 'shell' ? .85 : 0;
  const localX = toolX(id, frame.feed), tableX = localX === 0 ? 0 : -localX;
  const depth = id === 'drill' ? -1.45 * frame.feed : horizontal ? .99 : side ? -.91 : id === 'endmill' ? -.77 : id === 'ball' ? -.55 : isUndercut(id) ? -.94 : -.31;
  // At the exit the remaining stock is on the inner side of the cutting edge.
  const radius = id === 'drill' ? .59 * Math.min(1, 1.45 * frame.feed / .32) : millingReach(id);
  const contactX = Math.max(-STOCK_EDGE, Math.min(STOCK_EDGE, localX + radius * .82));
  const contactZ = horizontal ? .3 : id === 'drill' ? radius * .28 : id === 'tslot' ? .42 : id === 'dovetail' ? .48 : Math.min(radius * .5, Math.sqrt(Math.max(0, radius ** 2 - (contactX - localX) ** 2)) * .7);
  return {...frame, tableX, toolX: 0, toolY: depth + frame.clearance * (isUndercut(id) ? 1.36 : 1.55), toolZ: z,
    chipX: contactX + tableX, chipY: side ? -.36 : isUndercut(id) ? -.32 : .035, chipZ: side ? shoulderWallZ(contactX, frame.feed) : z + contactZ};
}

/** The vertical shoulder retreats only behind the end mill's sideways sweep. */
export function shoulderWallZ(x: number, feed: number) {
 const dx = Math.max(0, x - toolX('peripheral', feed));
 const r = millRadius('peripheral');
 return Math.min(SHOULDER_Z, SHOULDER_TOOL_Z - Math.sqrt(Math.max(0, r * r - dx * dx)));
}

/** Height of the remaining swept top surface. Coordinates are for a normalized teaching scene. */
export function milledHeight(id: string, x: number, z: number, feed: number, footprintZ = z) {
  const radius = millRadius(id);
  const frontier = toolX(id, feed);
  const dx = Math.max(0, x - frontier);
  if (isSideMilling(id)) return z > shoulderWallZ(x, feed) ? SHOULDER_FLOOR : 0;
  if (isHorizontal(id)) {
    const halfLength = 2.48;
    return Math.abs(z) <= halfLength ? Math.min(0, 0.99 - Math.sqrt(Math.max(0, radius ** 2 - dx ** 2))) : 0;
  }
  const distance = Math.hypot(dx, footprintZ);
  if (distance >= radius) return 0;
  if (id === 'ball') return Math.min(0, 0.25 - Math.sqrt(radius ** 2 - distance ** 2));
  return id === 'endmill' ? -0.77 : -0.31;
}

export function turnedRadius(id: string, x: number, theta: number, feed: number) {
  const frontier = toolX(id, feed);
  if (id === 'part') {
    return BAR_RADIUS - 0.78 * feed * clamp((0.183 - Math.abs(x - frontier)) / 0.025);
  }
  const ground = clamp((x - frontier + 0.053) / 0.095);
  if (id === 'turn') return BAR_RADIUS - ground * 0.33;
  const phase = Math.PI / 2 + (TURN_START - x) * Math.PI * 2 / THREAD_PITCH;
  const delta = Math.abs(Math.atan2(Math.sin(theta - phase), Math.cos(theta - phase)));
  return BAR_RADIUS - ground * 0.25 * (1 - clamp(delta / 2.05));
}

/** Stateless timing so pausing and seeking won't leave phantom chips in flight. */
export function chipEmission(id: string, elapsed: number, slot: number) {
  if (!cuttingFrame(id, elapsed / CUT_DURATION).engaged) return null;
  const period = .59 + (slot % 4) * .077;
  const stagger = (slot * .061) % period;
  const birth = Math.floor((elapsed + stagger) / period) * period - stagger;
  const age = elapsed - birth;
  if (birth < 0 || age > .22 + (slot % 3) * .036 || !cuttingFrame(id, birth / CUT_DURATION).engaged) return null;
  const progress = birth / CUT_DURATION;
  if (!isLathe(id)) {
    const pose = millingPose(id, progress);
    return {age, x: pose.chipX, y: pose.chipY, z: pose.chipZ};
  }
  const {feed} = cuttingFrame(id, progress);
  const radial = id === 'part' ? .78 * feed : id === 'thread' ? .25 : .33;
  return {age, x: toolX(id, feed), y: .06, z: BAR_RADIUS - radial + .07};
}
