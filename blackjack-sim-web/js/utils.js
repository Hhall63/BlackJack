export function rand(seedState) {
  // Mulberry32 PRNG
  let t = seedState.value += 0x6D2B79F5;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
export function choose(arr, rnd) {
  const i = Math.floor(rnd() * arr.length);
  return arr[i];
}
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function ci95(mean, sd, n) {
  const se = sd / Math.sqrt(Math.max(n, 1));
  const m = 1.959964 * se;
  return [mean - m, mean + m];
}
export function meanAndSD(x) {
  let n = x.length;
  if (!n) return {mean:0, sd:0};
  let sum = 0, sumsq = 0;
  for (let v of x) { sum += v; sumsq += v*v; }
  const mean = sum / n;
  const sd = Math.sqrt(Math.max(sumsq / n - mean*mean, 0));
  return {mean, sd};
}
export function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
export function formatPct(x) { return (100*x).toFixed(2) + '%'; }
export function formatNum(x) { return (Math.round(x*1000)/1000).toFixed(3); }
export function cardStr(c) { return c.rank + c.suit; }
