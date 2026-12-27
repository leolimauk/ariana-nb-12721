'use strict';
{
const { parseDXF, explode, unitOf, faces, area, pip, inner, parseArea, plain, guess, labels, calc, sheets, coef, CATS, COEF } = NBR;
const $ = id => document.getElementById(id), cv = $('cv'), ctx = cv.getContext('2d'), fig = $('fig');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (v, d = 2) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }), brl = v => 'R$ ' + fmt(v);
/** Aceita "1.234,56", "1234,56" e "1234.56". */
const dec = s => { s = String(s ?? '').trim(); const v = parseFloat(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(v) ? v : 0; };
let D = null, view = { s: 1, tx: 0, ty: 0 }, mode = 'pick', sel = null, regions = [], hist = [], fileKey = '', paths = {}, on = {}, pts = [], raf = 0, tt = 0;
const say = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), Math.max(3500, t.length * 65)); };
const params = () => ({ kPd: dec($('kPd').value), kNp: dec($('kNp').value), kCd: dec($('kCd').value), cub: dec(D3.cub), terr: dec(D3.terr), duplex: $('duplex').checked });
const uf = () => +$('unit').value, tolU = cm => cm / 100 / uf();

// ---------- desenho ----------
const w2s = (x, y) => [view.tx + x * view.s, view.ty - y * view.s], s2w = (x, y) => [(x - view.tx) / view.s, (view.ty - y) / view.s];
const txt = new WeakMap(), inside = r => { let t = txt.get(r); if (!t || t.d !== D) txt.set(r, t = { d: D, l: D.texts.filter(x => pip(x.x, x.y, r.poly)) }); return t.l; };
const draw = () => { raf ||= requestAnimationFrame(paint); };
function trace(p, pa = new Path2D()) { pa.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) pa.lineTo(p[k], p[k + 1]); pa.closePath(); return pa; }
const shape = r => { const pa = trace(r.poly); if (r.sub) for (const h of r.holes ?? []) trace(h.poly, pa); return pa; };
function paint() {
  raf = 0; const dpr = devicePixelRatio || 1; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); if (!D) return;
  const cs = getComputedStyle(document.body), ink = cs.color, bg = cs.backgroundColor, W = cv.width / dpr, H = cv.height / dpr, vis = regions.filter(r => r.poly);
  ctx.setTransform(dpr * view.s, 0, 0, -dpr * view.s, dpr * view.tx, dpr * view.ty);
  for (const r of vis) { if (sel?.id === r.id) continue; const pa = shape(r); ctx.globalAlpha = 0.38; ctx.fillStyle = CATS[r.cat].c; ctx.fill(pa, 'evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = CATS[r.cat].c; ctx.lineWidth = 2 / view.s; ctx.stroke(pa); }
  if (sel?.poly) { const pa = shape(sel); ctx.fillStyle = '#c8371e44'; ctx.fill(pa, 'evenodd'); ctx.strokeStyle = '#c8371e'; ctx.lineWidth = 3 / view.s; ctx.stroke(pa); }
  ctx.strokeStyle = ink; ctx.lineWidth = 1 / view.s; for (const L in paths) { ctx.globalAlpha = on[L] ? 0.85 : 0.16; ctx.stroke(paths[L]); } ctx.globalAlpha = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.globalAlpha = 0.6; let n = 0;
  const own = new Set(vis.flatMap(r => inside(r)));
  for (const t of D.texts) { const px = t.h * view.s; if (px < 7 || own.has(t)) continue; const [x, y] = w2s(t.x, t.y); if (x < -80 || y < -20 || x > W + 50 || y > H + 20) continue; ctx.font = `${Math.min(px, 18)}px "Schibsted Grotesk",system-ui`; ctx.fillText(t.s.slice(0, 40), x, y); if (++n > 1500) break; } ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const r of vis) { const bx = r.poly.filter((_, i) => !(i % 2)), by = r.poly.filter((_, i) => i % 2), b = Math.min(Math.max(...bx) - Math.min(...bx), (Math.max(...by) - Math.min(...by)) * 1.6) * view.s; if (b < 56 || sel?.id === r.id) continue; const [x, y] = w2s(r.cx, r.cy); for (const [t, dy, f] of [[r.nome, -8, 700], [fmt(r.area) + ' m²', 8, 500]]) { ctx.font = `${f} 13px "Schibsted Grotesk",system-ui`; ctx.strokeStyle = bg; ctx.lineWidth = 4; ctx.strokeText(t, x, y + dy); ctx.fillText(t, x, y + dy); } }
  if (pts.length) { ctx.strokeStyle = '#c8371e'; ctx.lineWidth = 2.5; ctx.beginPath(); pts.forEach((p, i) => { const q = w2s(...p); i ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke(); pts.forEach((p, i) => { const q = w2s(...p); ctx.beginPath(); ctx.arc(q[0], q[1], i ? 5 : 7, 0, 7); ctx.fillStyle = i ? '#c8371e' : '#fff'; ctx.fill(); ctx.stroke(); }); }
  ctx.textAlign = 'start';
}
function resize() { const r = fig.getBoundingClientRect(), dpr = devicePixelRatio || 1; if (!r.width) return; cv.width = r.width * dpr; cv.height = r.height * dpr; paint(); }
function fit() { if (!D) return; const [x0, y0, x1, y1] = D.bb, r = fig.getBoundingClientRect(), top = r.width < 560 && D.cl.length > 1 ? 136 : 74, h = r.height - top - 20; const s = Math.min((r.width - 30) / (x1 - x0 || 1), h / (y1 - y0 || 1)) * 0.96; view = { s, tx: r.width / 2 - s * (x0 + x1) / 2, ty: top + h / 2 + s * (y0 + y1) / 2 }; draw(); }
function zoomAt(x, y, f) { view.tx = x - (x - view.tx) * f; view.ty = y - (y - view.ty) * f; view.s *= f; draw(); }
function bounds(polys) { const xs = [], ys = []; for (const P of polys) for (let k = 0; k < P.p.length; k += 2) { xs.push(P.p[k]); ys.push(P.p[k + 1]); } const q = (a, f) => { a.sort((m, n) => m - n); return a[Math.floor(f * (a.length - 1))]; }; return [q(xs, 0.001), q(ys, 0.001), q(xs, 0.999), q(ys, 0.999)]; }
/** Separa as plantas espalhadas no mesmo arquivo. */
function cluster(polys) {
  const [x0, y0, x1, y1] = bounds(polys), N = 60, w = (x1 - x0) / N || 1, h = (y1 - y0) / N || 1, H = new Float64Array(N * N), at = (x, y) => { const i = Math.min(N - 1, Math.floor((x - x0) / w)), j = Math.min(N - 1, Math.floor((y - y0) / h)); return i >= 0 && j >= 0 ? j * N + i : -1; };
  for (const { p } of polys) for (let k = 0; k + 3 < p.length; k += 2) { const n = Math.min(80, 1 + Math.ceil(Math.max(Math.abs(p[k + 2] - p[k]) / w, Math.abs(p[k + 3] - p[k + 1]) / h))); for (let m = 0; m <= n; m++) { const c = at(p[k] + (p[k + 2] - p[k]) * m / n, p[k + 1] + (p[k + 3] - p[k + 1]) * m / n); if (c >= 0) H[c]++; } }
  const seen = new Uint8Array(N * N), C = []; for (let s = 0; s < N * N; s++) { if (!H[s] || seen[s]) continue; const st = [s]; seen[s] = 1; let tot = 0, a = N, b = N, c = 0, d = 0; while (st.length) { const k = st.pop(), i = k % N, j = (k - i) / N; tot += H[k]; a = Math.min(a, i); b = Math.min(b, j); c = Math.max(c, i); d = Math.max(d, j); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const I = i + u, J = j + v, q = J * N + I; if (I >= 0 && J >= 0 && I < N && J < N && H[q] && !seen[q]) { seen[q] = 1; st.push(q); } } } C.push({ tot, bb: [x0 + a * w, y0 + b * h, x0 + (c + 1) * w, y0 + (d + 1) * h] }); }
  C.sort((m, n) => n.tot - m.tot); return C.filter(c => c.tot >= C[0].tot * 0.05).slice(0, 20).map(c => c.bb).sort((a, b) => Math.abs(b[3] - a[3]) > (y1 - y0) / 4 ? b[3] - a[3] : a[0] - b[0]);
}

// ---------- medir ----------
const viewBox = () => { const r = fig.getBoundingClientRect(), a = s2w(0, 0), b = s2w(r.width, r.height); return [a[0], b[1], b[0], a[1]]; };
const net = r => (r.raw - (r.sub ? r.holes.reduce((s, h) => s + h.area, 0) : 0)) * uf() ** 2;
function pickAt(sx, sy) {
  const [x, y] = s2w(sx, sy), old = regions.filter(r => r.poly && pip(x, y, r.poly)).sort((a, b) => a.area - b.area)[0]; if (old) return edit(old);
  const base = Math.max(0.1, dec($('tol').value) || 2); let hit, used = 0;
  for (const cm of [base, base * 2.5, base * 6, base * 12].filter((c, i) => !i || c <= 30)) { const res = faces(D.polys, on, viewBox(), tolU(cm)); if (res.err) return say(res.err); hit = res.F.find(f => pip(x, y, f.poly)); if (hit) { used = cm; break; } }
  if (!hit) { select(null); return say('Não há área fechada aqui. Mostre o ambiente inteiro na tela, confira as camadas ou use Contornar.'); }
  take(hit.poly, hit.area, hit.holes, used > base ? `Fechada com folga de ${fmt(used, 0)} cm entre as linhas. Confira o contorno.` : '');
}
function take(poly, raw, holes, note) { const lb = labels(poly, holes, D.texts), [cx, cy] = inner(poly), num = lb.name.match(/\d+/)?.[0], cat = guess(lb.name) ?? last.cat; select({ poly, raw, holes, sub: false, cx, cy, written: lb.written, note, nome: join(lb.name, cat, num), cat, k: null }); }
/** "Sacada 101" e "Vaga 101" entram com o nome da unidade 101, se ela já existir. */
const join = (name, cat, num, list = regions) => (cat === 'pd' || cat === 'np') && num ? list.find(r => r.cat === 'pc' && r.nome.match(/\d+/)?.[0] === num)?.nome ?? name : name;
const last = { cat: 'pc', pav: 'Térreo', rep: 1 };
function select(s) {
  sel = s; document.body.toggleAttribute('data-form', !!s); $('selNone').hidden = !!s; $('form').hidden = !s; draw(); if (!s) return; go('planta');
  $('selMode').textContent = s.id ? 'Editar área' : s.typed ? 'Área digitada' : 'Nova área'; $('add').textContent = s.id ? 'Salvar alteração' : 'Guardar área'; $('lTyped').hidden = !s.typed; if (s.typed) $('fArea').value = s.area ? fmt(s.area) : '';
  $('fNome').value = s.nome ?? ''; $('fPav').value = s.pav ?? last.pav; $('fRep').value = s.rep ?? last.rep; document.querySelector(`#fCat [value=${s.cat}]`).checked = true;
  const h = s.holes ?? []; $('lHole').hidden = !h.length; $('fHole').checked = !!s.sub; $('lHole').lastChild.textContent = `Descontar ${h.length} ${h.length > 1 ? 'partes soltas' : 'parte solta'} dentro (${fmt(h.reduce((a, b) => a + b.area, 0) * uf() ** 2)} m²), como poço ou pátio. Pilares contam na área.`;
  showArea(); catUI(s.k); if (matchMedia('(max-width:1000px)').matches) $('selCard').scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function showArea() {
  if (!sel) return; if (sel.poly) { sel.area = net(sel); $('selArea').textContent = fmt(sel.area); } else { sel.area = dec($('fArea').value); $('selArea').textContent = fmt(sel.area); }
  $('selInfo').textContent = [sel.written != null ? (d => Math.abs(d) <= Math.max(0.1, sel.written * 0.01) ? `Confere com a planta: ${fmt(sel.written)} m².` : `A planta diz ${fmt(sel.written)} m², diferença de ${fmt(d)}.`)(sel.area - sel.written) : '', sel.note].filter(Boolean).join(' ');
}
const catNow = () => document.querySelector('#fCat :checked').value;
function catUI(k) {
  const c = catNow(), def = coef({ cat: c }, params()), v = k ?? def; $('catHelp').textContent = CATS[c].d; $('fK').value = fmt(v);
  $('fUso').innerHTML = '<option value="">Escolher</option>' + COEF.map((o, i) => o.c.includes(c) ? `<option value="${i}">${o.t}</option>` : '').join(''); const i = COEF.findIndex(o => o.c.includes(c) && v >= o.a && v <= o.b); $('fUso').value = i >= 0 ? i : ''; kUI();
}
function kUI() { const o = COEF[$('fUso').value]; $('kHelp').textContent = o ? (o.a === o.b ? 'Área padrão usa coeficiente 1,00.' : `Faixa usual na norma: ${fmt(o.a)} a ${fmt(o.b)}. Confira no item 5.7.3.`) : 'Quanto esta área custa em relação à área padrão.'; }
$('fCat').innerHTML += Object.entries(CATS).map(([k, c]) => `<label style="--c:${c.c}"><input type="radio" name="cat" value="${k}"><i></i>${c.s}</label>`).join('');
$('fCat').onchange = () => catUI(null); $('fUso').onchange = () => { const o = COEF[$('fUso').value]; if (o) $('fK').value = fmt(o.a); kUI(); };
$('fArea').oninput = showArea; $('fHole').onchange = () => { sel.sub = $('fHole').checked; showArea(); draw(); }; $('cancel').onclick = () => select(null);
const edit = r => select(structuredClone(r)), typed = () => { select({ typed: true, poly: null, area: 0, nome: '', cat: last.cat, k: null }); $('fArea').focus(); }; $('typed').onclick = $('typed2').onclick = typed;
$('form').onsubmit = e => {
  e.preventDefault(); showArea(); if (!(sel.area > 0)) return say('Informe a área em metros quadrados.'); const cat = catNow(), k = dec($('fK').value); if (k < 0 || k > 3 || $('fK').value.trim() === '') return say('Coeficiente inválido. Use um número entre 0 e 3.');
  const r = { ...sel, nome: $('fNome').value.trim() || 'Sem nome', cat, k, pav: $('fPav').value.trim() || 'Térreo', rep: Math.max(1, parseInt($('fRep').value) || 1) }; delete r.note; Object.assign(last, { cat, pav: r.pav, rep: r.rep }); mark(); let many = 0; const i = regions.findIndex(x => x.id === r.id); if (r.id && i >= 0) regions[i] = r; else { const m = /^(.*?)(\d+)\s*(?:a|at[ée]|-)\s*(?:\D*?)(\d+)$/i.exec(r.nome), id = () => crypto.randomUUID?.() ?? String(Date.now() + Math.random()); if (m && +m[3] > +m[2] && +m[3] - +m[2] < 500) { many = +m[3] - +m[2] + 1; for (let n = +m[2]; n <= +m[3]; n++) regions.push({ ...r, id: id(), nome: m[1] + String(n).padStart(m[2].length, '0'), ...(n > +m[2] && { poly: null, raw: null, holes: [], typed: true }) }); } else { r.id = id(); regions.push(r); } }
  select(null); commit(); say(many ? `${many} unidades de ${fmt(r.area)} m² guardadas.` : `${r.nome}: ${fmt(r.area)} m² ${i >= 0 ? 'atualizada' : 'guardada'}.`);
};
$('auto').onclick = () => {
  const res = faces(D.polys, on, viewBox(), tolU(dec($('tol').value) || 2)); if (res.err) return say(res.err); const N = [];
  for (const f of res.F) { const lb = labels(f.poly, f.holes, D.texts); if (lb.written === null && !lb.name) continue; const [cx, cy] = inner(f.poly); if (regions.some(r => r.poly && pip(cx, cy, r.poly))) continue; N.push({ id: crypto.randomUUID?.() ?? String(Math.random()), poly: f.poly, raw: f.area, holes: f.holes, sub: false, cx, cy, area: f.area * uf() ** 2, written: lb.written, nome: lb.name || 'Sem nome', cat: guess(lb.name) ?? 'pc', k: null }); }
  if (!N.length) return say('Nenhuma área nova com texto dentro. Mostre os ambientes na tela ou toque em cada um.');
  const all = [...regions, ...N]; for (const r of N) r.nome = join(r.nome, r.cat, r.nome.match(/\d+/)?.[0], all); const names = [...new Set(regions.map(r => r.pav))];
  dialog(`<h2>${N.length} ${N.length > 1 ? 'áreas encontradas' : 'área encontrada'}</h2><p>O tipo foi definido pelo nome de cada área. Depois dá para corrigir uma a uma.</p><form method="dialog"><label>Pavimento deste desenho<input id="aPav" list="dlPav" value="${esc(D.pav?.[D.ci]?.pav ?? names.at(-1) ?? last.pav)}"></label><label style="margin-top:12px">Pavimentos iguais a este<input id="aRep" type="number" min="1" value="${D.pav?.[D.ci]?.rep ?? last.rep}"></label><div class="row"><button class="pri" value="ok">Guardar todas</button><button value="">Cancelar</button></div></form>`, () => { last.pav = $('aPav').value.trim() || 'Térreo'; last.rep = Math.max(1, parseInt($('aRep').value) || 1); mark(); for (const r of N) regions.push({ ...r, pav: last.pav, rep: last.rep }); select(null); commit(); say(`${N.length} áreas guardadas em ${last.pav}. Confira na etapa Áreas.`); });
};

// ---------- contorno e distância ----------
function snap(sx, sy) { const [x, y] = s2w(sx, sy); let b = null, d = 14 / view.s; for (const P of D.polys) if (on[P.L]) for (let k = 0; k < P.p.length; k += 2) { const e = Math.hypot(P.p[k] - x, P.p[k + 1] - y); if (e < d) { d = e; b = [P.p[k], P.p[k + 1]]; } } return b ?? [x, y]; }
function tap(sx, sy) {
  if (mode === 'pick') return pickAt(sx, sy); const p = snap(sx, sy);
  if (mode === 'poly') { if (pts.length > 2 && Math.hypot(w2s(...pts[0])[0] - sx, w2s(...pts[0])[1] - sy) < 18) return closePoly(); pts.push(p); return hint(), draw(); }
  if (pts.length > 1) pts = []; pts.push(p); hint(); draw();
}
function closePoly() { const p = pts.flat(); if (pts.length < 3) return; const A = Math.abs(area(p)); pts = []; hint(); if (!A) return say('Os pontos estão em linha reta.'); take(p, A, [], 'Contorno feito à mão.'); }
function hint() {
  const h = $('hint'), L = pts.length > 1 ? Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) * uf() : 0; h.hidden = !D || mode === 'pick';
  h.innerHTML = mode === 'poly' ? (pts.length ? `${pts.length} ${pts.length > 1 ? 'cantos' : 'canto'}. Toque no primeiro para fechar.${pts.length > 2 ? '<button data-h="close">Fechar área</button>' : ''}<button data-h="back">Voltar um</button>` : 'Toque nos cantos da área, em ordem. O ponto gruda no canto mais próximo.') : L ? `Distância: <b>${fmt(L, 3)} m</b><button data-h="scale">Corrigir escala</button>` : pts.length ? 'Toque no segundo ponto.' : 'Toque em dois pontos para medir a distância.';
}
$('hint').onclick = e => { const k = e.target.dataset.h; if (k === 'close') closePoly(); if (k === 'back') { pts.pop(); hint(); draw(); } if (k === 'scale') { const L = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); dialog(`<h2>Corrigir escala</h2><p>O trecho mede ${fmt(L * uf(), 3)} m na escala atual. Qual é a medida certa?</p><form method="dialog"><label>Medida certa, em metros<input id="sc" inputmode="decimal"></label><p class="small" style="margin-top:8px">Todas as áreas já guardadas da planta são recalculadas.</p><div class="row"><button class="pri" value="ok">Corrigir</button><button value="">Cancelar</button></div></form>`, () => { const v = dec($('sc').value); if (!(v > 0)) return say('Medida inválida.'); setUnit(v / L); rescale(); hint(); }); } };
$('tools').onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; mode = m; pts = []; for (const b of document.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === m); if (m !== 'pick') select(null); hint(); draw(); };
function setUnit(f) { const u = $('unit'); let o = [...u.options].find(o => Math.abs(+o.value / f - 1) < 1e-6); u.querySelector('[data-x]')?.remove(); if (!o || !o.isConnected) { o = new Option(`corrigida (1 unidade = ${fmt(f, 4)} m)`, f); o.dataset.x = 1; u.add(o); } u.value = o.value; uTxt(); }
const uTxt = () => { $('uTxt').textContent = D ? `(${$('unit').selectedOptions[0].text})` : ''; };
function rescale() { uTxt(); if (regions.some(r => r.poly)) { mark(); for (const r of regions) if (r.poly) r.area = net(r); say('Escala alterada. As áreas guardadas foram recalculadas.'); } commit(); showArea(); hint(); draw(); }
$('unit').onchange = rescale;

