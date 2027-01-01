import {
  BoxGeometry, CanvasTexture, Color, ConeGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion,
  RingGeometry, Vector3,
} from 'three/webgpu';
import { SPACING } from './roadLine.js';

const COUNT = 64;
const GREEN = new Color(0x12c96f);
const YELLOW = new Color(0xffd23c);
const RED = new Color(0xff3547);
const WHITE = new Color(0xffffff);

// Writing that lies on the road, readable from the car.
const signs = new Map();
function sign(text, color) {
  const id = `${text}/${color}`;
  if (!signs.has(id)) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = `#${new Color(color).getHexString()}`;
    ctx.fillRect(0, 108, 512, 20);
    ctx.font = 'italic 800 84px Barlow, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#0b1625';
    ctx.strokeText(text, 256, 84, 490);
    ctx.fillText(text, 256, 84, 490);
    signs.set(id, canvas);
  }
  return signs.get(id);
}

const overlay = (opacity) =>
  new MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity, depthWrite: false, side: DoubleSide, fog: false,
    // The tarmac of Schlieren is drawn with an offset too, so this one must be stronger.
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });

// Lane preview, target point and turn-in gate, drawn on the road.
export function createGuide(scene) {
  const root = new Group();
  root.name = 'steering guide';
  const dashes = new InstancedMesh(new BoxGeometry(1, 0.012, 1), overlay(0.82), COUNT);
  dashes.frustumCulled = false;
  const target = new Group();
  const flat = new RingGeometry(0.62, 0.86, 36).rotateX(-Math.PI / 2);
  target.add(new Mesh(flat, overlay(0.95)), new Mesh(new RingGeometry(0, 0.24, 20).rotateX(-Math.PI / 2), overlay(0.95)));
  target.children[1].material.color.set(0xff3547);
  for (const { material } of target.children) material.depthTest = false;
  const gate = new Mesh(new PlaneGeometry(1, 0.9).rotateX(-Math.PI / 2), overlay(0.85));
  const posts = new InstancedMesh(new BoxGeometry(0.12, 1.3, 0.12), overlay(0.9), 2);
  posts.frustumCulled = false;
  // One lasting material per text. Exchanging textures while driving stalls some graphics drivers.
  const papers = new Map();
  const paper = (text, color) => {
    const id = `${text}/${color}`;
    if (!papers.has(id)) {
      const material = overlay(0.95);
      material.map = new CanvasTexture(sign(text, color));
      papers.set(id, material);
    }
    return papers.get(id);
  };
  const marks = Array.from({ length: 6 }, () => {
    const mark = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), paper('GAS', 0x12c96f));
    mark.visible = false;
    return mark;
  });
  // The inside of the bend that the car should touch.
  const apex = new Mesh(new ConeGeometry(0.3, 0.95, 12), new MeshBasicMaterial({ color: 0x35a7ff, fog: false }));
  // Outlines of the car on the way of the instructor.
  const ghosts = new InstancedMesh(new RingGeometry(0.62, 0.72, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), overlay(0.75), 24);
  ghosts.frustumCulled = false;
  ghosts.setColorAt(0, WHITE);
  ghosts.count = 0;
  root.add(dashes, target, gate, posts, apex, ghosts, ...marks);
  for (const mesh of [dashes, gate, posts, ghosts, ...marks, ...target.children]) mesh.renderOrder = 3;
  scene.add(root);

  const matrix = new Matrix4();
  const turn = new Quaternion();
  const from = new Vector3();
  const to = new Vector3();
  const size = new Vector3();
  const color = new Color();
  const up = new Vector3(0, 1, 0);
  const look = new Matrix4();

  function line(points) {
    const count = Math.max(0, points.length - 1);
    for (let i = 0; i < count; i++) {
      const a = points[i];
      const b = points[i + 1];
      from.set(a.x, a.y + 0.06, a.z);
      to.set(b.x, b.y + 0.06, b.z);
      const length = from.distanceTo(to);
      turn.setFromRotationMatrix(look.lookAt(from, to, up));
      size.set(0.34 * (1 - (0.35 * i) / 26), 1, length * 0.62);
      matrix.compose(from.lerp(to, 0.5), turn, size);
      dashes.setMatrixAt(i, matrix);
      const load = a.load;
      if (a.color !== undefined) color.setHex(a.color);
      else if (load < 0.9) color.lerpColors(GREEN, YELLOW, Math.max(0, (load - 0.55) / 0.35));
      else color.lerpColors(YELLOW, RED, Math.min(1, (load - 0.9) / 0.2));
      dashes.setColorAt(i, color);
    }
    dashes.count = count;
    dashes.instanceMatrix.needsUpdate = true;
    if (dashes.instanceColor) dashes.instanceColor.needsUpdate = true;
  }
  function write(list, width) {
    apex.visible = false;
    marks.forEach((mark, i) => {
      const entry = list.filter(({ text }) => text)[i];
      mark.visible = !!entry;
      if (!entry) return;
      mark.material = paper(entry.text, entry.color);
      const y = (entry.y ?? 0) + 0.08;
      from.set(entry.x, y, entry.z);
      to.set(entry.x + entry.tx, y, entry.z + entry.tz);
      mark.position.copy(from);
      mark.quaternion.setFromRotationMatrix(look.lookAt(from, to, up));
      mark.scale.set(width, 1, width * 0.55);
    });
    const inside = list.find((entry) => entry.apex);
    if (inside) {
      apex.visible = true;
      const offset = inside.apex * (inside.offset ?? 1.15);
      apex.position.set(inside.x - inside.tz * offset, (inside.y ?? 0) + 0.48, inside.z + inside.tx * offset);
    }
  }

  function outline(list) {
    ghosts.count = Math.min(24, list.length);
    for (let i = 0; i < ghosts.count; i++) {
      const g = list[i];
      turn.setFromAxisAngle(up, g.heading);
      matrix.compose(from.set(g.x, 0.1, g.z), turn, size.set(1.9, 1, 4.2));
      ghosts.setMatrixAt(i, matrix);
      ghosts.setColorAt(i, color.setHex(g.color ?? 0xffffff));
    }
    ghosts.instanceMatrix.needsUpdate = true;
    if (ghosts.instanceColor) ghosts.instanceColor.needsUpdate = true;
  }

  // Create the colour buffer before the first draw.
  dashes.setColorAt(0, GREEN);
  dashes.count = 0;

  return {
    update(driver, vehicle, school) {
      const active = driver && !vehicle.finished;
      root.visible = !!active;
      if (!active) return;
      if (school?.active) {
        line(school.path(vehicle));
        write(school.marks(vehicle), 6.5);
        outline(school.ghosts);
        target.visible = gate.visible = posts.visible = false;
        return;
      }
      ghosts.count = 0;
      line(driver.preview(vehicle));
      write(driver.marks(vehicle), 3.6);
      const { scheme, aim } = driver;
      target.visible = scheme === 'aim';
      if (target.visible) {
        from.set(Math.sin(aim.angle) * aim.distance, 0, -Math.cos(aim.angle) * aim.distance);
        from.applyQuaternion(vehicle.rotation).add(vehicle.position);
        const contact = vehicle.stage?.contact(from, vehicle.distance + aim.distance * Math.cos(aim.angle));
        const onRoad = contact && Math.abs(contact.lateral ?? 0) < (contact.width ?? 1e9) / 2 + 3;
        target.position.set(from.x, (onRoad ? contact.height : from.y) + 0.1, from.z);
        target.scale.setScalar(0.7 + aim.distance * 0.045);
      }
      const note = scheme === 'codriver' ? driver.note[0] : null;
      const away = note ? note.start - driver.here : Infinity;
      gate.visible = posts.visible = away > -4 && away < 130;
      if (gate.visible) {
        const p = driver.line.points[Math.round(note.start / SPACING)];
        const seconds = away / Math.max(6, vehicle.speed);
        color.copy(Math.abs(seconds) <= 0.25 ? GREEN : seconds > 0 && seconds < 0.55 ? YELLOW : WHITE);
        from.set(p.x, p.y + 0.07, p.z);
        to.set(p.x + p.tx, p.y + 0.07, p.z + p.tz);
        turn.setFromRotationMatrix(look.lookAt(from, to, up));
        gate.position.copy(from);
        gate.quaternion.copy(turn);
        gate.scale.set(p.width - 0.3, 1, 1);
        gate.material.color.copy(color);
        posts.material.color.copy(color);
        for (const side of [-1, 1]) {
          const offset = side * (p.width / 2 - 0.1);
          matrix.makeTranslation(p.x - p.tz * offset, p.y + 0.65, p.z + p.tx * offset);
          posts.setMatrixAt((side + 1) / 2, matrix);
        }
        posts.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
