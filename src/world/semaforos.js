/* ============================================================
   Semáforos de las cuatro esquinas de la plaza y cableado aéreo (G056)
   ============================================================ */
// Regla sacada de las fotos (con_36: Madero y Constitución; sar_36: Sarmiento y 3 de Febrero; esq_sc: Sarmiento y Constitución):
// cada calle que entra a una esquina tiene su columna en la esquina de enfrente, a la derecha del sentido de circulación.
// Columna gris oscuro de ~5,9 m, brazo que cruza hacia el centro de la calle con un cabezal colgado y otro cabezal más bajo
// en la columna; los dos miran a los autos que llegan. Rojo arriba, amarillo al medio, verde abajo.
// SUPUESTO: la esquina de Madero y 3 de Febrero no tiene foto que la muestre; se aplica la misma regla.
// Sentidos de circulación: los mismos que usa vehiculos.js (OSM). Grupo 0 = calles a lo largo de z (Madero, Sarmiento),
// grupo 1 = calles a lo largo de x (Constitución, 3 de Febrero).
const SEMA_CALLES = [
  { axis: 'z', c: RC, dir: -1, g: 0 },   // Madero
  { axis: 'z', c: -RC, dir: 1, g: 0 },   // Sarmiento
  { axis: 'x', c: -RC, dir: -1, g: 1 },  // Constitución
  { axis: 'x', c: RC, dir: 1, g: 1 }     // 3 de Febrero
];
// estado de las luces por grupo: (rojo, amarillo, verde) encendido 0/1; lo actualiza semaforoCiclo() antes de dibujar
const SEMA_U = { uA: { value: new V3(0, 0, 1) }, uB: { value: new V3(1, 0, 0) } };
// ciclo propio de 60 s (vehiculos.js no tiene fases de semáforo, solo reserva de la intersección):
// 25 s verde, 3 s amarillo, 2 s rojo con los dos en rojo y la otra calle en rojo + amarillo (como en Argentina)
function semaforoCiclo(t) {
  const k = ((t % 60) + 60) % 60, set = (u, r, a, v) => u.value.set(r, a, v);
  const fase = (u, x) => x < 25 ? set(u, 0, 0, 1) : x < 28 ? set(u, 0, 1, 0) : x < 58 ? set(u, 1, 0, 0) : set(u, 1, 1, 0);
  fase(SEMA_U.uA, k); fase(SEMA_U.uB, (k + 30) % 60);
}
const SEMA_POLES = [];
function buildSemaforos(root) {
  const lentes = [], dark = '#1c1e1f', col = '#33393b', lens = new THREE.CircleGeometry(.1, 14);
  // cabezal en el marco actual: frente hacia +z local, centro en (0, y, 0)
  const cabezal = (y, g) => {
    box('paint', 0, y - .475, 0, .32, .95, .24, dark);
    for (let i = 0; i < 3; i++) {
      const ly = y + .28 - i * .28;
      box('paint', 0, ly + .11, .2, .3, .025, .16, dark); // visera
      _m.makeTranslation(0, ly, .122); const lg = lens.clone().applyMatrix4(_tm.copy(curM()).multiply(_m));
      lg.deleteAttribute('normal'); lg.deleteAttribute('uv');
      const n = lg.attributes.position.count, a = new Float32Array(n * 2); for (let j = 0; j < n; j++) { a[j * 2] = i; a[j * 2 + 1] = g; }
      lg.setAttribute('aL', new THREE.BufferAttribute(a, 2)); lentes.push(lg);
    }
  };
  for (const S of SEMA_CALLES) for (const ic of [-RC, RC]) {
    // centro de la esquina, sentido de avance f y su derecha r = (-fz, fx)
    const cx = S.axis === 'z' ? S.c : ic, cz = S.axis === 'z' ? ic : S.c;
    const fx = S.axis === 'x' ? S.dir : 0, fz = S.axis === 'z' ? S.dir : 0, rx = -fz, rz = fx, o = RW + .55;
    const px = cx + (fx + rx) * o, pz = cz + (fz + rz) * o;
    SEMA_POLES.push({ x: px, z: pz, ic, S });
    cyl('paint', px, .15, pz, .13, .15, .35, 10, col); cyl('paint', px, .15, pz, .07, .085, 5.75, 10, col); cyl('paint', px, 5.9, pz, 0, .075, .08, 10, col);
    // brazo hacia el centro de la calle (-r) con el cabezal colgado en la punta, mirando a los que llegan (-f)
    push(px, 0, pz, Math.atan2(-rx, -rz));
    box('paint', 0, 5.52, 1.7, .08, .08, 3.4, col); box('paint', 0, 5.0, .45, .05, .05, 1.1, col, -Math.PI / 4); // brazo y tensor
    pop();
    const ry = Math.atan2(-fx, -fz), lx = (rx * Math.cos(ry) - rz * Math.sin(ry)) * .27; // lx: la columna vista desde el cabezal bajo
    push(px - rx * 3.25, 0, pz - rz * 3.25, ry); box('paint', 0, 5.4, 0, .04, .13, .04, col); cabezal(4.92, S.g); pop();
    // cabezal bajo sobre la columna, del lado de la calle, con su ménsula
    push(px - rx * .27, 0, pz - rz * .27, ry); box('paint', lx / 2, 3.5, 0, Math.abs(lx), .08, .08, col); box('paint', lx / 2, 3.0, 0, Math.abs(lx), .08, .08, col); cabezal(3.55, S.g); pop();
  }
  lens.dispose();
  const geo = mergeGeometries(lentes, false); lentes.forEach(g => g.dispose());
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uA = SEMA_U.uA; sh.uniforms.uB = SEMA_U.uB;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aL; uniform vec3 uA; uniform vec3 uB; varying float vOn; varying vec3 vLuz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 st = aL.y < .5 ? uA : uB;
      vOn = aL.x < .5 ? st.x : (aL.x < 1.5 ? st.y : st.z);
      vLuz = aL.x < .5 ? vec3(1., .05, .02) : (aL.x < 1.5 ? vec3(1., .45, .02) : vec3(.05, 1., .42));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn; varying vec3 vLuz;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( mix( vLuz * .04, vLuz * 1.3, vOn ), opacity );');
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.onBeforeRender = () => semaforoCiclo(clock.elapsedTime);
  mesh.matrixAutoUpdate = false; mesh.updateMatrix(); root.add(mesh);
  buildCableado(root);
}
// Cableado aéreo (G056, con_36 y sar_36 muestran varios cables): catenarias finas en una sola malla de líneas.
// SUPUESTO (sin medir): un cable entre las dos columnas de cada esquina y uno que cruza cada calle de afuera
// 4 m después de la ochava, de fachada a fachada, a ~6 m.
function buildCableado(root) {
  const pts = [], cat = (a, b, sag) => {
    const n = 14; let prev = null;
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)];
      if (prev) pts.push(...prev, ...p); prev = p;
    }
  };
  const top = 5.86, F = RW + 4.4; // F: de eje de calle a línea de fachada
  for (const ix of [-RC, RC]) for (const iz of [-RC, RC]) {
    const ps = SEMA_POLES.filter(p => (p.S.axis === 'z' ? p.S.c === ix && p.ic === iz : p.S.c === iz && p.ic === ix));
    if (ps.length === 2) cat([ps[0].x, top, ps[0].z], [ps[1].x, top, ps[1].z], .35);
    const sx = Math.sign(ix), sz = Math.sign(iz), d = F + 4;
    cat([ix + sx * d, 6.1, iz - F], [ix + sx * d, 6.4, iz + F], .45);   // cruza la calle z = iz donde sigue hacia afuera de la plaza
    cat([ix - F, 6.3, iz + sz * d], [ix + F, 6.0, iz + sz * d], .45);   // cruza la calle x = ix donde sigue hacia afuera de la plaza
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#1a1b1b' }));
  lines.matrixAutoUpdate = false; lines.updateMatrix(); root.add(lines);
}