// ---------- guardar ----------
const mark = () => { hist.push(JSON.stringify(regions)); if (hist.length > 60) hist.shift(); };
const undo = () => { if (!hist.length) return say('Nada para desfazer.'); regions = JSON.parse(hist.pop()); select(null); commit(); say('Desfeito.'); };
const IDS = ['kPd', 'kNp', 'kCd'], state = () => ({ v: 2, regions, p: Object.fromEntries(IDS.map(i => [i, $(i).value])), duplex: $('duplex').checked, unit: uf(), d: D3 });
const save = () => { try { localStorage.setItem('nbr:' + fileKey, JSON.stringify(state())); } catch { /* sem espaço: segue na memória */ } };
function restore(o) { // também abre o que a versão antiga guardou
  regions = (o.regions ?? []).map(r => ({ holes: [], sub: false, ...r, id: String(r.id), raw: r.raw ?? (r.poly ? Math.abs(area(r.poly)) : null), k: r.k ?? null })); D3 = o.d ? { ...o.d } : novo(); if (o.p) { for (const i of IDS) if (o.p[i] != null) $(i).value = o.p[i]; if (!o.d) for (const k of ['cub', 'terr', 'obra', 'resp']) if (o.p[k] && !(k === 'cub' && o.p[k] === '2172,71')) D3[k] = o.p[k]; }
  if (Array.isArray(o.k)) { const [a, b, c, d] = o.k; $('kPd').value = fmt(+a); $('kCd').value = fmt(+b); if (+c && +c !== 2172.71) D3.cub = fmt(+c); if (+d) D3.terr = fmt(+d); } $('duplex').checked = !!o.duplex; if (o.unit) setUnit(o.unit); hist = []; campos();
}
const commit = () => { save(); render(); draw(); };
[...IDS, 'duplex'].forEach(i => $(i).addEventListener('input', () => { save(); render(); }));

