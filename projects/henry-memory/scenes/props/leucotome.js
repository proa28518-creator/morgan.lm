// scenes/props/leucotome.js: Dr Scoville's leucotome, Hartford 1953 (SHOT_PLAN C10 hero prop).
// A slim silver brain knife: a flat handle in the grip, a long thin blade forward (+Z), the tip is the socket the camera pushes to.
// Origin = the grip. opts: color (steel), handle (dark grip colour).
import { THREE, flat, part, finish } from '../../../../cartoon/engine/props/_kit.js';
export const free = true;

export function build(o = {}) {
  const g = new THREE.Group(); g.name = 'prop.leucotome';
  const steel = flat(o.color ?? '#c9ccd4', '#8f939e');
  const gripM = flat(o.handle ?? '#3a3230', '#241e1c');
  // handle: a flattened bar running back from the grip
  const handle = part(new THREE.BoxGeometry(.055, .09, .34), gripM, .012); handle.position.set(0, 0, -.15); g.add(handle);
  const collar = part(new THREE.CylinderGeometry(.045, .045, .05, 12), steel, .01); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0, .03); g.add(collar);
  // blade: long, thin, slightly widening then pointed; lies in the XZ plane so it reads edge-on from the side, flat from above
  const blade = part(new THREE.BoxGeometry(.016, .075, .52), steel, .008); blade.position.set(0, 0, .31); g.add(blade);
  const tip = part(new THREE.CylinderGeometry(.001, .0375, .14, 4), steel, .006); tip.rotation.x = Math.PI / 2; tip.rotation.y = Math.PI / 4; tip.position.set(0, 0, .63); g.add(tip);
  return finish(g, { tip: [0, 0, .7], heel: [0, 0, -.32] });
}
