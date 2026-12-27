const test = require('node:test'), assert = require('node:assert/strict');
const N = require('../nucleo.js');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);
const dxf = (ents, head = '') => `0\nSECTION\n2\nHEADER\n${head}0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${ents.join('\n')}\n0\nENDSEC\n0\nEOF`;
const line = (a, b, c, d, l = 'P') => `0\nLINE\n8\n${l}\n10\n${a}\n20\n${b}\n11\n${c}\n21\n${d}`;
const box = (x, y, w, h) => [line(x, y, x + w, y), line(x + w, y, x + w, y + h), line(x + w, y + h, x, y + h), line(x, y + h, x, y)];
const run = (ents, tol = 0.02, bb = [-1e3, -1e3, 1e3, 1e3]) => { const g = N.explode(N.parseDXF(dxf(ents))), on = Object.fromEntries(g.layers.map(l => [l, true])); return { g, F: N.faces(g.polys, on, bb, tol).F }; };
const areas = F => F.map(f => +f.area.toFixed(4)).sort((a, b) => a - b);

test('retângulo, divisão em T e ponta solta', () => { const { F } = run([...box(0, 0, 10, 6), line(4, 0, 4, 6), line(7, 3, 8, 3)]); assert.deepEqual(areas(F), [24, 36]); });
test('linhas sobrepostas não quebram o fechamento', () => { const { F } = run([...box(0, 0, 10, 6), ...box(10, 0, 5, 4)]); assert.deepEqual(areas(F), [20, 60]); });
test('folga entre pontas respeita a tolerância', () => { const e = [line(0, 0, 9.97, 0), line(10, 0, 10, 6), line(10, 6, 0, 6), line(0, 6, 0, 0)]; assert.equal(run(e, 0.01).F.length, 0); near(run(e, 0.05).F[0].area, 60, 0.2); });
test('ilha solta é achada, mas não descontada sozinha', () => { const { F } = run([...box(0, 0, 10, 10), ...box(4, 4, 2, 2)]); const f = F.find(f => f.area > 50); near(f.area, 100); assert.equal(f.holes.length, 1); near(f.holes[0].area, 4); });
test('círculo, arco de polilinha, elipse e spline', () => {
  near(run(['0\nCIRCLE\n8\nP\n10\n0\n20\n0\n40\n5']).F[0].area, Math.PI * 25, Math.PI * 25 * 0.0006);
  near(run(['0\nLWPOLYLINE\n8\nP\n90\n2\n70\n1\n10\n0\n20\n0\n42\n1\n10\n4\n20\n0\n42\n1']).F[0].area, Math.PI * 4, 0.01);
  near(run(['0\nELLIPSE\n8\nP\n10\n0\n20\n0\n11\n6\n21\n0\n40\n0.5\n41\n0\n42\n6.283185307']).F[0].area, Math.PI * 18, 0.05);
  const s = '0\nSPLINE\n8\nP\n70\n8\n71\n2\n40\n0\n40\n0\n40\n0\n40\n1\n40\n1\n40\n1\n10\n0\n20\n0\n10\n2\n20\n4\n10\n4\n20\n0'; near(run([s, line(4, 0, 0, 0)]).F[0].area, 16 / 3, 0.02);
});
test('POLYLINE antiga e bloco girado, com escala', () => {
  const v = (x, y) => `0\nVERTEX\n8\nP\n10\n${x}\n20\n${y}`; near(run(['0\nPOLYLINE\n8\nP\n66\n1\n70\n1', v(0, 0), v(5, 0), v(5, 3), v(0, 3), '0\nSEQEND']).F[0].area, 15);
  const t = `0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n2\nB1\n10\n0\n20\n0\n${box(0, 0, 2, 3).join('\n')}\n0\nENDBLK\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nINSERT\n8\nP\n2\nB1\n10\n5\n20\n5\n41\n2\n42\n2\n50\n30\n0\nENDSEC\n0\nEOF`, g = N.explode(N.parseDXF(t)); near(N.faces(g.polys, { P: true }, [-99, -99, 99, 99], 0.01).F[0].area, 24, 1e-3);
});
test('camada desligada e folha de impressão', () => { const t = `0\nSECTION\n2\nTABLES\n0\nLAYER\n2\nOFF\n70\n0\n62\n-7\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${line(0, 0, 1, 1, 'OFF')}\n${line(0, 0, 1, 1)}\n67\n1\n0\nENDSEC\n0\nEOF`, g = N.explode(N.parseDXF(t)); assert.ok(g.hidden.has('OFF')); assert.equal(g.polys.length, 1); });
test('unidade do arquivo, com desconfiança', () => { const P = [{ p: [0, 0, 20000, 0] }]; assert.equal(N.unitOf(4, P, [0, 0, 20000, 9000]).f, 0.001); assert.deepEqual(N.unitOf(6, P, [0, 0, 20000, 9000]), { f: 0.001, from: 'estimativa' }); assert.equal(N.unitOf(null, [{ p: [0, 0, 1000, 0, 1000, 600] }], [0, 0, 1500, 600]).f, 0.01); });
test('nome e área no mesmo texto', () => { const p = [0, 0, 9, 0, 9, 9, 0, 9]; assert.deepEqual(N.labels(p, [], [{ s: 'Jardineira A=16,00m2', x: 1, y: 1 }]), { written: 16, name: 'Jardineira' }); assert.deepEqual(N.labels(p, [], [{ s: '101', x: 1, y: 1 }, { s: 'Área: 60,00 m²', x: 1, y: 2 }]), { written: 60, name: 'Unidade 101' }); });
test('mensagem clara para DWG', () => assert.throws(() => N.parseDXF('AC1032xxxx'), /DWG/));
test('área escrita', () => { for (const [s, v] of [['A=88,20m2', 88.2], ['1.234,56 m²', 1234.56], ['12.50 M2', 12.5], ['Área: 9 m²', 9], ['h=2,80m', null]]) assert.equal(N.parseArea(s), v, s); });
test('texto do AutoCAD com expoente e acento', () => { const g = N.explode(N.parseDXF(dxf(['0\nMTEXT\n8\nP\n10\n1\n20\n1\n40\n1\n1\n{\\fArial|b0;\\U+00C1rea 10,5 m\\S2^;}']))); assert.equal(g.texts[0].s, 'Área 10,5 m2'); assert.equal(N.parseArea(g.texts[0].s), 10.5); });
test('tipo pelo nome', () => { for (const [s, c] of [['Apto 101', 'pc'], ['Sacada 101', 'pd'], ['Vaga 12', 'np'], ['Hall', 'cc'], ['Escada', 'cc'], ['Jardim', 'cd'], ['Dormitório', null]]) assert.equal(N.guess(s), c, s); });
test('rótulo fica dentro de área em L', () => { const p = [0, 0, 10, 0, 10, 1, 1, 1, 1, 10, 0, 10], [x, y] = N.inner(p); assert.ok(N.pip(x, y, p)); });

