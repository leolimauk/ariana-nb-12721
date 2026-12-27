// Núcleo da Ariana: leitura do DXF, fechamento das áreas e cálculo dos quadros. Sem tela, para poder ser testado.
(function (root) {
'use strict';
const STEP = Math.PI / 60; // curvas em trechos de 3 graus: erro de área abaixo de 0,05%
const get = (g, c, d) => { for (const p of g) if (p[0] === c) return p[1]; return d; };
const num = (g, c, d = 0) => { const v = parseFloat(get(g, c, d)); return Number.isFinite(v) ? v : d; };

// ---------- DXF ----------
function parseDXF(txt) {
  if (/^AC10\d\d/.test(txt)) throw new Error('este arquivo é DWG; no AutoCAD use Salvar como, DXF');
  if (/^AutoCAD Binary DXF/.test(txt)) throw new Error('este é um DXF binário; salve como DXF ASCII');
  const L = txt.split(/\r?\n/), ents = [], blocks = {}, layers = {}; let sec = null, cur = null, blk = null, ins = null;
  const flush = () => {
    if (!cur) return; const g = cur.g;
    if (cur.t === 'BLOCK') { blk = { name: get(g, '2'), bx: num(g, '10'), by: num(g, '20'), ents: [] }; blocks[blk.name] = blk; }
    else if (cur.t === 'ENDBLK') blk = null;
    else if (sec === 'ENTITIES') ents.push(cur); else if (sec === 'BLOCKS' && blk) blk.ents.push(cur);
    else if (sec === 'TABLES' && cur.t === 'LAYER') layers[String(get(g, '2', '')).trim()] = !(num(g, '70') & 1 || num(g, '62', 7) < 0);
  };
  for (let i = 0; i + 1 < L.length; i += 2) {
    const c = L[i].trim(), v = L[i + 1];
    if (c === '0') { flush(); cur = null; const t = v.trim(); if (t === 'SECTION') { sec = L[i + 3] && L[i + 3].trim(); continue; } if (t === 'ENDSEC') { sec = null; continue; } cur = { t, g: [] }; continue; }
    if (cur) cur.g.push([c, v]); else if (sec === 'HEADER' && c === '9' && v.trim() === '$INSUNITS') ins = +((L[i + 3] || '').trim());
  }
  flush(); return { ents, blocks, layers, ins };
}
const cleanM = s => s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\S([^;]*);/g, (_, t) => t.replace(/[\^#]/g, '')).replace(/\\P/g, ' ').replace(/\\[ACFHQTWfp][^;\\]*;/g, '').replace(/\\[LlOoKk]/g, '').replace(/\\~/g, ' ').replace(/[{}]/g, '').replace(/%%178/g, '²').replace(/%%[cdpuo]/gi, '').replace(/\s+/g, ' ').trim();
function bulgePts(x1, y1, x2, y2, b, out) {
  const c = Math.hypot(x2 - x1, y2 - y1); if (!b || c < 1e-12) { out.push(x2, y2); return; }
  const th = 4 * Math.atan(b), r = c / (2 * Math.sin(th / 2)), a = Math.atan2(y2 - y1, x2 - x1), cx = x1 + r * Math.cos(a + Math.PI / 2 - th / 2), cy = y1 + r * Math.sin(a + Math.PI / 2 - th / 2);
  const s = Math.atan2(y1 - cy, x1 - cx), R = Math.abs(r), n = Math.max(4, Math.ceil(Math.abs(th) / STEP));
  for (let k = 1; k < n; k++) { const t = s + th * k / n; out.push(cx + R * Math.cos(t), cy + R * Math.sin(t)); } out.push(x2, y2);
}
function splinePts(g) {
  const deg = num(g, '71', 3), U = [], C = [], W = [], F = []; let x = null, fx = null;
  for (const [c, v] of g) { if (c === '40') U.push(+v); else if (c === '41') W.push(+v); else if (c === '10') x = +v; else if (c === '20') C.push([x, +v]); else if (c === '11') fx = +v; else if (c === '21') F.push([fx, +v]); }
  if (C.length <= deg || U.length < C.length + deg + 1) return (F.length ? F : C).flat();
  const a = U[deg], b = U[C.length], n = Math.max(16, C.length * 10), out = [];
  for (let k = 0; k <= n; k++) {
    const u = k === n ? b : a + (b - a) * k / n; let s = deg; while (s < C.length - 1 && u >= U[s + 1]) s++;
    const d = []; for (let j = 0; j <= deg; j++) { const i = j + s - deg, w = W[i] ?? 1; d.push([C[i][0] * w, C[i][1] * w, w]); }
    for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const i = j + s - deg, q = U[i + deg - r + 1] - U[i], t = q ? (u - U[i]) / q : 0; for (let m = 0; m < 3; m++) d[j][m] = (1 - t) * d[j - 1][m] + t * d[j][m]; }
    out.push(d[deg][0] / d[deg][2], d[deg][1] / d[deg][2]);
  }
  return out;
}
function explode(dxf) {
  const polys = [], texts = [], layers = new Set();
  const add = (L, pts, c, T) => { if (pts.length < 4 || pts.some(v => !Number.isFinite(v))) return; const p = []; for (let k = 0; k < pts.length; k += 2) p.push(...T(pts[k], pts[k + 1])); polys.push({ L, p, c }); layers.add(L); };
  const vertexes = (L, v, cl, T) => { if (v.length < 2) return; const out = [v[0][0], v[0][1]], n = v.length; for (let k = 0; k < (cl ? n : n - 1); k++) { const p = v[k], q = v[(k + 1) % n]; bulgePts(p[0], p[1], q[0], q[1], p[2], out); } if (cl) out.length -= 2; add(L, out, cl, T); };
  const walk = (ents, T0, depth, inh) => {
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i], g = e.g, t = e.t; if (num(g, '67') === 1 || num(g, '60') === 1) continue; // folha de impressão e invisíveis
      let L = String(get(g, '8', '0')).trim(); if (L === '0' && inh) L = inh;
      const T = num(g, '230', 1) < 0 && !['LINE', 'ELLIPSE', 'SPLINE'].includes(t) ? (x, y) => T0(-x, y) : T0; // desenho espelhado
      if (t === 'LINE') add(L, [num(g, '10'), num(g, '20'), num(g, '11'), num(g, '21')], false, T);
      else if (t === 'LWPOLYLINE') { const v = []; let x = 0; for (const [c, w] of g) { if (c === '10') x = +w; else if (c === '20') v.push([x, +w, 0]); else if (c === '42' && v.length) v[v.length - 1][2] = +w; } vertexes(L, v, !!(num(g, '70') & 1), T); }
      else if (t === 'POLYLINE') { const v = [], f = num(g, '70'); while (ents[i + 1] && ents[i + 1].t === 'VERTEX') { const q = ents[++i].g; if (!(num(q, '70') & 16)) v.push([num(q, '10'), num(q, '20'), num(q, '42')]); } if (!(f & 80)) vertexes(L, v, !!(f & 1), T); }
      else if (t === 'ARC' || t === 'CIRCLE') {
        const cx = num(g, '10'), cy = num(g, '20'), r = num(g, '40'), full = t === 'CIRCLE'; let a0 = full ? 0 : num(g, '50') * Math.PI / 180, a1 = full ? 2 * Math.PI : num(g, '51') * Math.PI / 180; if (a1 <= a0) a1 += 2 * Math.PI;
        const n = Math.max(8, Math.ceil((a1 - a0) / STEP)), w = []; for (let k = 0; k < n + (full ? 0 : 1); k++) { const a = a0 + (a1 - a0) * k / n; w.push(cx + r * Math.cos(a), cy + r * Math.sin(a)); } add(L, w, full, T);
      } else if (t === 'ELLIPSE') {
        const cx = num(g, '10'), cy = num(g, '20'), mx = num(g, '11'), my = num(g, '21'), q = num(g, '40', 1) * (num(g, '230', 1) < 0 ? -1 : 1), a0 = num(g, '41'); let a1 = num(g, '42', 2 * Math.PI); if (a1 <= a0) a1 += 2 * Math.PI; const full = a1 - a0 > 6.2831;
        const n = Math.max(12, Math.ceil((a1 - a0) / STEP)), w = []; for (let k = 0; k < n + (full ? 0 : 1); k++) { const a = a0 + (a1 - a0) * k / n, c = Math.cos(a), s = Math.sin(a) * q; w.push(cx + mx * c - my * s, cy + my * c + mx * s); } add(L, w, full, T);
      } else if (t === 'SPLINE') { const p = splinePts(g), cl = !!(num(g, '70') & 1); add(L, p, cl, T); }
      else if (t === 'TEXT' || t === 'MTEXT' || t === 'ATTRIB') { const s = cleanM((t === 'MTEXT' ? g.filter(p => p[0] === '3').map(p => p[1]).join('') : '') + get(g, '1', '')); if (!s) continue; const q = T(num(g, '10'), num(g, '20')); texts.push({ L, s, x: q[0], y: q[1], h: num(g, '40', 1) || 1 }); layers.add(L); }
      else if (t === 'INSERT' && depth < 8) {
        const b = dxf.blocks[get(g, '2')]; if (!b) continue; const x = num(g, '10'), y = num(g, '20'), sx = num(g, '41', 1), sy = num(g, '42', 1), r = num(g, '50') * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), nc = Math.min(200, Math.max(1, num(g, '70', 1))), nr = Math.min(200, Math.max(1, num(g, '71', 1)));
        for (let c = 0; c < nc; c++) for (let w = 0; w < nr; w++) { const ox = c * num(g, '44'), oy = w * num(g, '45'); walk(b.ents, (px, py) => { const u = (px - b.bx) * sx + ox, v = (py - b.by) * sy + oy; return T(x + co * u - si * v, y + si * u + co * v); }, depth + 1, L); }
      }
    }
  };
  walk(dxf.ents, (x, y) => [x, y], 0, null);
  return { polys, texts, layers: [...layers].sort((a, b) => a.localeCompare(b)), hidden: new Set(Object.keys(dxf.layers || {}).filter(n => !dxf.layers[n])) };
}
/** Fator para metros. Usa a unidade gravada no arquivo e desconfia dela quando o prédio ficaria com tamanho absurdo. */
function unitOf(ins, polys, bb) {
  const d = Math.max(bb[2] - bb[0], bb[3] - bb[1]), ok = f => d * f > 3 && d * f < 3000, set = { 4: 0.001, 5: 0.01, 6: 1 }[ins]; if (set && ok(set)) return { f: set, from: 'arquivo' };
  const ls = []; for (const P of polys) { if (ls.length > 40000) break; for (let k = 2; k < P.p.length; k += 2) ls.push(Math.hypot(P.p[k] - P.p[k - 2], P.p[k + 1] - P.p[k - 1])); } ls.sort((a, b) => a - b); const m = ls[Math.floor(ls.length / 2)] || 1;
  let f = m > 200 ? 0.001 : m > 20 ? 0.01 : 1; const fine = f => d * f >= 5 && d * f <= 400; if (!fine(f)) f = [0.01, 0.001, 1].find(fine) ?? [f, 1, 0.01, 0.001].find(ok) ?? f; return { f, from: 'estimativa' };
}