// ---------- tabelas ----------
const ord = r => ({ pc: 0, pd: 0, np: 0, cc: 1, cd: 2 })[r.cat];
function render() {
  const c = calc(regions, params()), { T, Q1, Q2 } = c; $('nAreas').textContent = regions.length || ''; $('undo').disabled = !hist.length;
  $('dlNome').innerHTML = [...new Set(regions.map(r => r.nome))].map(n => `<option value="${esc(n)}">`).join(''); $('dlPav').innerHTML = [...new Set([...regions.map(r => r.pav), 'Subsolo', 'Térreo', 'Tipo', 'Cobertura'])].map(n => `<option value="${esc(n)}">`).join('');
  $('chk1').innerHTML = $('chk2').innerHTML = c.C.map(k => `<li class="${k.ok ? '' : 'no'}">${k.ok ? '' : '<b>Confira:</b>'} <span>${esc(k.t)}</span></li>`).join('');
  $('areasSum').textContent = regions.length ? `${regions.length} áreas, ${fmt(T.real)} m² no total, já contando os pavimentos iguais.` : '';
  const none = '<div class="none"><h3 style="margin:0">Nenhuma área guardada</h3><p>Meça na planta ou digite as áreas que você já tem.</p><button class="pri" data-v="planta">Ir para a planta</button></div>';
  $('reg').innerHTML = regions.length ? Q1.map(P => `<section class="pav"><h3>${esc(P.nome)}${P.S > 1 ? `, ${P.S} pavimentos iguais` : ''}<span>${fmt(P.real)} m² por pavimento</span></h3>${c.R.filter(r => r.pav === P.nome && r.rep === P.S).sort((a, b) => ord(a) - ord(b) || a.nome.localeCompare(b.nome, 'pt', { numeric: true }) || (a.cat > b.cat ? 1 : -1)).map(r => { const d = r.written != null ? r.area - r.written : null, no = d !== null && Math.abs(d) > Math.max(0.1, r.written * 0.01); return `<div class="it"><b>${esc(r.nome)}</b><span class="n">${fmt(r.area)} m²</span><span class="tag" style="--c:${CATS[r.cat].c}"><i></i>${CATS[r.cat].s}, coef. ${fmt(r.k)}</span><span class="w ${no ? 'no' : ''}">${d === null ? (r.poly ? '' : 'digitada') : no ? `planta: ${fmt(r.written)} m²` : 'confere com a planta'}</span><span class="act"><button data-e="${esc(r.id)}" aria-label="Editar ${esc(r.nome)}">Editar</button><button data-d="${esc(r.id)}" aria-label="Excluir ${esc(r.nome)}">Excluir</button></span></div>`; }).join('')}</section>`).join('') : none;
  lastC = c; quadros(); return c;
}
$('reg').onclick = e => { const { e: a, d } = e.target.dataset; if (a) { const r = regions.find(r => r.id === a); edit(r); if (r.poly && D) { const [x, y] = [fig.clientWidth / 2, fig.clientHeight / 2]; view.tx = x - r.cx * view.s; view.ty = y + r.cy * view.s; draw(); } } if (d) { const r = regions.find(r => r.id === d); mark(); regions = regions.filter(x => x !== r); if (sel?.id === d) { sel = null; $('form').hidden = true; $('selNone').hidden = false; } commit(); say(`${r.nome} excluída. Para voltar, use Desfazer no menu Projeto.`); } };