const P = { kPd: 0.75, kNp: 0.5, kCd: 0.1, cub: 2000, terr: 500 }, r = (nome, cat, area, pav = 'Tipo', rep = 1, x = {}) => ({ nome, cat, area, pav, rep, k: null, ...x });
test('quadros fecham, com conta feita à mão', () => {
  const c = N.calc([r('A1', 'pc', 50, 'Tipo', 2), r('A1', 'pd', 8, 'Tipo', 2), r('A2', 'pc', 70, 'Tipo', 2), r('Hall', 'cc', 20, 'Tipo', 2), r('Jardim', 'cd', 40, 'Térreo')], P);
  near(c.T.real, 2 * 148 + 40); near(c.T.eq, 2 * (50 + 6 + 70 + 20) + 4); const [a, b] = c.Q2; near(a.Z, 56); near(b.Z, 70); near(a.cp, 56 / 252); near(a.com, (56 / 252) * 80); near(a.eq, 56 + (56 / 252) * 44); near(a.custo, a.eq * 2000); near(c.dif, 0); near(2 * (a.cp + b.cp), 1); assert.ok(c.C[0].ok); assert.equal(c.units, 4);
});
test('vaga em outro pavimento entra na unidade certa e no rateio', () => { const c = N.calc([r('Apto 1', 'pc', 60), r('Apto 2', 'pc', 60), r('apto 1 ', 'np', 12, 'Subsolo')], P); assert.equal(c.Q2.length, 2); near(c.Q2[0].Z, 66); near(c.Q2[0].NP, 12); near(c.dif, 0); assert.match(N.calc([r('Apto 1', 'pc', 60), r('Apto 9', 'np', 12)], P).C.map(x => x.t).join(), /Vaga sem unidade.*Apto 9/); });
test('duplex junta pavimentos só quando pedido', () => { const R = [r('Cob', 'pc', 60, '9º'), r('Cob', 'pc', 40, '10º')]; assert.equal(N.calc(R, P).Q2.length, 2); const c = N.calc(R, { ...P, duplex: true }); assert.equal(c.Q2.length, 1); near(c.Q2[0].priv, 100); near(c.dif, 0); });
test('coeficiente próprio muda o grupo', () => { const c = N.calc([r('Casa de máquinas', 'cc', 10, 'Cob', 1, { k: 0.5 }), r('A', 'pc', 50)], P); near(c.T.CP, 0); near(c.T.CD, 10); near(c.T.CDe, 5); near(c.dif, 0); });
test('igual à versão antiga nos casos que ela tratava', () => { const c = N.calc([r('L1', 'pc', 88.2), r('L2', 'pc', 86), r('L1', 'pd', 10), r('Via', 'cc', 30)], P); const s = 88.2 + 7.5 + 86; near(c.Q2[0].cp, 95.7 / s); near(c.Q2[0].eq, 95.7 + (95.7 / s) * 30); });
test('avisos', () => { const t = N.calc([r('A', 'pc', 50, 'Tipo', 2, { written: 60 }), r('B', 'pc', 50, 'Tipo', 3), r('', 'cc', 5)], P).C.filter(x => !x.ok).map(x => x.t).join('|'); for (const re of [/Medida diferente/, /pavimentos iguais diferente/, /sem nome/]) assert.match(t, re); });