// ---------- geometria ----------
function area(p) { let A = 0; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += (p[2 * i] - p[0]) * (p[2 * j + 1] - p[1]) - (p[2 * j] - p[0]) * (p[2 * i + 1] - p[1]); } return A / 2; }
function pip(x, y, p) { let c = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[2 * i], yi = p[2 * i + 1], xj = p[2 * j], yj = p[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
/** Ponto para o rótulo: o centro de massa ou, em área em L, o meio do maior trecho interno. */
function inner(p) {
  let x = 0, y = 0, A = 0; const n = p.length / 2, ox = p[0], oy = p[1]; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[2 * i] - ox, ay = p[2 * i + 1] - oy, bx = p[2 * j] - ox, by = p[2 * j + 1] - oy, k = ax * by - bx * ay; A += k; x += (ax + bx) * k; y += (ay + by) * k; }
  if (Math.abs(A) > 1e-12) { x = ox + x / (3 * A); y = oy + y / (3 * A); if (pip(x, y, p)) return [x, y]; }
  let y0 = Infinity, y1 = -Infinity, best = [ox, oy], w = -1; for (let i = 0; i < n; i++) { y0 = Math.min(y0, p[2 * i + 1]); y1 = Math.max(y1, p[2 * i + 1]); }
  for (let k = 1; k < 12; k++) { const h = y0 + (y1 - y0) * k / 12.03, X = []; for (let i = 0, j = n - 1; i < n; j = i++) { const yi = p[2 * i + 1], yj = p[2 * j + 1]; if ((yi > h) !== (yj > h)) X.push(p[2 * i] + (h - yi) * (p[2 * j] - p[2 * i]) / (yj - yi)); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) if (X[i + 1] - X[i] > w) { w = X[i + 1] - X[i]; best = [(X[i] + X[i + 1]) / 2, h]; } }
  return best;
}
/** Fecha todas as áreas pelas linhas. tol: folga entre pontas, na unidade do desenho. Cada área traz as ilhas soltas dentro dela. */
function faces(polys, on, [x0, y0, x1, y1], tol) {
  const S = []; for (const P of polys) { if (!on[P.L]) continue; const p = P.p, n = p.length / 2; for (let k = 0; k < (P.c ? n : n - 1); k++) { const a = k * 2, b = ((k + 1) % n) * 2, ax = p[a], ay = p[a + 1], bx = p[b], by = p[b + 1]; if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue; if (Math.hypot(bx - ax, by - ay) > 1e-9) S.push([ax, ay, bx, by]); } }
  if (S.length > 80000) return { err: `Há linhas demais na tela (${S.length.toLocaleString('pt-BR')}). Aproxime ou desmarque camadas.`, F: [] };
  const cuts = S.map(() => [0, 1]), cs = Math.max((x1 - x0) / 100, tol * 20, 1e-9), grid = new Map();
  S.forEach((s, i) => { const a = Math.floor((Math.max(x0, Math.min(s[0], s[2])) - tol) / cs), b = Math.floor((Math.min(x1, Math.max(s[0], s[2])) + tol) / cs), c = Math.floor((Math.max(y0, Math.min(s[1], s[3])) - tol) / cs), d = Math.floor((Math.min(y1, Math.max(s[1], s[3])) + tol) / cs); for (let gx = a; gx <= b; gx++) for (let gy = c; gy <= d; gy++) { const k = gx + ',' + gy, l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); } });
  const seen = new Set();
  for (const a of grid.values()) for (let m = 0; m < a.length; m++) for (let n = m + 1; n < a.length; n++) {
    const i = Math.min(a[m], a[n]), j = Math.max(a[m], a[n]), p = S[i], q = S[j]; if (Math.max(p[0], p[2]) + tol < Math.min(q[0], q[2]) || Math.max(q[0], q[2]) + tol < Math.min(p[0], p[2]) || Math.max(p[1], p[3]) + tol < Math.min(q[1], q[3]) || Math.max(q[1], q[3]) + tol < Math.min(p[1], p[3])) continue;
    const key = i * 1e6 + j; if (seen.has(key)) continue; seen.add(key);
    const ax = p[2] - p[0], ay = p[3] - p[1], bx = q[2] - q[0], by = q[3] - q[1], den = ax * by - ay * bx, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (Math.abs(den) < 1e-9 * la * lb) { // colineares: corta uma na ponta da outra
      if (Math.abs((q[0] - p[0]) * ay - (q[1] - p[1]) * ax) / la > tol) continue; for (const [X, Y] of [[q[0], q[1]], [q[2], q[3]]]) { const t = ((X - p[0]) * ax + (Y - p[1]) * ay) / (la * la); if (t > 0 && t < 1) cuts[i].push(t); } for (const [X, Y] of [[p[0], p[1]], [p[2], p[3]]]) { const t = ((X - q[0]) * bx + (Y - q[1]) * by) / (lb * lb); if (t > 0 && t < 1) cuts[j].push(t); } continue;
    }
    const t = ((q[0] - p[0]) * by - (q[1] - p[1]) * bx) / den, u = ((q[0] - p[0]) * ay - (q[1] - p[1]) * ax) / den, e1 = tol / la, e2 = tol / lb;
    if (t >= -e1 && t <= 1 + e1 && u >= -e2 && u <= 1 + e2) { cuts[i].push(Math.min(1, Math.max(0, t))); cuts[j].push(Math.min(1, Math.max(0, u))); }
  }
  const nodes = [], ng = new Map(), nid = (x, y) => { const kx = Math.round(x / tol), ky = Math.round(y / tol); let best = -1, bd = tol; for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const id of ng.get((kx + dx) + ',' + (ky + dy)) ?? []) { const d = Math.hypot(nodes[id][0] - x, nodes[id][1] - y); if (d < bd) { bd = d; best = id; } } if (best >= 0) return best; nodes.push([x, y]); const k = kx + ',' + ky, l = ng.get(k); if (l) l.push(nodes.length - 1); else ng.set(k, [nodes.length - 1]); return nodes.length - 1; };
  const adj = new Map(), link = (u, v) => { if (!adj.has(u)) adj.set(u, new Set()); adj.get(u).add(v); };
  S.forEach((s, i) => { let prev = -1; for (const v of cuts[i].sort((a, b) => a - b)) { const id = nid(s[0] + (s[2] - s[0]) * v, s[1] + (s[3] - s[1]) * v); if (prev >= 0 && prev !== id) { link(prev, id); link(id, prev); } prev = id; } });
  const q = [...adj.keys()].filter(k => adj.get(k).size < 2); while (q.length) { const u = q.pop(), N = adj.get(u); if (!N || N.size > 1) continue; for (const v of N) { adj.get(v).delete(u); if (adj.get(v).size < 2) q.push(v); } adj.delete(u); } // tira pontas soltas
  const comp = new Map(); for (const s of adj.keys()) { if (comp.has(s)) continue; const st = [s]; comp.set(s, s); while (st.length) for (const v of adj.get(st.pop())) if (!comp.has(v)) { comp.set(v, s); st.push(v); } }
  const ord = new Map(); for (const [u, N] of adj) ord.set(u, [...N].sort((a, b) => Math.atan2(nodes[a][1] - nodes[u][1], nodes[a][0] - nodes[u][0]) - Math.atan2(nodes[b][1] - nodes[u][1], nodes[b][0] - nodes[u][0])));
  const used = new Set(), F = [], out = [];
  for (const [u, N] of ord) for (const v of N) { let a = u, b = v; const p = []; while (!used.has(a + '>' + b)) { used.add(a + '>' + b); p.push(nodes[a][0], nodes[a][1]); const M = ord.get(b), c = M[(M.indexOf(a) - 1 + M.length) % M.length]; a = b; b = c; } if (p.length < 6) continue; const A = area(p), f = { poly: p, area: Math.abs(A), comp: comp.get(u), holes: [] }; if (Math.abs(A) <= tol * tol * 4) continue; (A > 0 ? F : out).push(f); }
  F.sort((a, b) => a.area - b.area); for (const h of out) { const f = F.find(f => f.comp !== h.comp && f.area > h.area && pip(h.poly[0], h.poly[1], f.poly)); if (f) f.holes.push({ poly: h.poly, area: h.area }); }
  return { F };
}

