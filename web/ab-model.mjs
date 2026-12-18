// AWWID feet have up to six decimals. A four-place conversion factor preserves
// them at ten places in metres, including a boundary copied into the probe.
export function metres(feet) {
  return Number((feet * 0.3048).toFixed(10));
}

export function sharedDepth(value) {
  if (value === null || !/^(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return null;
  return Number.isFinite(Number(value)/0.3048) ? Number(value) : null;
}

// The index is sorted by GIC ID with four fields per record, keeping it compact on mobile.
export function findWell(points, id) {
  if (!/^[0-9]{1,9}$/.test(id)) return null;
  let lo = 0, hi = points.length / 4;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const number = points[mid * 4];
    if (number === Number(id)) return mid;
    if (number < Number(id)) lo = mid + 1;
    else hi = mid;
  }
  return null;
}

const radians = Math.PI / 180;
export function region(points, lat, lon, radius) {
  const within = [], depths = [];
  const cos = Math.cos(lat * radians);
  for (let i = 0; i < points.length; i += 4) {
    const a = points[i+1] / 1000, b = points[i+2] / 1000;
    if (Math.abs(a-lat) > radius/110 || Math.abs(b-lon) > radius/55) continue;
    const h = Math.sin((a-lat)*radians/2)**2 +
      cos * Math.cos(a*radians) * Math.sin((b-lon)*radians/2)**2;
    const km = 12742 * Math.asin(Math.sqrt(h));
    if (km > radius) continue;
    const depth = points[i+3];
    if (depth !== null) depths.push(depth);
    within.push({id: points[i], km, depth});
  }
  within.sort((a,b) => a.km - b.km || a.id - b.id);
  depths.sort((a,b) => a - b);
  const n = depths.length;
  const median = n ? (depths[Math.floor((n-1)/2)] + depths[Math.floor(n/2)])/2 : null;
  return {total: within.length, nearby: within.slice(0, 30), measured: n, median};
}

// AWWID supplies bottoms only. Keep *every* entry at a tied bottom in one band.
export function intervals(rows, materials) {
  const layers = [];
  for (const [bottom, code] of rows) {
    const last = layers.at(-1), label = materials[code];
    if (!label || !(bottom > 0) || (last && last[1] > bottom)) throw Error('Invalid material row');
    if (last && last[1] === bottom) last[2] += ' / ' + label;
    else layers.push([last?.[1] ?? 0, bottom, label]);
  }
  return layers;
}
