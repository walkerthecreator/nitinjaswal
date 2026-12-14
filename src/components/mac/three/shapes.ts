import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function roundedRectPath(path: THREE.Path, w: number, h: number, r: number, cx: number, cy: number) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r);
  path.quadraticCurveTo(x, y, x + r, y);
}

// A closed rounded-rectangle contour with a fixed number of points, so two of them can be lofted.
export function roundedRectPoints(w: number, h: number, r: number, cx: number, cy: number, steps = 8) {
  const corners = [
    [cx + w / 2 - r, cy - h / 2 + r, -90],
    [cx + w / 2 - r, cy + h / 2 - r, 0],
    [cx - w / 2 + r, cy + h / 2 - r, 90],
    [cx - w / 2 + r, cy - h / 2 + r, 180],
  ];
  const points: THREE.Vector2[] = [];
  for (const [x, y, start] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = THREE.MathUtils.degToRad(start + (90 * i) / steps);
      points.push(new THREE.Vector2(x + r * Math.cos(a), y + r * Math.sin(a)));
    }
  }
  return points;
}

// A smooth band joining two contours at different depths: used for the sloped CRT surround.
export function loftRing(outer: THREE.Vector2[], inner: THREE.Vector2[], zOuter: number, zInner: number) {
  const n = outer.length;
  const positions: number[] = [];
  outer.forEach((p) => positions.push(p.x, p.y, zOuter));
  inner.forEach((p) => positions.push(p.x, p.y, zInner));
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    index.push(i, n + j, j, i, n + i, n + j);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function rounded(w: number, h: number, d: number, r: number, segments = 4) {
  return new RoundedBoxGeometry(w, h, d, segments, r);
}

// Move every vertex through `fn`; recomputes normals afterwards.
export function deform(geometry: THREE.BufferGeometry, fn: (v: THREE.Vector3) => void) {
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    fn(v);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// UVs scaled to roughly one unit per 25 cm, so surface noise has the same grain on every part.
export function worldUvs(geometry: THREE.BufferGeometry, metresPerUnit = 0.25) {
  const uv = geometry.attributes.uv;
  if (!uv) return geometry;
  const box = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position as THREE.BufferAttribute);
  const size = box.getSize(new THREE.Vector3());
  // RoundedBoxGeometry maps each face to 0..1, so scale by the largest dimension.
  const scale = Math.max(size.x, size.y, size.z) / metresPerUnit;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
  return geometry;
}
