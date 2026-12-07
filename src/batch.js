// Static detail built from many small shapes, drawn as one mesh per material.
// Add shapes with their place in the parent's space, then build() once.
import * as THREE from 'three';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();

export class Batch {
  constructor() { this.by = new Map(); }

  // geo is taken over (and changed); rot is [x, y, z] radians.
  add(geo, mat, x = 0, y = 0, z = 0, rot = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (rot) q.setFromEuler(e.set(rot[0], rot[1], rot[2])); else q.identity();
    g.applyMatrix4(m4.compose(v.set(x, y, z), q, one));
    if (!this.by.has(mat)) this.by.set(mat, []);
    this.by.get(mat).push(g);
    return this;
  }
  box(w, h, d, mat, x, y, z, rot) { return this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rot); }
  // A cylinder standing on y unless turned; `axis` 'x' or 'z' lays it along that axis.
  cyl(r0, r1, len, mat, x, y, z, axis = 'y', seg = 10) {
    const g = new THREE.CylinderGeometry(r0, r1, len, seg);
    if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, mat, x, y, z);
  }

  build(parent, layer = 0) {
    const out = [];
    for (const [mat, geos] of this.by) {
      const merged = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) {
        const size = name === 'uv' ? 2 : 3;
        let n = 0;
        for (const g of geos) n += g.attributes.position.count;
        const arr = new Float32Array(n * size);
        let o = 0;
        for (const g of geos) {
          const a = g.attributes[name];
          if (a) arr.set(a.array, o);
          o += g.attributes.position.count * size;
        }
        merged.setAttribute(name, new THREE.BufferAttribute(arr, size));
      }
      for (const g of geos) g.dispose();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.layers.set(layer);
      parent.add(mesh);
      out.push(mesh);
    }
    this.by.clear();
    return out;
  }
}