// ---------- textos ----------
/** Lê "A=88,20m2", "1.234,56 m²" e "12.50 M2". */
function parseArea(s) { const m = String(s).match(/(\d{1,3}(?:\.\d{3})+,\d+|\d+[.,]\d+|\d+)\s*m\s*(?:2|²)/i); if (!m) return null; const t = m[1]; return +(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); }
const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const UNIT = /^(ap(to|t|artamento)?|lote|casa|final|unid(ade)?|loja|sala|kit(net)?|studio)\b\.?/, KIND = [['np', /vaga|garagem|box/], ['pd', /sacada|varanda|terraco|quintal|solarium/], ['cd', /jardi[mn]|calcada|patio|via|rua|playground|piscina|descobert|recuo/], ['cc', /hall|circ|escada|elevador|corredor|portaria|guarita|salao|lazer|deposito|lixo|casa de maq|barrilete|zelador|gas\b|medidor|antecamara|shaft|duto|reservatorio/]];
/** Tipo provável pelo nome: "Vaga 12", "Sacada 101", "Hall". */
const guess = s => { const t = plain(s); return UNIT.test(t) ? 'pc' : KIND.find(([, re]) => re.test(t))?.[0] ?? null; };
function labels(poly, holes, texts) {
  const T = texts.filter(t => pip(t.x, t.y, poly) && !holes.some(h => pip(t.x, t.y, h.poly))), raw = T.map(t => t.s); let written = null; for (const s of raw) written ??= parseArea(s);
  const S = raw.map(s => s.replace(/(\b(área|area|a)\s*[=:]\s*)?\d[\d.,]*\s*m\s*(?:2|²).*$/i, '').trim()).filter(Boolean);
  const name = S.find(s => UNIT.test(plain(s)) && !/^sala de/i.test(s)) ?? S.find(s => guess(s)) ?? S.find(s => /^\d{1,4}$/.test(s)) ?? S.find(s => /[A-Za-zÀ-ú]{3}/.test(s) && !/[=:]/.test(s)) ?? '';
  return { written, name: /^\d+$/.test(name) ? 'Unidade ' + name : name.split(' / ')[0].trim() };
}

