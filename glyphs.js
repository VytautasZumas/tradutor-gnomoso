export const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const star = 'M20 4 25 14 36 13 31 22 34 32 23 31 16 36 13 26 4 22 13 16Z';
const crown = 'M5 12 12 18 20 8 27 17 35 12 35 31 5 31Z';
const moon = 'M25 5C11 5 5 15 7 25c3 12 17 14 27 4C21 29 15 17 25 5Z';
const spiral = 'M23 19c-1-4-7-4-8 1-2 8 11 11 15 2C36 9 19 3 10 12 0 23 12 36 24 33c16-3 19-23 4-28';
const petals = 'M20 16C9 7 19 0 22 7q2 2 0 9C25 4 35 6 33 13q-2 5-9 6c13-3 16 8 9 10q-4 0-10-7c9 10 1 17-4 12q-3-3 1-11c-4 12-15 8-12 1q2-4 9-4C4 23 3 13 11 12q5-1 9 4Z M23 20a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z';
const smile = 'M10 23q10 15 20 0 M16 11v5 M24 11v5';
const circle = 'M30 20a10 10 0 1 1-20 0 10 10 0 1 1 20 0Z';
const rays = 'M9 8 6 5 M20 5V2 M31 8l3-3 M5 20H1 M35 20h4 M9 31l-3 4 M20 35v3 M31 31l3 4';
const heart = 'M20 32C14 29 4 22 4 15 4 5 16 5 20 13 25 2 37 4 36 15 36 23 23 32 20 32Z';
const eye = 'M13 18v2';
const smallSpiral = 'M10 8q-4-3-5 1c-1 5 8 7 11 2 4-8-9-13-14-5s5 13 14 12';
const data = {
 A: [[heart, true]],
 B: [[smile]],
 C: [[circle + rays]],
 D: [[star, true]],
 E: [[spiral]],
 F: [[petals]],
 G: [[moon]],
 H: [[crown, true]],
 I: [[smallSpiral, false, 1, 11, 1],[smallSpiral, false, -1, 28, 38],['M10 20q6-3 18 0']],
 J: [['M5 8 32 7 33 33 7 34 7 15 25 14 25 27 14 27 14 20 20 20']],
 K: [[circle,false,1.55,-11,-11],[smile,false,.73,5.4,5.4]],
 L: [['M20 4 30 35 4 15 36 15 10 35Z']],
 M: [[moon, true]],
 N: [[crown]],
 O: [[petals,false,.73,5,-1],['M20 25q-5 18 6 13 4-1 4-5 M18 30q-7 0-8-5']],
 P: [['M25 20C11 1 3 8 3 20c1 14 14 12 22 0l11-10v20Z' + eye]],
 Q: [[heart,false,.46,3,2],[heart,false,.48,18,15]],
 R: [['M10 30V10l20-5v23'],['M12 29q0 7-8 7-6 0-1-5 3-3 9-2 M32 26q0 7-8 7-6 0-1-5 3-3 9-2',true]],
 S: [[smallSpiral,false,1,17,1],[smallSpiral,false,-1,21,38],['M14 22q7-5 13 0']],
 T: [['M20 4Q22 15 32 20 22 24 20 36 17 24 8 20 17 15 20 4Z']],
 U: [['M16 31V7h16 M17 17h10'],['M18 29q0 7-9 7-7 0-1-5 4-3 10-2',true]],
 V: [[circle+rays],[smile,false,.48,10.4,10.4]],
 W: [['M3 15q5-7 10 1t9 4q4-4 8 2t7 3'],['M6 23h.1M15 10h.1M24 28h.1 M34 16h.1']],
 X: [['M17 37C13 34 5 25 9 19c4-8 21-11 23-2 0 5-5 8-6 13-1 6-5 9-9 7Z',true],['M6 14h.1 M11 9h.1 M17 6h.1 M23 5h.1 M29 7h.1',false]],
 Y: [[star]],
 Z: [['M20 16C8 10 14 1 20 5q5 3 2 11c8-13 18-5 12 1q-2 4-11 3c15-1 14 10 8 11q-4 1-9-8c6 15-7 16-7 9q-1-4 4-10C7 33 1 21 8 18q4-3 11 2Z M23 20a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z']]
};

export function base(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
}

export function glyph(letter) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox','0 0 40 40');
  svg.setAttribute('class','glyph');
  svg.setAttribute('aria-hidden','true');
  for (const [shape, fill, scale=1, x=0, y=0] of data[letter]) {
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', shape);
    path.setAttribute('transform', `translate(${x} ${y}) scale(${scale})`);
    path.setAttribute('fill', fill ? 'currentColor' : 'none');
    if (!fill) {
      path.setAttribute('stroke','currentColor');
      path.setAttribute('stroke-width','2.7');
      path.setAttribute('stroke-linecap','round');
      path.setAttribute('stroke-linejoin','round');
    }
    svg.append(path);
  }
  return svg;
}

const paths = Object.fromEntries(Object.entries(data).map(([letter, parts]) =>
  [letter, parts.map(([shape,...style]) => [new Path2D(shape),...style])]));

export function paintGlyph(ctx, letter, x, y, size, weight=2.7) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/40,size/40);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = weight;
  for (const [path, fill, scale=1, dx=0, dy=0] of paths[letter]) {
    ctx.save();
    ctx.translate(dx,dy);
    ctx.scale(scale,scale);
    if(fill) ctx.fill(path);
    else ctx.stroke(path);
    ctx.restore();
  }
  ctx.restore();
}
