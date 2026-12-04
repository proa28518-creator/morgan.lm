// scenes/props/toy_car.js: the little red toy car of the memory test (SHOT_PLAN C13/C14 hero prop).
// A 1960s wooden toy sedan, palm-sized, with a white "HM-1" plate on its back. Origin = the grip (under the body centre).
// opts: color (body), plate (text on the plate).
import { THREE, flat, basic, part, finish, canvasTex } from '../../../../cartoon/engine/props/_kit.js';
export const free = true;

export function build(o = {}) {
  const g = new THREE.Group(); g.name = 'prop.toy_car';
  const body = flat(o.color ?? '#b03a2e', '#7c271e');
  const dark = flat('#2c2c30', '#17171a');
  const glass = basic('#bcd6de');
  // lower body + cabin
  const base = part(new THREE.BoxGeometry(.34, .11, .6), body, .016); base.position.set(0, .1, 0); g.add(base);
  const cabin = part(new THREE.BoxGeometry(.3, .1, .32), body, .016); cabin.position.set(0, .2, -.02); g.add(cabin);
  const winF = new THREE.Mesh(new THREE.BoxGeometry(.26, .07, .02), glass); winF.position.set(0, .21, .145); g.add(winF);
  const winB = new THREE.Mesh(new THREE.BoxGeometry(.26, .07, .02), glass); winB.position.set(0, .21, -.185); g.add(winB);
  // wheels
  for (const [x, z] of [[-.17, .19], [.17, .19], [-.17, -.19], [.17, -.19]]) {
    const w = part(new THREE.CylinderGeometry(.055, .055, .03, 14), dark, .01); w.rotation.z = Math.PI / 2; w.position.set(x, .055, z); g.add(w);
  }
  // the plate: white card on the back (-Z end) with HM-1 printed
  const plateTex = canvasTex(128, 48, (c, W, H) => { c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, W, H); c.fillStyle = '#22242c'; c.font = `900 ${H * .62}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.plate || 'HM-1', W / 2, H / 2 + 2); });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.17, .064), basic('#ffffff', { map: plateTex })); plate.position.set(0, .1, -.305); plate.rotation.y = Math.PI; g.add(plate);
  return finish(g, { roof: [0, .26, -.02], plate: [0, .1, -.31] });
}