// ---------- quadros ----------
const CATS = { pc: { t: 'Privativa coberta', s: 'Privativa', d: 'Dentro da unidade, no padrão do prédio.', c: '#1d7a5a' }, pd: { t: 'Privativa descoberta ou diferente', s: 'Sacada, terraço', d: 'Sacada, terraço, quintal: vale menos que a área padrão.', c: '#c98d0a' }, np: { t: 'Vaga ou comum não proporcional', s: 'Vaga', d: 'Pertence a uma unidade certa, como a vaga de garagem. Use o mesmo nome da unidade.', c: '#8b4fa8' }, cc: { t: 'Comum coberta', s: 'Comum coberta', d: 'Hall, escada, portaria: dividida entre todas.', c: '#3069b8' }, cd: { t: 'Comum descoberta', s: 'Comum descoberta', d: 'Jardim, calçada, via interna: dividida entre todas.', c: '#69737f' } };
const COEF = [ // faixas usuais do item 5.7.3 da norma
  { t: 'Área padrão', a: 1, b: 1, c: ['pc', 'cc', 'np'] }, { t: 'Varanda ou sacada', a: 0.75, b: 1, c: ['pd'] }, { t: 'Terraço ou área descoberta sobre laje', a: 0.3, b: 0.6, c: ['pd', 'cd'] }, { t: 'Quintal, calçada ou jardim', a: 0.1, b: 0.3, c: ['pd', 'cd'] }, { t: 'Garagem em subsolo', a: 0.5, b: 0.75, c: ['np', 'cc'] }, { t: 'Estacionamento sobre terreno', a: 0.05, b: 0.1, c: ['np', 'cd'] }, { t: 'Loja sem acabamento', a: 0.4, b: 0.6, c: ['pc'] }, { t: 'Sala sem acabamento', a: 0.75, b: 0.9, c: ['pc'] }, { t: 'Barrilete, caixa d’água ou casa de máquinas', a: 0.5, b: 0.75, c: ['cc'] }, { t: 'Piscina', a: 0.5, b: 0.75, c: ['pd', 'cd'] }];
