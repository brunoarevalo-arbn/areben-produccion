// Libres del 13-nov asignados por lo que Bruno ve en las CÁMARAS (23-nov). Al final llama
// `sincronizarGastoDelTiempo` en cada registro tocado (el gasto automático sigue al registro: un libre que pasa a
// una orden pierde el gasto de taller; una muestra que se achica, achica su gasto de desarrollo).
//
// 1. 07:03 Recta «Atraque de bikinis dobles chocolate y lunares» ⇒ REBECCA Cocoa (LUNRCH).
// 2. Tarde: BERMUDAS DE MUESTRA para fotos, 5 u (Bruno): 2 XL negras lisas + 1 XL camuflada SALIERON DE
//    PRODUCCIÓN (cortadas el 13-nov: la OP ya las descuenta, NG cortadas 32 → cantidad 30 · CAMO 30 → 29) y
//    2 grises con recortes camuflados (XL y S) = MUESTRA, sin OP. La tablet tiene 2 registros «Muestra Stunned»
//    (12:13 Recta 49,2 · 13:33 sin máquina 40,17). Cada uno se parte POR UNIDAD: NG 2/5 · CAMO 1/5 · muestra 2/5.
//    Lo de producción pasa a «Proceso Completado» + SKU (si queda como Muestra, `loteCorte` lo descarta y ⛔ llega
//    a la OP); lo de muestra queda «Muestra Stunned» (gasto de desarrollo Stunned).
//   npx tsx --env-file=.env prisma/libres-camaras-23nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/libres-camaras-23nov.ts --aplicar
import { prisma as p } from '../lib/prisma';
import { sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';

const aplicar = process.argv.includes('--aplicar');
const NOTA = ' · [asignado 23-nov por CÁMARAS (Bruno)]';
const ATRAQUE = { id: 'cmweu6nn8000008jpphny6ioi', total: 28.05, sku: 'ZAT-BIK-LUNRCH-001' };
const BERMUDAS = [
  { id: 'cmwf60ua2000008jjchpe7y0g', total: 49.2 },
  { id: 'cmwf8kks4000308jjnfakg6az', total: 40.17 },
];
// unidades: [sku | null = muestra, cuántas]
const REPARTO: [string | null, number][] = [['STU-BER-NG-001', 2], ['STU-BER-CAMO-001', 1], [null, 2]];

const seg = (h: string) => { const [a, b, c] = h.split(':').map(Number); return a * 3600 + b * 60 + (c || 0); };
const hms = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.round(s % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  for (const sku of [ATRAQUE.sku, 'STU-BER-NG-001', 'STU-BER-CAMO-001']) {
    const o = await p.ordenProduccion.findFirst({ where: { sku } });
    if (!o || o.estado !== 'COSTURA') throw new Error(`${sku}: no está en costura`);
  }
  const updates: { id: string; data: Record<string, unknown> }[] = [];
  const creates: Record<string, unknown>[] = [];

  const a = await p.tiemposProduccion.findUnique({ where: { id: ATRAQUE.id } });
  if (!a || a.sku || Math.abs(a.minutosNetos - ATRAQUE.total) > 0.05) throw new Error('atraque: cambió o ya tiene SKU');
  console.log(`ASIGNAR ${a.fecha} ${a.horaInicio}–${a.horaFin} ${a.maquina} ${a.minutosNetos} → LUNRCH`);
  updates.push({ id: a.id, data: { sku: ATRAQUE.sku, parte: 'Compartido', detalle: (a.detalle ?? '') + NOTA } });

  const unidades = REPARTO.reduce((s, [, n]) => s + n, 0);
  const porSku: Record<string, number> = {};
  for (const b of BERMUDAS) {
    const r = await p.tiemposProduccion.findUnique({ where: { id: b.id } });
    if (!r || r.sku || r.actividad !== 'Muestra Stunned' || Math.abs(r.minutosNetos - b.total) > 0.05) throw new Error(`${b.id}: cambió`);
    console.log(`PARTIR ${r.fecha} ${r.horaInicio}–${r.horaFin} ${r.maquina ?? 'sin máquina'} ${r.minutosNetos} «${r.actividad}»`);
    let ini = seg(r.horaInicio!);
    const dur = seg(r.horaFin!) - ini;
    REPARTO.forEach(([sku, n], i) => {
      const fin = i === REPARTO.length - 1 ? seg(r.horaFin!) : ini + (dur * n) / unidades;
      const min = i === REPARTO.length - 1 ? r2(r.minutosNetos - Object.values(porSkuDe(r.id)).reduce((s, x) => s + x, 0)) : r2((r.minutosNetos * n) / unidades);
      porSkuDe(r.id)[sku ?? 'muestra'] = min;
      porSku[sku ?? 'muestra'] = r2((porSku[sku ?? 'muestra'] ?? 0) + min);
      const data = sku
        ? { horaInicio: hms(ini), horaFin: hms(fin), minutosNetos: min, sku, parte: null, actividad: 'Proceso Completado', marca: 'Stunned', detalle: `bermuda de muestra para fotos, salió de producción (${n} u)${NOTA}` }
        : { horaInicio: hms(ini), horaFin: hms(fin), minutosNetos: min, detalle: `bermudas grises con recortes camuflados XL y S, muestra (${n} u)${NOTA}` };
      console.log(`   ${hms(ini)}–${hms(fin)} ${String(min).padStart(6)}  ${sku ?? 'Muestra Stunned (gasto desarrollo)'}`);
      if (i === 0) updates.push({ id: r.id, data });
      else creates.push({ usuario: r.usuario, actividad: r.actividad, fecha: r.fecha, marca: r.marca, estado: r.estado, maquina: r.maquina, cantidad: 0, defectos: 0, lote: null, ...data });
      ini = fin;
    });
  }
  console.log('   bermudas por SKU:', JSON.stringify(porSku), '· suma', r2(Object.values(porSku).reduce((s, x) => s + x, 0)), 'de', r2(BERMUDAS.reduce((s, b) => s + b.total, 0)));
  if (!aplicar) { console.log(`ENSAYO: nada escrito (${updates.length} a modificar, ${creates.length} a crear). Repetir con --aplicar.`); return; }

  const tocados: string[] = updates.map((u) => u.id);
  await p.$transaction(async (tx) => {
    for (const u of updates) await tx.tiemposProduccion.update({ where: { id: u.id, sku: null }, data: u.data });
    for (const c of creates) tocados.push((await tx.tiemposProduccion.create({ data: c as never })).id);
  }, { timeout: 60000, maxWait: 20000 });
  for (const id of tocados) await sincronizarGastoDelTiempo(id);
  console.log(`APLICADO: ${updates.length} modificados, ${creates.length} creados, gastos sincronizados. Releer.`);
}
const _m: Record<string, Record<string, number>> = {};
function porSkuDe(id: string) { return (_m[id] ??= {}); }
main().finally(() => p.$disconnect());
