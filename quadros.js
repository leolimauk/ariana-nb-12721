'use strict';
/* Preenche o modelo dos quadros (modelo.js), calcula as fórmulas e gera o Excel e as folhas para tela e impressão. */
(function (root) {
const M = typeof module !== 'undefined' ? require('./modelo.js') : root.MODELO;
const Q = 'Q - I , II & IV-A', IP = 'Inf Prel', Q3 = 'Q - III', Q4 = 'Q IV-B1', Q5 = 'Q - V', Q6 = 'Q - VI', Q7 = 'Q - VII', Q8 = 'Q - VIII', ME = 'Memória de cálculo';
const col = n => { let s = ''; for (; n; n = (n - 1 - (n - 1) % 26) / 26) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; }, num = l => [...l].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
const at = a => { const m = /^([A-Z]+)(\d+)$/.exec(a); return [+m[2], num(m[1])]; }, range = a => { const [x, y] = a.split(':'); return [...at(x), ...at(y ?? x)]; };

// ---------- campos que não vêm da planta ----------
/** [chave, rótulo, folha, célula, tipo, ajuda]. Tipo: t texto, n número, d data, p porcentagem, s lista. */
const PROJ = ['', 'R-1', 'RP1Q', 'PP-4', 'R-8', 'R-16', 'PIS', 'CAL-8', 'CSL-8', 'CSL-16', 'GI'], CELL = { R: 'G20', CS: 'I20', CA: 'K20', GI: 'G21', PI: 'G20', PP: 'I21', RP: 'K21' };
const COST = [[33, '6.1 Fundações especiais'], [34, '6.2 Elevadores'], [36, '6.3.1 Interfone'], [37, '6.3.2 Aquecedores'], [38, '6.3.3 Bombas de recalque'], [39, '6.3.4 Portões e gradis'], [40, '6.3.5 Ar-condicionado'], [41, '6.3.6 Calefação'], [42, '6.3.7 Portão eletrônico'], [43, '6.3.8 Antena coletiva de TV'], [44, '6.3.9 Gás canalizado'], [45, '6.3.10 Prevenção e combate a incêndio'], [46, '6.3.11 Para-raios'], [48, '6.4.1 Terraplenagem'], [49, '6.4.2 Urbanização'], [50, '6.4.3 Recreação'], [51, '6.4.4 Ajardinamento'], [52, '6.4.5 Ligações de serviços públicos'], [53, '6.4.6 Instalação do condomínio'], [54, '6.4.7 Muro de arrimo'], [55, '6.4.8 Sondagem'], [57, '6.5.1 Mão de obra indireta'], [58, '6.5.2 Equipamentos e ferramentas'], [60, '8. Impostos, taxas e emolumentos'], [62, '9.1 Projeto arquitetônico'], [63, '9.2 Projeto estrutural'], [64, '9.3 Projeto de instalações'], [65, '9.4 Projetos especiais']];
const SECOES = [
  ['Incorporador e responsável', '', [['inc', 'Nome do incorporador', IP, 'D6'], ['cnpj', 'CNPJ ou CPF', IP, 'D7'], ['incEnd', 'Endereço do incorporador', IP, 'D8'], ['resp', 'Responsável técnico', IP, 'F11'], ['crea', 'Registro no CREA ou CAU', IP, 'F12'], ['art', 'ART ou RRT', IP, 'F13'], ['respEnd', 'Endereço do responsável', IP, 'D14'], ['respCid', 'Cidade, UF e CEP do responsável', IP, 'D15'], ['cidade', 'Cidade da assinatura', IP, 'F36'], ['data', 'Data dos quadros', IP, 'I36', 'd']]],
  ['Projeto e terreno', '', [['obra', 'Nome do empreendimento', IP, 'D17'], ['local', 'Endereço da obra', IP, 'D18'], ['bairro', 'Bairro, cidade e UF', IP, 'D19'], ['tipo', 'Tipo de edificação', Q5, 'D12'], ['pavs', 'Número de pavimentos', IP, 'F24'], ['terr', 'Terreno, m²', IP, 'H29', 'n'], ['aprov', 'Data de aprovação do projeto', IP, 'H30', 'd'], ['alvara', 'Número do alvará', IP, 'H31'], ['vaga1', 'Vagas que são unidade autônoma', IP, 'H26', 'n'], ['vaga2', 'Vagas ligadas a uma unidade', IP, 'H27', 'n'], ['vaga3', 'Vagas de uso comum', IP, 'H28', 'n'], ['blocos', 'Número de blocos', Q5, 'E40']]],
  ['CUB e projeto-padrão', 'Use a tabela do Sinduscon do seu estado, no mês do cálculo.', [['cub', 'CUB, R$/m²', Q3, 'I18', 'n'], ['uf', 'Sinduscon (UF)', Q3, 'G17'], ['mes', 'Mês do CUB', Q3, 'F18'], ['ano', 'Ano do CUB', Q3, 'G18', 'n'], ['proj', 'Projeto-padrão', IP, 'G20', 's', PROJ], ['padrao', 'Padrão de acabamento', IP, 'F23', 's', ['', 'Baixo', 'Normal', 'Alto']], ['ppav', 'Pavimentos do projeto-padrão', Q3, 'E16', 'n'], ['parea', 'Área equivalente do projeto-padrão', Q3, 'F16', 'n'], ['qtos', 'Quartos', Q3, 'G15', 'n'], ['salas', 'Salas', Q3, 'H15', 'n'], ['banhos', 'Banhos e WC', Q3, 'I15', 'n'], ['coz', 'Cozinhas', Q3, 'J15', 'n'], ['pMat', 'Materiais, % do CUB', Q3, 'K28', 'n'], ['pMao', 'Mão de obra, % do CUB', Q3, 'K29', 'n'], ['pAdm', 'Despesas administrativas, % do CUB', Q3, 'K30', 'n'], ['pEqp', 'Equipamentos, % do CUB', Q3, 'K31', 'n']]],
  ['Custos fora do CUB (Quadro III)', 'Preencha só o que existe na obra, em reais.', [...COST.map(([r, t]) => ['c' + r, t, Q3, 'J' + r, 'n']), ['rCon', '11. Remuneração do construtor, %', Q3, 'H69', 'p'], ['rInc', '12. Remuneração do incorporador, %', Q3, 'H70', 'p']]],
  ['Informações gerais (Quadro V)', '', [['porPav', 'Unidades por pavimento', Q5, 'F16'], ['numer', 'Numeração das unidades', Q5, 'F19'], ['terreo', 'Composição do térreo', Q5, 'D23'], ['terreo2', 'Composição do térreo, continuação', Q5, 'D24'], ['pav1', 'Composição do 1º pavimento', Q5, 'D26'], ['prop', 'Proprietário do terreno', Q5, 'E31'], ['constr', 'Responsável pela construção', Q5, 'E33'], ['autor', 'Autor do projeto arquitetônico', Q5, 'E35']]],
];
const CAMPOS = SECOES.flatMap(s => s[2]);
/** Memoriais: chave, título, folha, primeira linha, linhas do modelo, colunas [letra, rótulo], linhas iniciais. */
const MEMO = [
  ['m6', 'Equipamentos (Quadro VI)', Q6, 12, 4, [['B', 'Equipamento'], ['D', 'Tipo ou material'], ['G', 'Acabamento'], ['I', 'Observações']], [['Sistema de combate a incêndio', '', '', 'De acordo com as normas do Corpo de Bombeiros'], ['Tubulação de água fria e esgoto', '', 'PVC', ''], ['Instalação elétrica', '', '', 'De acordo com as normas da concessionária'], ['Instalação de telefone', '', '', 'De acordo com as normas da concessionária']]],
  ['m7', 'Acabamentos das unidades (Quadro VII)', Q7, 13, 6, [['B', 'Dependência'], ['C', 'Pisos'], ['F', 'Paredes'], ['I', 'Tetos'], ['L', 'Outros']], ['Sala e hall', 'Quartos', 'Cozinha e área de serviço', 'Banheiro', 'Varanda e sacada', 'Área descoberta'].map(x => [x, '', '', '', ''])],
  ['m8', 'Acabamentos das áreas comuns (Quadro VIII)', Q8, 12, 3, [['B', 'Dependência'], ['C', 'Pisos'], ['F', 'Paredes'], ['I', 'Tetos'], ['L', 'Outros']], [['', '', '', '', ''], ['', '', '', '', ''], ['', '', '', '', '']]],
];

// ---------- modelo em memória ----------
const REF = /("[^"]*")|(?:'([^']+)'!)?(\$?)([A-Z]{1,3})(\$?)(\d+)(?![\d(])/g;
class Livro {
  constructor() { this.S = M.sheets.map(s => ({ ...s, cells: new Map(Object.entries(s.cells).map(([k, v]) => [k, [...v]])), h: { ...s.h }, m: s.m.map(range), a: s.a.map(range) })); this.by = new Map(this.S.map(s => [s.name, s])); }
  set(f, a, v) { const s = this.by.get(f), c = s.cells.get(a); if (c) c[1] = v; else s.cells.set(a, [0, v]); }
  /** Abre n linhas iguais à linha r, logo acima dela, e acerta as fórmulas do livro. */
  grow(f, r, n) {
    if (n <= 0) return; const s = this.by.get(f), mv = x => (x >= r ? x + n : x), old = [...s.cells], row = old.filter(([k]) => at(k)[0] === r); s.cells = new Map(old.map(([k, v]) => { const [y, x] = at(k); return [col(x) + mv(y), v]; }));
    for (let i = 0; i < n; i++) for (const [k, v] of row) s.cells.set(k.replace(/\d+$/, r + i), [v[0]]);
    const h = {}; for (const k in s.h) h[mv(+k)] = s.h[k]; for (let i = 0; i < n; i++) if (s.h[r]) h[r + i] = s.h[r]; s.h = h;
    const same = s.m.filter(m => m[0] === r && m[2] === r); s.m = s.m.map(([a, b, c, d]) => [mv(a), b, mv(c), d]); for (let i = 0; i < n; i++) for (const m of same) s.m.push([r + i, m[1], r + i, m[3]]);
    s.a = s.a.map(([a, b, c, d]) => [mv(a), b, mv(c), d]); s.grown = 1;
    for (const t of this.S) for (const c of t.cells.values()) if (typeof c[1] === 'string' && c[1][0] === '=') { let last = t.name; c[1] = c[1].replace(REF, (m, str, sh, d1, l, d2, n0, pos, all) => { if (str) return m; if (all[pos - 1] !== ':') last = sh ?? t.name; return last === f ? `${sh ? `'${sh}'!` : ''}${d1}${l}${d2}${mv(+n0)}` : m; }); }
  }
  val(f, a) { const s = this.by.get(f), c = s.cells.get(a); if (!c || c[1] === undefined) return null; if (c.length > 2) return c[2]; const v = c[1]; if (typeof v !== 'string' || v[0] !== '=') return v; c[2] = '#REF!'; return (c[2] = evalua(v.slice(1), this, f)); }
  calc() { for (const s of this.S) for (const c of s.cells.values()) c.length = Math.min(2, c.length); for (const s of this.S) for (const k of s.cells.keys()) this.val(s.name, k); return this; }
}
/** Calcula as fórmulas usadas no modelo: + - * / & comparações, SUM, SUMPRODUCT, ROUND e IF. */
function evalua(src, wb, f) {
  const T = src.match(/"[^"]*"|'[^']+'!|\$?[A-Z]{1,3}\$?\d+(?![\d(])|[A-Z]+(?=\()|\d+(?:\.\d+)?(?:E[+-]?\d+)?|<>|<=|>=|[-+*/&=<>():,]/g) ?? []; let i = 0;
  const n = v => { if (v == null || v === '') return 0; if (typeof v === 'string') { if (v[0] === '#') throw v; if (isNaN(+v)) throw '#VALUE!'; return +v; } return +v; }, flat = v => (Array.isArray(v) ? v : [v]);
  const atom = () => { let t = T[i++]; if (t === '(') { const v = cmp(); i++; return v; } if (t === '-') return -n(atom()); if (t === '+') return n(atom()); if (t[0] === '"') return t.slice(1, -1); if (/^\d/.test(t)) return +t;
    if (T[i] === '(') { i++; const a = []; while (T[i] !== ')') { a.push(cmp()); if (T[i] === ',') i++; } i++; const nums = x => flat(x).map(v => (typeof v === 'string' && v[0] !== '#' ? 0 : n(v)));
      if (t === 'SUM') return a.flatMap(nums).reduce((x, y) => x + y, 0); if (t === 'SUMPRODUCT') { const c = a.map(nums); return c[0].reduce((x, _, k) => x + c.reduce((p, q) => p * q[k], 1), 0); }
      if (t === 'ROUND') { const p = 10 ** a[1], v = n(a[0]) * p; return Math.sign(v) * Math.round(Math.abs(v) + 1e-7) / p; } if (t === 'IF') return a[0] ? a[1] : a[2]; throw '#NAME?'; }
    let sh = f; if (t[0] === "'") { sh = t.slice(1, -2); t = T[i++]; } t = t.replace(/\$/g, ''); if (T[i] !== ':') return wb.val(sh, t); i++; const [a, b, c, d] = range(t + ':' + T[i++].replace(/\$/g, '')), o = []; for (let y = a; y <= c; y++) for (let x = b; x <= d; x++) o.push(wb.val(sh, col(x) + y)); return o; };
  const mul = () => { let v = atom(); while (T[i] === '*' || T[i] === '/') { const o = T[i++], w = n(atom()); if (o === '/' && !w) throw '#DIV/0!'; v = o === '*' ? n(v) * w : n(v) / w; } return v; };
  const add = () => { let v = mul(); while (T[i] === '+' || T[i] === '-') { const o = T[i++], w = n(mul()); v = o === '+' ? n(v) + w : n(v) - w; } return v; };
  const cat = () => { let v = add(); while (T[i] === '&') { i++; v = `${v ?? ''}${add() ?? ''}`; } return v; };
  const cmp = () => { const v = cat(), o = T[i]; if (!/^(=|<>|<|>|<=|>=)$/.test(o ?? '')) return v; i++; const w = cat(), z = x => x ?? (typeof (v ?? w) === 'string' ? '' : 0), a = z(v), b = z(w); return o === '=' ? a === b : o === '<>' ? a !== b : o === '<' ? a < b : o === '>' ? a > b : o === '<=' ? a <= b : a >= b; };
  try { const v = cmp(); return v == null ? 0 : v; } catch (e) { if (typeof e === 'string') return e; throw e; }
}

// ---------- preencher ----------
const dec = s => { if (typeof s === 'number') return s; s = String(s ?? '').trim(); const v = parseFloat(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(v) ? v : 0; };
const serial = d => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d ?? ''); return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) + 25569 : ''; }, key = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const g = v => String(+(+v).toFixed(6));
/** Soma à vista, como "=56+6*0.75"; com muitos termos, só o total. */
function terms(t, eq) { if (!t?.length) return null; const p = t.map(([a, k, m]) => g(a) + (eq ? '*' + g(k) : '') + (m !== 1 ? '*' + g(m) : '')); if (p.length === 1 && !p[0].includes('*')) return t[0][0]; const f = '=' + p.join('+'); return f.length < 1500 ? f : t.reduce((s, [a, k, m]) => s + a * (eq ? k : 1) * m, 0); }
const linhas = s => new Map(String(s ?? '').split(/[\n;]/).map(l => /^(.*?)\s*[:=]\s*([\d.,]+)\s*$/.exec(l)).filter(Boolean).map(m => [key(m[1]), dec(m[2])]));
/** "Casa 01, Casa 02, Casa 03, Loja 1" vira "Casa 01 a Casa 03, Loja 1". */
function resume(names) { const o = [], P = names.map(s => /^(.*?)(\d+)$/.exec(s)); for (let i = 0; i < names.length; i++) { let j = i; while (P[j] && P[j + 1] && P[j + 1][1] === P[j][1] && +P[j + 1][2] === +P[j][2] + 1) j++; if (j - i > 1) { o.push(`${names[i]} a ${names[j]}`); i = j; } else o.push(names[i]); } return o.join(', '); }
function preencher(c, d) {
  const L = new Livro(), U = c.Q2, n = Math.max(U.length, c.Q1.length), x = Math.max(0, n - 35), T = 58 + x, ch = [], chk = (ok, t) => ch.push({ ok, t });
  L.grow(Q, 57, x); L.grow(Q4, 51, Math.max(0, U.length - 35)); L.grow(ME, 4, c.R.length - 1); if (c.R.length > 1) { L.set(ME, 'E' + (c.R.length + 4), `=SUMPRODUCT(E4:E${c.R.length + 3},$D$4:$D$${c.R.length + 3})`); L.set(ME, 'G' + (c.R.length + 4), `=SUMPRODUCT(G4:G${c.R.length + 3},$D$4:$D$${c.R.length + 3})`); }
  for (const [k, , f, a, t] of CAMPOS) { let v = d[k] ?? ''; if (t === 'n') v = v === '' ? '' : dec(v); if (t === 'p') v = v === '' ? '' : dec(v) / 100; if (t === 'd') v = serial(v); if (k === 'proj') continue; if (v !== '' || t !== 'n') L.set(f, a, v); }
  for (const a of ['G20', 'I20', 'K20', 'G21', 'I21', 'K21']) L.set(IP, a, ''); if (d.proj) L.set(IP, CELL[d.proj.slice(0, 2)] ?? 'G20', d.proj); L.set(Q3, 'H69', d.rCon ? dec(d.rCon) / 100 : 0); L.set(Q3, 'H70', d.rInc ? dec(d.rInc) / 100 : 0);
  // o que a página sabe responder sozinha
  const names = U.map(u => u.nome), auto = (k, f, a, v) => { if (!String(d[k] ?? '').trim()) L.set(f, a, v); };
  auto('prop', Q5, 'E31', '=E29'); auto('numer', Q5, 'F19', resume(names)); auto('pavs', IP, 'F24', c.Q1.length ? c.Q1.reduce((s, P) => s + P.S, 0) : ''); L.set(Q5, 'D14', "='Inf Prel'!F24"); auto('tipo', Q5, 'D12', 'Residencial'); auto('blocos', Q5, 'E40', '1');
  for (const [k, , f, r0, base, cols] of MEMO) { const R = (d[k] ?? MEMO.find(m => m[0] === k)[6]).filter((r, i) => i < base || r.some(Boolean)); L.grow(f, r0 + base - 1, R.length - base); R.forEach((r, i) => cols.forEach(([l], j) => L.set(f, l + (r0 + i), r[j] ?? ''))); }
  // Quadro I
  c.Q1.forEach((P, i) => { const r = 23 + i, t = P.t ?? {}, s = (l, v) => v !== null && L.set(Q, l + r, v), np = (t.NP ?? []).filter(z => z[1] === 1), nd = (t.NP ?? []).filter(z => z[1] !== 1);
    s('A', P.nome); s('B', terms(t.PP)); s('C', terms(t.PD)); s('D', terms(t.PD, 1)); s('G', terms(np)); s('H', terms(nd)); s('I', terms(nd, 1)); s('L', terms(t.CP)); s('M', terms(t.CD)); s('N', terms(t.CD, 1)); s('S', P.S);
    for (const [l, f] of Object.entries({ E: 'B#+C#', F: 'B#+D#', J: 'G#+H#', K: 'G#+I#', O: 'L#+M#', P: 'L#+N#', Q: 'E#+J#+O#', R: 'F#+K#+P#' })) s(l, '=' + f.replace(/#/g, r)); });
  // Quadros II, IV-A e IV-B
  const pay = new Set(String(d.dadas ?? '').split(/[,;\n]/).map(key).filter(Boolean)), sub = U.some(u => pay.has(u.key)), excl = linhas(d.excl), all = excl.size ? 0 : dec(d.excl), terr = dec(d.terr);
  U.forEach((u, i) => { const r = 23 + i, t = u.t ?? {}, np = (t.NP ?? []).filter(z => z[1] === 1), nd = (t.NP ?? []).filter(z => z[1] !== 1), s = (l, v) => v !== null && L.set(Q, l + r, v), F = o => { for (const l in o) s(l, '=' + o[l].replace(/#/g, r).replace(/@/g, T)); };
    s('U', u.nome); s('V', terms(t.PP)); s('W', terms(t.PD)); s('X', terms(t.PD, 1)); s('AA', terms(np)); s('AB', terms(nd)); s('AC', terms(nd, 1)); s('AO', 'x'); s('AP', u.q);
    F({ Y: 'V#+W#', Z: 'V#+X#', AD: 'AA#+AB#', AE: 'AA#+AC#', AF: 'Z#+AE#', AG: 'ROUND(AF#/$AF$@,9)', AH: 'ROUND(AG#*$L$@,4)', AI: 'ROUND(AG#*$M$@,4)', AJ: 'ROUND(AG#*$N$@,4)', AK: 'AH#+AI#', AL: 'AH#+AJ#', AM: 'ROUND(Y#+AD#+AK#,4)', AN: 'ROUND(AF#+AL#,4)', AR: 'U#', AS: 'AN#', AT: "ROUND(AU#*'Q - III'!$J$71,2)", AU: 'AG#', BC: 'AP#', BE: 'BC#-BD#' });
    if (sub) { const p = pay.has(u.key); if (p) s('BD', u.q); F({ AV: p ? '0' : 'AU#', AW: 'ROUND(AV#/$AV$@,9)', AX: 'ROUND(AW#*$AS$@,4)', AY: "ROUND(AW#*'Q - III'!$J$71,2)", AZ: p ? '0' : 'AY#-AT#', BA: p ? 'AM#' : '0', BB: 'ROUND(AW#*$BA$@,4)' }); }
    const y = 17 + i, ref = l => `'${Q}'!${l}${r}`, z = (l, v) => L.set(Q4, l + y, v); z('A', '=' + ref('U')); z('B', '=' + ref('V')); z('C', '=' + ref('W')); z('D', `=B${y}+C${y}`); z('E', `=${ref('AD')}+${ref('AK')}`); z('F', `=D${y}+E${y}`); z('J', '=' + ref('AG')); z('K', '=' + ref('AP')); z('L', d['o:' + u.key] ?? '');
    if (terr) { z('G', excl.get(u.key) ?? all); z('H', `=ROUND(J${y}*('${IP}'!$H$29-$G$${52 + Math.max(0, U.length - 35)}),4)`); z('I', `=G${y}+H${y}`); } });
  c.R.forEach((r, i) => { const y = 4 + i, s = (l, v) => L.set(ME, l + y, v); s('A', r.nome); s('B', r.pav); s('C', CAT[r.cat]); s('D', r.rep); s('E', r.a); s('F', r.k); s('G', `=E${y}*F${y}`); if (r.written != null) s('H', r.written); });
  L.calc(); // campo em branco continua em branco nas outras folhas, em vez de virar 0 ou 00/01/1900
  for (const x of L.S) for (const k of x.cells.values()) if (k[2] === '' && /^='?[^"()]+$/.test(k[1])) k[1] = `=IF(${k[1].slice(1)}="","",${k[1].slice(1)})`;
  // conferência entre as folhas
  const v = (f, a) => +L.val(f, a) || 0, f2 = z => z.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), tb = 52 + Math.max(0, U.length - 35), err = []; for (const s of L.S) for (const [k, cc] of s.cells) if (typeof cc[2] === 'string' && /^#(REF|DIV|VALUE|NAME)/.test(cc[2])) err.push(`${s.name} ${k}`);
  if (U.length) {
    if (err.length) chk(false, `Fórmula com erro em ${err.slice(0, 3).join(', ')}.`); const a = v(Q, 'Q' + T), b = v(Q, 'AM' + T), e = v(Q4, 'F' + tb), lim = 0.0001 * c.units + 0.01 + a * 1e-8 * c.units; const same = Math.abs(a - b) <= lim && Math.abs(b - e) <= 0.001; chk(same, same ? `Quadros I, II e IV-B têm a mesma área total: ${f2(a)} m².` : `Área total diferente: Quadro I ${f2(a)}, Quadro II ${f2(b)}, Quadro IV-B ${f2(e)} m².`);
    if (dec(d.cub)) { const g0 = v(Q3, 'J71'), h = v(Q, 'AT' + T), okc = Math.abs(g0 - h) <= Math.max(1, g0 * 1e-8 * c.units); chk(okc, okc ? `O custo das unidades fecha com o custo global: R$ ${f2(g0)}.` : `O custo das unidades (R$ ${f2(h)}) difere do custo global (R$ ${f2(g0)}).`); }
    if (terr) { const s = v(Q4, 'I' + tb), ex = v(Q4, 'G' + tb); chk(ex <= terr, ex <= terr ? `As partes do terreno somam ${f2(s)} m².` : `O terreno de uso exclusivo (${f2(ex)} m²) é maior que o terreno (${f2(terr)} m²).`); }
  }
  const pc = ['pMat', 'pMao', 'pAdm', 'pEqp'].map(k => dec(d[k])), sp = pc.reduce((s, q) => s + q, 0); if (sp && Math.abs(sp - 100) > 0.011) chk(false, `Os percentuais do CUB somam ${f2(sp)}%, e deveriam somar 100%.`);
  const want = [['cub', 'CUB'], ['uf', 'Sinduscon'], ['mes', 'mês do CUB'], ['ano', 'ano do CUB'], ['proj', 'projeto-padrão'], ['padrao', 'padrão de acabamento'], ['pMat', 'percentuais do CUB'], ['inc', 'incorporador'], ['cnpj', 'CNPJ ou CPF'], ['resp', 'responsável técnico'], ['crea', 'registro profissional'], ['art', 'ART ou RRT'], ['obra', 'nome do empreendimento'], ['local', 'endereço da obra'], ['bairro', 'cidade'], ['terr', 'terreno'], ['aprov', 'data de aprovação'], ['alvara', 'alvará'], ['constr', 'responsável pela construção'], ['autor', 'autor do projeto'], ['data', 'data dos quadros']], miss = want.filter(([k]) => !String(d[k] ?? '').trim()).map(z => z[1]);
  for (const [k, t] of [['m7', 'acabamentos das unidades'], ['m8', 'acabamentos das áreas comuns']]) if (!(d[k] ?? []).some(r => r.slice(1).some(Boolean))) miss.push(t);
  const un = [...pay].filter(k => !U.some(u => u.key === k)); if (un.length) chk(false, `Unidade dada em pagamento que não existe na lista: ${un.slice(0, 3).join(', ')}.`); const ue = [...excl.keys()].filter(k => !U.some(u => u.key === k)); if (ue.length) chk(false, `Terreno exclusivo de unidade que não existe na lista: ${ue.slice(0, 3).join(', ')}.`);
  return { L, checks: ch, falta: miss, T, tb, custo: v(Q3, 'J71'), unit: v(Q3, 'J72') };
}
const CAT = { pc: 'Privativa coberta', pd: 'Privativa descoberta ou diferente', np: 'Vaga ou comum não proporcional', cc: 'Comum coberta', cd: 'Comum descoberta' };

// ---------- Excel ----------
const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
let crcT; const crc = b => { crcT ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }); let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zip(files) { const E = new TextEncoder(), out = [], dir = []; let off = 0; const w = (...p) => { const b = new Uint8Array(p.reduce((s, [n]) => s + n, 0)), v = new DataView(b.buffer); let o = 0; for (const [n, x] of p) { n === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += n; } return b; };
  for (const [name, txt] of files) { const n = E.encode(name), d = E.encode(txt), h = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x5a21], [4, crc(d)], [4, d.length], [4, d.length], [2, n.length], [2, 0]]; out.push(w([4, 0x04034b50], ...h), n, d); dir.push(w([4, 0x02014b50], [2, 20], ...h, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]), n); off += 30 + n.length + d.length; }
  const ds = dir.reduce((s, b) => s + b.length, 0), all = [...out, ...dir, w([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, ds], [4, off], [2, 0])], r = new Uint8Array(all.reduce((s, b) => s + b.length, 0)); let o = 0; for (const b of all) { r.set(b, o); o += b.length; } return r; }
function xlsx(L) {
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', A = a => `$${col(a[1])}$${a[0]}:$${col(a[3])}$${a[2]}`, q = s => `'${s}'`, files = [];
  L.S.forEach((s, i) => { const R = new Map(); for (const [k, c] of s.cells) { const [y, x] = at(k); if (!R.has(y)) R.set(y, []); R.get(y).push([x, k, c]); } for (const y in s.h) if (!R.has(+y)) R.set(+y, []);
    const body = [...R].sort((a, b) => a[0] - b[0]).map(([y, cs]) => `<row r="${y}"${s.h[y] ? ` ht="${s.h[y]}" customHeight="1"` : ''}>${cs.sort((a, b) => a[0] - b[0]).map(([, k, c]) => { const v = c[2], f = typeof c[1] === 'string' && c[1][0] === '=', st = ` s="${c[0]}"`; if (c[1] === undefined || c[1] === null) return `<c r="${k}"${st}/>`; if (f) return typeof v === 'string' ? `<c r="${k}"${st} t="${v[0] === '#' ? 'e' : 'str'}"><f>${xe(c[1].slice(1))}</f><v>${xe(v)}</v></c>` : `<c r="${k}"${st}><f>${xe(c[1].slice(1))}</f><v>${v}</v></c>`; return typeof c[1] === 'number' ? `<c r="${k}"${st}><v>${c[1]}</v></c>` : `<c r="${k}"${st} t="inlineStr"><is><t xml:space="preserve">${xe(c[1])}</t></is></c>`; }).join('')}</row>`).join('');
    files.push([`xl/worksheets/sheet${i + 1}.xml`, `${H}<worksheet xmlns="${NS}spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"${s.z0 ? ' showZeros="0"' : ''}${i ? '' : ' tabSelected="1"'} workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="12.75"/><cols>${s.w.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData>${s.m.length ? `<mergeCells count="${s.m.length}">${s.m.map(m => `<mergeCell ref="${A(m).replace(/\$/g, '')}"/>`).join('')}</mergeCells>` : ''}<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.4" bottom="0.5" header="0.2" footer="0.3"/><pageSetup paperSize="9" orientation="${s.land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="${s.a.length > 1 || s.grown ? 0 : 1}"/></worksheet>`]); });
  const n = L.S.length, dn = L.S.map((s, i) => `<definedName name="_xlnm.Print_Area" localSheetId="${i}">${s.a.map(a => xe(q(s.name)) + '!' + A(a)).join(',')}</definedName>` + (s.grown && [Q, Q4].includes(s.name) ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${xe(q(s.name))}!$${s.name === Q ? '13:$22' : '11:$16'}</definedName>` : '')).join('');
  files.unshift(['[Content_Types].xml', `${H}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${L.S.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${L.S.map((s, i) => `<sheet name="${xe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${dn}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${NS}package/2006/relationships">${L.S.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`], ['xl/styles.xml', M.styles]);
  return zip(files);
}

// ---------- tela e impressão ----------
function mostra(v, n = 'General') {
  if (v == null || v === '') return ''; if (typeof v !== 'number') return String(v); if (n === '@') return String(v).replace('.', ',');
  if (/yy/.test(n)) return new Date((v - 25569) * 864e5).toLocaleDateString('pt-BR', { timeZone: 'UTC' }); const p = n.split(';'); if (v === 0 && p.length > 2) return p[2].replace(/"|_.|\*./g, '').trim().replace(/^-\??\??$/, '-'); const s = p[0].replace(/"[^"]*"|\\.|_.|\*.|\[[^\]]*\]/g, '');
  if (s === 'General') return String(+v.toFixed(6)).replace('.', ','); const pc = s.includes('%'), d = (/\.([0#]+)/.exec(s)?.[1] ?? '').length; return (pc ? v * 100 : v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: s.includes(',') }) + (pc ? '%' : '');
}
const NOMES = [['Preliminares'], ['I', 'II', 'IV-A'], ['III'], ['IV-B'], ['V'], ['VI'], ['VII'], ['VIII'], ['Memória']], ORD = ['Preliminares', 'I', 'II', 'III', 'IV-A', 'IV-B', 'V', 'VI', 'VII', 'VIII', 'Memória'];
/** Folhas em HTML, na ordem dos quadros: [{ id, land, w, html }]. */
function folhas(L) {
  const P = []; L.S.forEach((s, i) => s.a.forEach((a, j) => {
    const [y0, x0, y1, x1] = a, px = x => Math.round((s.w[x - 1] ?? 9.14) * 7 + 5), skip = new Set(), span = new Map(); for (const [r1, c1, r2, c2] of s.m) { span.set(r1 + ',' + c1, [r2 - r1 + 1, Math.min(c2, x1) - c1 + 1]); for (let y = r1; y <= r2; y++) for (let x = c1; x <= c2; x++) if (y !== r1 || x !== c1) skip.add(y + ',' + x); }
    let w = 0, H = '<colgroup>'; for (let x = x0; x <= x1; x++) { w += px(x); H += `<col style="width:${px(x)}px">`; } H += '</colgroup>'; let hh = 0;
    for (let y = y0; y <= y1; y++) { const ht = (s.h[y] ?? 12.75) * 4 / 3; hh += ht; H += `<tr style="height:${ht.toFixed(1)}px">`; for (let x = x0; x <= x1; x++) { if (skip.has(y + ',' + x)) continue; const c = s.cells.get(col(x) + y), t = M.css[c?.[0]] ?? {}, v = c ? (c.length > 2 ? c[2] : c[1]) : null, full = X => { const o = s.cells.get(col(X) + y); return !!o && (o[2] ?? o[1] ?? '') !== ''; }; let sp = span.get(y + ',' + x);
      if (!sp && v && t.h === 'centerContinuous') { let e = x; while (e < x1 && !full(e + 1) && M.css[s.cells.get(col(e + 1) + y)?.[0]]?.h === 'centerContinuous') skip.add(y + ',' + ++e); if (e > x) sp = [1, e - x + 1]; } let B = t.B; if (sp) { const e = M.css[s.cells.get(col(x + sp[1] - 1) + (y + sp[0] - 1))?.[0]]?.B; B = [t.B?.[0] ?? 0, e?.[1] ?? 0, e?.[2] ?? 0, t.B?.[3] ?? 0]; }
      const txt = s.z0 && v === 0 ? '' : mostra(v, t.n), k = []; if (B) k.push(`border-width:${B.map(b => b + 'px').join(' ')}`); if (t.g) k.push(`background:${t.g}`); if (t.c) k.push(`color:${t.c}`); if (txt) { k.push(`font-size:${(t.z ?? 10) * 4 / 3}px`); if (t.b) k.push('font-weight:700'); if (t.i) k.push('font-style:italic'); const al = t.h === 'centerContinuous' ? 'center' : t.h && t.h !== 'general' ? t.h : typeof v === 'number' && t.n !== '@' ? 'right' : 'left'; if (al !== 'left') k.push(`text-align:${al}`); if (t.v === 'center' || t.v === 'top') k.push(`vertical-align:${t.v === 'top' ? 'top' : 'middle'}`); if (t.w || (sp && txt.length > 60)) k.push('white-space:pre-wrap'); else if (!t.r && x < x1 && full(x + (sp?.[1] ?? 1))) k.push('overflow:hidden'); if (t.d) k.push(`padding-left:${t.d * 9}px`); }
      H += `<td${sp ? `${sp[0] > 1 ? ` rowspan="${sp[0]}"` : ''}${sp[1] > 1 ? ` colspan="${sp[1]}"` : ''}` : ''}${k.length ? ` style="${k.join(';')}"` : ''}>${txt ? (t.r ? `<span class="vt">${xe(txt)}</span>` : xe(txt)) : ''}</td>`; } H += '</tr>'; }
    P.push({ id: NOMES[i][j], land: s.land, w, h: hh, html: `<table class="xl" style="width:${w}px">${H}</table>` }); }));
  return P.sort((a, b) => ORD.indexOf(a.id) - ORD.indexOf(b.id));
}
/** Lê os dados de uma planilha já preenchida neste modelo. get(folha, célula) devolve o valor. */
function importar(get) {
  const d = {}; for (const [k, , f, a, t] of CAMPOS) { let v = get(f, a); if (v == null || v === '' || k === 'proj') continue; if (t === 'd') { v = v instanceof Date ? v : typeof v === 'number' ? new Date(Math.round((v - 25569) * 864e5)) : null; if (!v || isNaN(v)) continue; d[k] = new Date(+v + 432e5).toISOString().slice(0, 10); } else if (t === 'n') { if (typeof v === 'number' && v) d[k] = String(+v.toFixed(4)).replace('.', ','); } else if (t === 'p') { if (get(f, a.replace('H', 'J')) > 0) d[k] = String(+(v * 100).toFixed(4)).replace('.', ','); } else d[k] = String(v).trim(); }
  for (const a of Object.values(CELL)) { const v = String(get(IP, a) ?? '').trim(); if (v) d.proj = PROJ.includes(v) ? v : PROJ.find(p => key(p).replace(/\W/g, '') === key(v).replace(/\W/g, '')) ?? ''; }
  delete d.numer; delete d.pavs; for (const [k, , f, r0, base, cols] of MEMO) { const R = []; for (let r = r0; r < r0 + base; r++) { const x = cols.map(([l]) => String(get(f, l + r) ?? '').trim()); if (x.some(Boolean)) R.push(x); } if (R.length) d[k] = R; }
  return d;
}
const api = { SECOES, CAMPOS, MEMO, Livro, evalua, preencher, xlsx, folhas, mostra, importar, dec, col };
if (typeof module !== 'undefined') module.exports = api; else root.QUADROS = api;
})(typeof window !== 'undefined' ? window : globalThis);
