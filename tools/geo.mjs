// Conversión entre el marco local de la escena y lat/lon / píxeles del mapa de Google.
// Marco local: origen en el centro de la plaza, girado PHI respecto del este.
// Constitución en -z, Madero en +x, 3 de Febrero en +z, Sarmiento en -x. Calles a ±48,96 m.
export const FRAME = {
  lat0: -34.44054, lon0: -58.55809,              // origen de la proyección equirectangular
  cx: -0.30296346941257546, cz: 2.1113140001282105, // centro de la plaza en esa proyección (m)
  phi: 0.7442688875712673,                         // giro de la grilla (42,64°)
  map: 'https://www.google.com/maps/@-34.4405591,-58.5580933,19z', // con viewport 1400x850 la plaza queda en (694,421)
  mapPx: [694, 421], mPerPx: 0.24624
};
const kx = 111320 * Math.cos(FRAME.lat0 * Math.PI / 180), ky = 110540;

/** local (x,z) -> mundo (x este, z sur) relativo al centro */
export function localToWorld(lx, lz) { const c = Math.cos(FRAME.phi), s = Math.sin(FRAME.phi); return [lx * c - lz * s, lx * s + lz * c]; }
/** mundo -> local */
export function worldToLocal(x, z) { const c = Math.cos(-FRAME.phi), s = Math.sin(-FRAME.phi); return [x * c - z * s, x * s + z * c]; }
/** local -> píxel del mapa a zoom 19 */
export function localToPx(lx, lz) { const [x, z] = localToWorld(lx, lz); return [Math.round(FRAME.mapPx[0] + x / FRAME.mPerPx), Math.round(FRAME.mapPx[1] + z / FRAME.mPerPx)]; }
/** lat/lon -> local */
export function latLonToLocal(lat, lon) { const x = (lon - FRAME.lon0) * kx - FRAME.cx, z = -(lat - FRAME.lat0) * ky - FRAME.cz; return worldToLocal(x, z); }
/** rumbo de Street View para mirar en una dirección local */
export const HEADING = { '+x': 132.6, '-x': 312.6, '+z': 222.6, '-z': 42.6 };