// ---------- dados e quadros ----------
const PROF = ['resp', 'crea', 'respEnd', 'respCid', 'cidade'], hoje = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
let D3 = {}, lastC = null, qv = 'I', tq = 0; const novo = () => { let p = {}; try { p = JSON.parse(localStorage.getItem('nbr-prof') ?? '{}'); } catch { /* guardado inválido */ } return { ...p, data: hoje() }; };
const dados = () => ({ ...D3 });
function campos() {
  const open = new Set([...document.querySelectorAll('#campos details[open]')].map(x => x.dataset.s)); if (!open.size) open.add('0').add('1').add('2').add('3');
  const inp = ([k, t, , , ty, op]) => `<label>${t}${ty === 's' ? `<select data-k="${k}">${op.map(o => `<option value="${o}" ${o === (D3[k] ?? '') ? 'selected' : ''}>${o || 'Escolher'}</option>`).join('')}</select>` : `<input data-k="${k}" ${ty === 'd' ? 'type="date"' : ty === 'n' || ty === 'p' ? 'inputmode="decimal"' : ''} value="${esc(D3[k] ?? '')}">`}</label>`;
  const sec = (i, t, h) => `<details class="card sec" data-s="${i}" ${open.has(String(i)) ? 'open' : ''}><summary>${t}</summary>${h}</details>`;
  $('campos').innerHTML = QUADROS.SECOES.map(([t, h, f], i) => sec(i, t, `${h ? `<p class="small">${h}</p>` : ''}<div class="grid">${f.map(inp).join('')}</div>${i === 0 ? `<label>Terreno de uso exclusivo, m²<textarea data-k="excl" rows="2" placeholder="42,50 para todas, ou Casa 01: 42,50">${esc(D3.excl ?? '')}</textarea></label><p class="small">Para casas com quintal próprio. O resto do terreno é dividido pelo coeficiente.</p><label>Unidades dadas em pagamento do terreno<input data-k="dadas" value="${esc(D3.dadas ?? '')}" placeholder="ex.: Casa 03, Casa 07"></label>` : ''}${i === 5 ? `<label>Observações de cada unidade (Quadro IV-B)<textarea data-k="obsU" rows="2" placeholder="Casa 01: lote de esquina">${esc(D3.obsU ?? '')}</textarea></label><label>Observação do Quadro I<input data-k="obs1" value="${esc(D3.obs1 ?? '')}"></label><label>Observação do Quadro II<input data-k="obs2" value="${esc(D3.obs2 ?? '')}"></label>` : ''}`)).join('')
    + QUADROS.MEMO.map(([k, t, , , , cols, ini]) => sec(k, t, `${(D3[k] ?? ini).map((r, i) => `<div class="memo">${cols.map(([, l], j) => `<label>${l}<input data-m="${k}" data-i="${i}" data-j="${j}" value="${esc(r[j] ?? '')}"></label>`).join('')}</div>`).join('')}<button data-add="${k}">Adicionar linha</button>`)).join('');
}
const later = () => { clearTimeout(tq); tq = setTimeout(() => { save(); render(); }, 250); };
$('campos').addEventListener('input', e => { const x = e.target.dataset; if (x.k) { D3[x.k] = e.target.value; if (PROF.includes(x.k)) try { localStorage.setItem('nbr-prof', JSON.stringify(Object.fromEntries(PROF.map(k => [k, D3[k] ?? ''])))); } catch { /* sem espaço */ } } if (x.m) { D3[x.m] ??= structuredClone(QUADROS.MEMO.find(m => m[0] === x.m)[6]); D3[x.m][x.i][x.j] = e.target.value; } later(); });
$('campos').addEventListener('click', e => { const k = e.target.dataset.add; if (!k) return; const m = QUADROS.MEMO.find(m => m[0] === k); (D3[k] ??= structuredClone(m[6])).push(m[5].map(() => '')); campos(); later(); });
function quadros() {
  if (!['quadros', 'dados'].includes(document.body.dataset.view)) return; const c = lastC, o = QUADROS.preencher(c, dados()); for (const x of document.querySelectorAll('#campos input[data-k]')) if (QUADROS.CAMPOS.some(z => z[0] === x.dataset.k)) x.placeholder = o.sug[x.dataset.k] ?? ''; $('falta').textContent = o.falta.length ? `Falta preencher: ${o.falta.join(', ')}.` : 'Todos os campos principais estão preenchidos.'; if (document.body.dataset.view !== 'quadros') return;
  const cub = dec(D3.cub); $('sumup').innerHTML = [[fmt(c.T.real), 'm² de área real'], [fmt(c.T.eq), 'm² de área equivalente'], [c.units, c.units === 1 ? 'unidade' : 'unidades'], cub ? [brl(o.custo), 'custo global da construção'] : ['Sem CUB', 'informe na etapa Dados']].map(([v, l]) => `<div><b>${v}</b><span class="small">${l}</span></div>`).join('');
  const li = [...c.C.filter(k => !k.ok), ...o.checks]; if (o.falta.length) li.push({ ok: false, t: `Falta preencher em Dados: ${o.falta.join(', ')}.` }); $('chk2').innerHTML = li.map(k => `<li class="${k.ok ? '' : 'no'}">${k.ok ? '' : '<b>Confira:</b>'} <span>${esc(k.t)}</span></li>`).join('');
  const F = QUADROS.folhas(o.L), p = F.find(x => x.id === qv) ?? F[1]; $('qtabs').innerHTML = F.map(x => `<button role="tab" data-q="${x.id}" aria-selected="${x === p}">${x.id}</button>`).join(''); const w = $('folha').clientWidth - 26; $('folha').innerHTML = `<div style="zoom:${Math.min(1.25, Math.max(w / p.w, 0.8)).toFixed(3)}">${p.html}</div>`;
}
$('qtabs').onclick = e => { if (e.target.dataset.q) { qv = e.target.dataset.q; quadros(); document.querySelector('#qtabs [aria-selected=true]').scrollIntoView({ block: 'nearest', inline: 'center' }); } };

