// Light, not paint: each chapter is the same dark studio lit in its own colour. `glow` is the pool behind the
// car, `acc` the page accent that travels with it, and `env` is what the car reflects.
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const room = (bg, glow, acc) => ({ bg: rgb(bg), glow: rgb(glow), acc });
export const ROOMS = {
  steel: room('#08090b', '#59636f', '#ff5a36'),
  oxblood: room('#0c0507', '#8a1f2e', '#ff6b5e'),
  ember: room('#0b0705', '#8f4416', '#ffa24a'),
  petrol: room('#040a0b', '#146a68', '#4fe3d1'),
  tan: room('#0b0906', '#86643f', '#f0bd86'),
  night: room('#040507', '#2b1a1c', '#ff5148'),
  paint: room('#08090b', '#59636f', '#ff5a36'),
};
const lin = (h) => rgb(h).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
export const PAINTS = [
  { id: 'white', name: 'White', hex: '#f6f7f7', rgb: [.86, .87, .88], glow: rgb('#59636f') },
  { id: 'silver', name: 'Silver', hex: '#a9afb5', rgb: lin('#a4abb2'), glow: rgb('#4c5a63') },
  { id: 'graphite', name: 'Graphite', hex: '#3a3f45', rgb: lin('#363b41'), glow: rgb('#6a6f75') },
  { id: 'red', name: 'Red', hex: '#b3121d', rgb: lin('#b40f1b'), glow: rgb('#7c1a22') },
  { id: 'blue', name: 'Blue', hex: '#1d4fa8', rgb: lin('#1b4da8'), glow: rgb('#1d4a86') },
];
export function envFor(T, r) {
  const g = new T.Color(...r.glow), at = (h, k, m = 1) => new T.Color(h).lerp(g, k).multiplyScalar(m);
  return { uHor: at('#a2a9b1', .13, .95), uZen: at('#24282d', .16, .9), uGnd: at('#1c1e21', .34, .8) };
}
// one line of display type: red channel is the solid, green the outline
export function wordTexture(T, text) {
  const W = 2048, cv = document.createElement('canvas'), g = cv.getContext('2d'), font = (s) => `800 expanded ${s}px "Saira Variable", "Arial Black", sans-serif`;
  const track = (s) => { if ('letterSpacing' in g) g.letterSpacing = `${-s * .012}px`; };
  g.font = font(200); track(200); const m = g.measureText(text), size = Math.min(900, 200 * (W - 30) / Math.max(1, m.actualBoundingBoxRight + m.actualBoundingBoxLeft)); g.font = font(size); track(size); const b = g.measureText(text);
  const H = Math.max(8, Math.ceil(b.actualBoundingBoxAscent + b.actualBoundingBoxDescent + 20)); cv.width = W; cv.height = H; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.font = font(size); track(size); const x = (W - b.actualBoundingBoxRight + b.actualBoundingBoxLeft) / 2, y = 10 + b.actualBoundingBoxAscent;
  g.globalCompositeOperation = 'lighter'; g.fillStyle = '#f00'; g.fillText(text, x, y); g.strokeStyle = '#0f0'; g.lineWidth = 3.2; g.lineJoin = 'round'; g.strokeText(text, x, y);
  const tex = new T.CanvasTexture(cv); tex.anisotropy = 4; return { tex, ratio: W / H };
}