const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100, sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const coef = (r, p) => r.k ?? ({ pd: p.kPd, np: p.kNp, cd: p.kCd }[r.cat] ?? 1);
const group = (r, p) => r.cat === 'np' ? 'NP' : (r.cat[0] === 'p' ? 'P' : 'C') + (r.cat[1] === 'c' && coef(r, p) === 1 ? 'P' : 'D'); // padrão ou diferente
/** p: { kPd, kNp, kCd, cub, terr, duplex } */
function calc(regions, p) {
  const R = regions.map(r => ({ ...r, nome: r.nome.trim(), pav: r.pav.trim(), rep: Math.max(1, r.rep | 0), a: r2(r.area), k: coef(r, p), g: group(r, p) })), names = new Map(); for (const r of R) { const k = plain(r.nome); if (!names.has(k)) names.set(k, r.nome); r.nome = names.get(k); r.key = k; const q = 'p|' + plain(r.pav); if (!names.has(q)) names.set(q, r.pav); r.pav = names.get(q); }
  const row = () => ({ PP: 0, PD: 0, PDe: 0, NP: 0, NPe: 0, CP: 0, CD: 0, CDe: 0 }), put = (o, r, m = 1) => { o[r.g] += r.a * m; if (r.g + 'e' in o) o[r.g + 'e'] += r.a * r.k * m; }, tot = o => { o.real = o.PP + o.PD + o.NP + o.CP + o.CD; o.eq = o.PP + o.PDe + o.NPe + o.CP + o.CDe; return o; };
  const P = new Map(), T = row(); for (const r of R) { const k = r.pav + '|' + r.rep; if (!P.has(k)) P.set(k, { nome: r.pav, S: r.rep, ...row() }); put(P.get(k), r); put(T, r, r.rep); } tot(T); const Q1 = [...P.values()].map(tot);
  const U = new Map(); for (const r of R) if (r.g[0] === 'P') { const k = p.duplex ? r.key : [r.key, r.pav, r.rep].join('|'); if (!U.has(k)) U.set(k, { nome: r.nome, key: r.key, pav: r.pav, q: r.rep, pavs: new Set(), ...row() }); const u = U.get(k); u.pavs.add(r.pav); put(u, r, r.rep / u.q); }
  const Q2 = [...U.values()], orphan = [], qty = k => sum(Q2.filter(u => u.key === k), u => u.q); for (const r of R) if (r.g === 'NP') { const n = qty(r.key); if (!n) orphan.push(r.nome); for (const u of Q2) if (u.key === r.key) put(u, r, r.rep / n); }
  for (const u of Q2) { u.pav = [...u.pavs].join(' + '); u.priv = u.PP + u.PD; u.Z = u.PP + u.PDe + u.NPe; } const sZ = sum(Q2, u => u.Z * u.q);
  for (const u of Q2) { u.cp = sZ ? u.Z / sZ : 0; u.com = u.cp * (T.CP + T.CD); u.comE = u.cp * (T.CP + T.CDe); u.real = u.priv + u.NP + u.com; u.eq = u.Z + u.comE; u.custo = u.eq * p.cub; u.terr = u.cp * p.terr; }
  const units = sum(Q2, u => u.q), dif = T.real - sum(Q2, u => u.real * u.q), C = [], chk = (ok, t) => C.push({ ok, t }), list = a => [...new Set(a)].slice(0, 4).join(', ') + (new Set(a).size > 4 ? ' e outras' : ''), f = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (R.length) {
    if (!units) chk(false, 'Nenhuma área privativa. Sem unidades não há como dividir a área comum.'); else chk(Math.abs(dif) < 0.05, Math.abs(dif) < 0.05 ? `A soma das unidades fecha com a área total: ${f(T.real)} m².` : `A soma das unidades difere da área total em ${f(dif)} m².`);
    if (orphan.length) chk(false, `Vaga sem unidade com o mesmo nome: ${list(orphan)}.`);
    const far = R.filter(r => r.written != null && Math.abs(r.area - r.written) > Math.max(0.1, r.written * 0.01)), wr = R.filter(r => r.written != null); if (far.length) chk(false, `Medida diferente da escrita na planta: ${list(far.map(r => r.nome))}.`); else if (wr.length) chk(true, `As ${wr.length} áreas com valor escrito na planta conferem.`);
    const reps = new Map(); for (const r of R) reps.set(r.pav, (reps.get(r.pav) ?? new Set()).add(r.rep)); const mix = [...reps].filter(([, s]) => s.size > 1).map(([n]) => n); if (mix.length) chk(false, `Quantidade de pavimentos iguais diferente dentro de: ${list(mix)}.`);
    const dup = R.filter((r, i) => r.poly && R.some((s, j) => j < i && s.poly && s.pav === r.pav && Math.abs(s.area - r.area) < 1e-6 && Math.abs(s.poly[0] - r.poly[0]) < 1e-6 && Math.abs(s.poly[1] - r.poly[1]) < 1e-6)); if (dup.length) chk(false, `Área guardada duas vezes: ${list(dup.map(r => r.nome))}.`);
    const nn = R.filter(r => !r.nome || r.nome === 'Sem nome'); if (nn.length) chk(false, `${nn.length} ${nn.length > 1 ? 'áreas estão' : 'área está'} sem nome.`);
    if (units && !(T.CP + T.CD)) chk(false, 'Nenhuma área comum guardada. Confira hall, escada e circulação.');
  }
  return { R, Q1, T, Q2, C, units, dif, sZ, p };
}