// ---------- saídas ----------
const down = (data, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const slug = () => plain(D3.obra || 'projeto').replace(/[^a-z0-9]+/g, '-');
let lib; const loadX = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('sem biblioteca')); }; document.head.append(s); });
$('xls').onclick = () => { if (!regions.length) return say('Guarde algumas áreas antes de gerar os quadros.'); down(QUADROS.xlsx(QUADROS.preencher(calc(regions, params()), dados()).L), `quadros-nbr12721-${slug()}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); say('Planilha gerada com os quadros I a VIII e as fórmulas.'); };
function imprime() { const F = QUADROS.folhas(QUADROS.preencher(calc(regions, params()), dados()).L); $('prn').innerHTML = F.map(p => { const z = Math.min((p.land ? 1062 : 733) / p.w, p.id === 'Memória' || p.h > 1400 ? 9 : (p.land ? 715 : 1040) / p.h, 1.2); return `<section class="${p.land ? 'land' : 'port'}"><div style="zoom:${z.toFixed(4)}">${p.html}</div></section>`; }).join(''); }
$('pdf').onclick = () => { if (!regions.length) return say('Guarde algumas áreas antes de gerar os quadros.'); down(QUADROS.pdf(QUADROS.preencher(calc(regions, params()), dados()).L, `Quadros NBR 12721 - ${D3.obra || 'Projeto'}`), `quadros-nbr12721-${slug()}.pdf`, 'application/pdf'); say('PDF gerado, igual à planilha.'); };
$('prt').onclick = () => { if (!regions.length) return say('Guarde algumas áreas antes de imprimir.'); imprime(); print(); }; addEventListener('beforeprint', () => { if (!$('prn').innerHTML) imprime(); }); addEventListener('afterprint', () => { $('prn').innerHTML = ''; });
$('impB').onclick = () => $('xfile').click(); $('xfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await loadX(); const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); if (!wb.Sheets['Inf Prel']) return say('Esta planilha não tem a folha Inf Prel. Use uma no modelo dos quadros.'); const n = QUADROS.importar((s, a) => wb.Sheets[s]?.[a]?.v); const k = Object.keys(n).length; if (!k) return say('Não encontrei dados preenchidos nesta planilha.'); dialog(`<h2>Trazer ${k} campos?</h2><p>Entram os dados do incorporador, do responsável, do CUB, dos custos e dos memoriais. As áreas continuam as da planta. Confira tudo, porque são dados de outro projeto.</p><form method="dialog" class="row"><button class="pri" value="ok">Trazer</button><button value="">Cancelar</button></form>`, () => { Object.assign(D3, n); campos(); save(); render(); say(`${k} campos preenchidos. Confira um por um.`); }); } catch (x) { console.error(x); say('Não consegui ler esta planilha.'); } };
$('jsonOut').onclick = () => { if (!regions.length) return say('Ainda não há áreas para salvar.'); down(JSON.stringify({ app: 'ariana-nbr12721', file: D?.name ?? '', ...state() }), `projeto-${slug()}.json`, 'application/json'); say('Projeto salvo. Guarde este arquivo junto da planta DXF.'); };
$('jsonIn').onclick = () => $('jfile').click(); $('jfile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const o = JSON.parse(await f.text()); if (o.app !== 'ariana-nbr12721' || !Array.isArray(o.regions)) throw 0; const old = regions; restore(o); if (old.length) hist = [JSON.stringify(old)]; commit(); go('areas'); say(`Projeto aberto com ${regions.length} áreas.${D ? '' : ' Abra também a planta para ver os contornos.'}`); } catch { say('Este arquivo não é um projeto da Ariana.'); } };

// ---------- abrir ----------
async function openText(txt, name, key) {
  say('Lendo a planta.'); await new Promise(r => setTimeout(r, 30));
  try {
    const dxf = parseDXF(txt), g = explode(dxf); if (!g.polys.length) throw new Error('o arquivo não tem linhas'); const cl = cluster(g.polys), u = unitOf(dxf.ins, g.polys, cl[0]);
    D = { ...g, cl, ci: 0, bb: cl[0], name }; on = {}; for (const L of g.layers) on[L] = !g.hidden.has(L) && !/(cota|dim|text|hatch|hach|mob|piso|simbol|doc|eixo|defpoints|viewport)/i.test(L);
    fileKey = key; D3 = novo(); campos(); regions = []; hist = []; sel = null; pts = []; mode = 'pick'; setUnit(u.f); try { const o = JSON.parse(localStorage.getItem('nbr:' + key) ?? 'null'); if (o) restore(o); } catch { /* guardado inválido */ }
    paths = {}; for (const P of D.polys) { const pa = paths[P.L] ??= new Path2D(); pa.moveTo(P.p[0], P.p[1]); for (let k = 2; k < P.p.length; k += 2) pa.lineTo(P.p[k], P.p[k + 1]); if (P.c) pa.closePath(); }
    delete document.body.dataset.empty; $('empty').hidden = true; $('tools').hidden = $('zoom').hidden = false; for (const b of document.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === 'pick'); go('planta'); renderLayers(); pager(); select(null); hint(); resize(); fit(); render(); uTxt();
    say(`${regions.length ? `${regions.length} áreas recuperadas. ` : ''}Desenho em ${$('unit').selectedOptions[0].text}${u.from === 'estimativa' && !regions.length ? ', estimado pelo tamanho. Confira com Distância' : ''}.${cl.length > 1 ? ` Há ${cl.length} desenhos no arquivo.` : ''}`); return true;
  } catch (e) { say(`Não consegui ler: ${e.message}.`); return false; }
}
async function openFile(f) { if (!f) return; if (/\.dwg$/i.test(f.name)) return say('DWG não abre no navegador. No AutoCAD, use Salvar como e escolha DXF.'); const b = await f.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } openText(t, f.name, f.name + ':' + f.size); }
$('open').onclick = () => $('file').click(); $('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; openFile(f); };
fig.ondragover = e => { e.preventDefault(); fig.classList.add('drop'); }; fig.ondragleave = () => fig.classList.remove('drop'); fig.ondrop = e => { e.preventDefault(); fig.classList.remove('drop'); openFile(e.dataTransfer.files[0]); };
$('empty').onclick = e => { const k = e.target.dataset.c; if (k) $(k).click(); };
function renderLayers() { $('layers').innerHTML = D.layers.map((L, i) => `<label class="chk"><input type="checkbox" data-l="${i}" ${on[L] ? 'checked' : ''}><span>${esc(L)}</span></label>`).join(''); lTxt(); }
const lTxt = () => { $('lTxt').textContent = `(${D.layers.filter(L => on[L]).length} de ${D.layers.length})`; draw(); };
$('layers').onchange = e => { on[D.layers[e.target.dataset.l]] = e.target.checked; lTxt(); }; $('lAll').onclick = () => setL(true); $('lNone').onclick = () => setL(false); const setL = v => { if (!D) return; for (const L of D.layers) on[L] = v; renderLayers(); };
const pager = () => { $('pager').hidden = D.cl.length < 2; $('pg').textContent = `Desenho ${D.ci + 1} de ${D.cl.length}`; }, page = d => { D.ci = (D.ci + d + D.cl.length) % D.cl.length; D.bb = D.cl[D.ci]; pager(); fit(); }; $('next').onclick = () => page(1); $('prev').onclick = () => page(-1);

/** Exemplo: garagem e quatro pavimentos tipo, com medidas escritas. */
$('demo').onclick = async () => {
  const o = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'], box = (x, y, w, h) => o.push('0', 'LWPOLYLINE', '8', 'PAREDES', '90', '4', '70', '1', ...[[x, y], [x + w, y], [x + w, y + h], [x, y + h]].flatMap(([a, b]) => ['10', a, '20', b])), tx = (s, x, y, h = 0.45) => o.push('0', 'TEXT', '8', 'TEXTO', '10', x, '20', y, '40', h, '1', s), room = (n, x, y, w, h, small) => { box(x, y, w, h); tx(n, x + 0.35, y + h / 2 + 0.2, small ? 0.3 : 0.45); tx(`A=${fmt(w * h)}m2`, x + 0.35, y + h / 2 - 0.55, small ? 0.3 : 0.45); };
  for (let i = 0; i < 4; i++) { const x = i % 2 ? 11 : 0, y = i > 1 ? 9 : 0; room(`Apto ${i + 1}`, x, y, 8, 7); room(`Sacada ${i + 1}`, x + 1, i > 1 ? 16 : -1.5, 4, 1.5, true); } room('Hall', 8, 0, 3, 11); room('Escada', 8, 11, 3, 5); for (const x of [0, 11]) { o.push('0', 'LINE', '8', 'PAREDES', '10', x, '20', 7, '11', x, '21', 9); o.push('0', 'LINE', '8', 'PAREDES', '10', x + 8, '20', 7, '11', x + 8, '21', 9); } tx('Jardineira A=16,00m2', 0.4, 8, 0.4); tx('Jardineira A=16,00m2', 11.4, 8, 0.4);
  for (let i = 0; i < 4; i++) room(`Vaga ${i + 1}`, 40 + i * 5, 0, 5, 10); room('Circulação', 40, 10, 20, 6); o.push('0', 'ENDSEC', '0', 'EOF'); localStorage.removeItem('nbr:exemplo2'); if (!await openText(o.join('\n'), 'exemplo', 'exemplo2')) return;
  D.pav = [{ pav: 'Tipo', rep: 4 }, { pav: 'Subsolo', rep: 1 }]; Object.assign(D3, { obra: 'Edifício Exemplo', terr: '600,00', cub: '2172,71', uf: 'SP', mes: 'Maio', ano: '2026', proj: 'R-8', padrao: 'Normal' }); campos(); render(); setTimeout(() => $('auto').click(), 350);
};

// ---------- navegação ----------
function go(v) { document.body.dataset.view = v; for (const k of ['planta', 'areas', 'dados', 'quadros']) $(k).hidden = k !== v; for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.v === v); for (const b of document.querySelectorAll('nav [aria-current]')) b.setAttribute('aria-current', 'step'); if (v !== 'planta') { scrollTo(0, 0); quadros(); } }
document.addEventListener('click', e => { const v = e.target.closest('[data-v]')?.dataset.v; if (v) go(v); if (!e.target.closest('summary')) $('menu').open = false; });
function dialog(html, ok) { const d = $('dlg'); d.innerHTML = html; d.returnValue = ''; d.onclose = () => { if (d.returnValue === 'ok') ok?.(); }; d.showModal(); }
$('undo').onclick = undo; $('wipe').onclick = () => regions.length ? dialog(`<h2>Apagar as ${regions.length} áreas?</h2><p>A planta continua aberta. Dá para voltar com Desfazer.</p><form method="dialog" class="row"><button class="pri" value="ok">Apagar</button><button value="">Cancelar</button></form>`, () => { mark(); regions = []; select(null); commit(); }) : say('Não há áreas guardadas.');
$('help').onclick = () => dialog('<h2>Como usar</h2><ol><li>No AutoCAD, salve a planta como DXF e toque em Abrir planta.</li><li>Confira a escala com Distância em um trecho de medida conhecida.</li><li>Toque em Detectar para guardar todas as áreas com texto, ou toque em cada ambiente.</li><li>Em cada área, escolha o tipo, o coeficiente e o pavimento. Vaga e sacada usam o nome da unidade.</li><li>Em Dados, informe CUB, terreno, responsáveis e acabamentos. Dá para trazer de uma planilha já preenchida.</li><li>Em Quadros, confira os quadros I a VIII e baixe em Excel ou PDF.</li></ol><p class="small">Para área privativa com paredes, marque a camada do contorno da unidade, como manda a norma: até a face externa das paredes e até o eixo das que dividem unidades.</p><form method="dialog"><div class="row"><button class="pri">Entendi</button></div></form>');
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); undo(); } if (e.key === 'Escape' && !$('dlg').open) { pts = []; if (D) { select(null); hint(); } } });
const ptrs = new Map(); let moved = false, pinch = null, from = null;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); if (ptrs.size === 1) { moved = false; from = [e.offsetX, e.offsetY]; } if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; moved = true; } });
cv.addEventListener('pointermove', e => { const p = ptrs.get(e.pointerId); if (!p) return; const q = [e.offsetX, e.offsetY]; ptrs.set(e.pointerId, q); if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; view.tx += x - pinch.x; view.ty += y - pinch.y; zoomAt(x, y, d / (pinch.d || 1)); pinch = { d, x, y }; return; } if (!moved && Math.hypot(q[0] - from[0], q[1] - from[1]) < 6) return; if (!moved) { moved = true; view.tx += q[0] - from[0]; view.ty += q[1] - from[1]; } else { view.tx += q[0] - p[0]; view.ty += q[1] - p[1]; } draw(); });
cv.addEventListener('pointerup', e => { const had = ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (had && !moved && D && !ptrs.size) tap(e.offsetX, e.offsetY); }); cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false }); $('zin').onclick = () => zoomAt(fig.clientWidth / 2, fig.clientHeight / 2, 1.4); $('zout').onclick = () => zoomAt(fig.clientWidth / 2, fig.clientHeight / 2, 1 / 1.4); $('fit').onclick = fit;
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', draw); document.fonts?.ready.then(draw); document.body.dataset.empty = 1; new ResizeObserver(resize).observe(fig); D3 = novo(); campos(); render(); addEventListener('resize', () => { clearTimeout(tq); tq = setTimeout(quadros, 200); });
}
