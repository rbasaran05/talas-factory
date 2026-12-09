/** One shared lock for native dialogs, including dialogs opened inside another dialog. */
const locks = new Set<object>();
let restore: (() => void) | undefined;
export function acquirePageScrollLock(token: object, doc: Document = document, win: Window = window) {
  if (locks.has(token)) return () => releasePageScrollLock(token);
  if (!locks.size) {
    const body = doc.body, root = doc.documentElement;
    const x = win.scrollX, y = win.scrollY;
    const properties = ['position','top','left','width','overflow','padding-right'] as const;
    const original = properties.map(key => [key, body.style.getPropertyValue(key), body.style.getPropertyPriority(key)]);
    const rootOverflow = [root.style.getPropertyValue('overflow'), root.style.getPropertyPriority('overflow')];
    const gap = Math.max(0, win.innerWidth - root.clientWidth);
    const padding = parseFloat(win.getComputedStyle(body).paddingRight) || 0;
    body.style.setProperty('position','fixed');
    body.style.setProperty('top',`${-y}px`);
    body.style.setProperty('left',`${-x}px`);
    body.style.setProperty('width','100%');
    body.style.setProperty('overflow','hidden');
    if (gap) body.style.setProperty('padding-right',`${padding + gap}px`);
    root.style.setProperty('overflow','hidden');
    restore = () => {
      for (const [key,value,priority] of original) value ? body.style.setProperty(key,value,priority) : body.style.removeProperty(key);
      rootOverflow[0] ? root.style.setProperty('overflow',rootOverflow[0],rootOverflow[1]) : root.style.removeProperty('overflow');
      // Avoid a site's smooth-scroll rule animating restoration.
      const behavior = [root.style.getPropertyValue('scroll-behavior'),root.style.getPropertyPriority('scroll-behavior')];
      root.style.setProperty('scroll-behavior','auto','important');
      win.scrollTo(x,y);
      behavior[0] ? root.style.setProperty('scroll-behavior',behavior[0],behavior[1]) : root.style.removeProperty('scroll-behavior');
    };
  }
  locks.add(token);
  return () => releasePageScrollLock(token);
}
function releasePageScrollLock(token: object) {
  if (!locks.delete(token) || locks.size) return;
  restore?.(); restore = undefined;
}

/** Whether an element within the active dialog can consume this gesture. */
export function canConsumeScroll(target: Element | null, boundary: HTMLElement, dx: number, dy: number) {
  for (let node = target; node && boundary.contains(node); node = node.parentElement) {
    const style = getComputedStyle(node);
    if (Math.abs(dy) >= Math.abs(dx)) {
      if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight && (dy < 0 ? node.scrollTop > 0 : node.scrollTop + node.clientHeight < node.scrollHeight - 1)) return true;
    } else if (/(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth && (dx < 0 ? node.scrollLeft > 0 : node.scrollLeft + node.clientWidth < node.scrollWidth - 1)) return true;
    if (node === boundary) break;
  }
  return false;
}