// ---------- planilha ----------
/** Folhas com fórmula e valor já calculado: [{ name, rows, widths, head, total }]. */
function sheets(c) {
  const { R, Q1, T, Q2, p } = c, n = R.length + 1, rg = l => `Areas!$${l}$2:$${l}$${n}`, F = (f, v) => ({ f, v }), out = [];
  const a = [['Nome', 'Pavimento', 'Pavimentos iguais', 'Tipo', 'Área real m²', 'Coeficiente', 'Área equivalente m²', 'Escrita na planta m²', 'Grupo'], ...R.map((r, i) => [r.nome, r.pav, r.rep, CATS[r.cat].t, r.a, r.k, F(`E${i + 2}*F${i + 2}`, r.a * r.k), r.written ?? '', r.g])];
  const q1 = [['Pavimento', 'Privativa padrão', 'Privativa diferente, real', 'Privativa diferente, equivalente', 'Não proporcional, real', 'Não proporcional, equivalente', 'Comum padrão', 'Comum diferente, real', 'Comum diferente, equivalente', 'Área real do pavimento', 'Área equivalente do pavimento', 'Pavimentos iguais']];
  const K = ['PP', 'PD', 'PDe', 'NP', 'NPe', 'CP', 'CD', 'CDe']; Q1.forEach((P, i) => { const r = i + 2; q1.push([P.nome, ...K.map(k => F(`SUMIFS(${rg(k.endsWith('e') ? 'G' : 'E')},${rg('B')},$A${r},${rg('C')},$L${r},${rg('I')},"${k.slice(0, 2)}")`, P[k])), F(`B${r}+C${r}+E${r}+G${r}+H${r}`, P.real), F(`B${r}+D${r}+F${r}+G${r}+I${r}`, P.eq), P.S]); });
  const e1 = Q1.length + 1, t1 = e1 + 1; q1.push(['Área total', ...[...K, 'real', 'eq'].map((k, i) => { const l = 'BCDEFGHIJK'[i]; return F(`SUMPRODUCT(${l}2:${l}${e1},$L$2:$L$${e1})`, T[k]); }), '']);
  const q2 = [['Unidade', 'Pavimento', 'Quantidade', 'Privativa padrão', 'Privativa diferente, real', 'Privativa diferente, equivalente', 'Não proporcional, real', 'Não proporcional, equivalente', 'Equivalente para o rateio', 'Coeficiente de proporcionalidade', 'Comum proporcional, real', 'Comum proporcional, equivalente', 'Área real total', 'Área equivalente total', 'Custo R$', 'Parte do terreno m²']], e2 = Q2.length + 1, t2 = e2 + 1;
  Q2.forEach((u, i) => { const r = i + 2, w = p.duplex ? `(${rg('A')}=$A${r})` : `(${rg('A')}=$A${r})*(${rg('B')}=$B${r})*(${rg('C')}=$C${r})`, s = (k, v) => F(`SUMPRODUCT(${w}*(${rg('I')}="${k.slice(0, 2)}")*${rg(k.endsWith('e') ? 'G' : 'E')}*${rg('C')})/$C${r}`, v), np = (l, v) => F(`SUMPRODUCT((${rg('A')}=$A${r})*(${rg('I')}="NP")*${rg(l)}*${rg('C')})/SUMIF($A$2:$A$${e2},$A${r},$C$2:$C$${e2})`, v);
    q2.push([u.nome, u.pav, u.q, s('PP', u.PP), s('PD', u.PD), s('PDe', u.PDe), np('E', u.NP), np('G', u.NPe), F(`D${r}+F${r}+H${r}`, u.Z), F(`I${r}/$I$${t2}`, u.cp), F(`J${r}*('Quadro I'!$G$${t1}+'Quadro I'!$H$${t1})`, u.com), F(`J${r}*('Quadro I'!$G$${t1}+'Quadro I'!$I$${t1})`, u.comE), F(`D${r}+E${r}+G${r}+K${r}`, u.real), F(`I${r}+L${r}`, u.eq), F(`ROUND(N${r}*Resumo!$B$5,2)`, r2(u.custo)), F(`J${r}*Resumo!$B$6`, u.terr)]); });
  q2.push(['Total', '', F(`SUM(C2:C${e2})`, c.units), ...['PP', 'PD', 'PDe', 'NP', 'NPe', 'Z', 'cp', 'com', 'comE', 'real', 'eq', 'custo', 'terr'].map((k, i) => { const l = 'DEFGHIJKLMNOP'[i]; return F(`SUMPRODUCT(${l}2:${l}${e2},$C$2:$C$${e2})`, sum(Q2, u => (k === 'custo' ? r2(u.custo) : u[k]) * u.q)); })]);
  const reg = [['Unidade', 'Área privativa m²', 'Vaga ou comum não proporcional m²', 'Área comum proporcional m²', 'Área real total m²', 'Coeficiente de proporcionalidade', 'Quantidade'], ...Q2.map((u, i) => { const r = i + 2, q = l => `'Quadro II'!${l}${r}`; return [F(`'Quadro II'!A${r}`, u.nome), F(`${q('D')}+${q('E')}`, u.priv), F(q('G'), u.NP), F(q('K'), u.com), F(q('M'), u.real), F(q('J'), u.cp), F(q('C'), u.q)]; })];
  const res = [['Quadros da NBR 12721', ''], ['Empreendimento', p.obra || ''], ['Responsável técnico', p.resp || ''], ['Unidades', F(`'Quadro II'!C${t2}`, c.units)], ['CUB R$/m²', p.cub], ['Área do terreno m²', p.terr], ['Área real total m²', F(`'Quadro I'!J${t1}`, T.real)], ['Área equivalente total m²', F(`'Quadro I'!K${t1}`, T.eq)], ['Custo básico R$ (área equivalente x CUB)', F('ROUND(B8*B5,2)', r2(T.eq * p.cub))], ['Diferença entre unidades e área total m²', F(`B7-'Quadro II'!M${t2}`, c.dif)], ['', ''], ['O custo básico não inclui fundações especiais, elevadores e os outros itens do Quadro III. Confira e assine com o responsável técnico.', '']];
  return [{ name: 'Resumo', rows: res, w: [42, 30] }, { name: 'Quadro I', rows: q1, w: [22, ...Array(11).fill(15)], total: 1 }, { name: 'Quadro II', rows: q2, w: [22, 20, 11, ...Array(13).fill(15)], total: 1, nine: 9 }, { name: 'Resumo para registro', rows: reg, w: [24, 18, 22, 20, 18, 20, 11], nine: 5 }, { name: 'Areas', rows: a, w: [24, 18, 12, 32, 13, 12, 16, 16, 9] }];
}
const api = { parseDXF, explode, unitOf, faces, area, pip, inner, parseArea, plain, guess, labels, calc, sheets, coef, CATS, COEF, r2 };
if (typeof module !== 'undefined') module.exports = api; else root.NBR = api;
})(typeof window !== 'undefined' ? window : globalThis);
