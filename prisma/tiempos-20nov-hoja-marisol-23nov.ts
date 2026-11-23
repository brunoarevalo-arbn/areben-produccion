// Viernes 20-nov: la tablet ⛔ tiene registros. Marisol lo anotó a mano (foto por WhatsApp 20-nov 14:39, Bruno
// 23-nov). Las bombachas de CUARVT (40) y FLOVIT (20) se cortaron el 17-nov (Fernando, ficha «solo bombachas»)
// y YA están dentro de esas OP (bikini entera; la ficha estándar del 21-nov cubre corpiño + bombacha).
// Partes: remallado y collareta = Bombacha (las bombachas recién llegadas; la collareta de los corpiños CUARVT se
// hizo el 17-nov); cortacollareta y recta = Compartido. Se crea con la misma función de gasto de la app.
//   npx tsx --env-file=.env prisma/tiempos-20nov-hoja-marisol-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';

const aplicar = process.argv.includes('--aplicar');
const FECHA = '2026-11-20';
const NOTA = 'cargado 23-nov desde la hoja a mano de Marisol (tablet sin registros ese día)';
const V = 'ZAT-BIK-CUARVT-001';
const F = 'ZAT-BIK-FLOVIT-001';
// [desde, hasta, máquina | null, sku | null, parte | null, actividad]
const HOJA: [string, string, string | null, string | null, string | null, string][] = [
  ['07:00', '08:00', 'Remalladora', V, 'Bombacha', 'Proceso Completado'],
  ['08:00', '09:00', 'Remalladora', F, 'Bombacha', 'Proceso Completado'],
  ['09:00', '09:20', 'Cortacollareta', V, 'Compartido', 'Proceso Completado'],
  ['09:20', '10:00', 'Collareta', V, 'Bombacha', 'Proceso Completado'],
  ['10:00', '10:15', null, null, null, 'Descanso'],
  ['10:15', '11:50', 'Collareta', V, 'Bombacha', 'Proceso Completado'],
  ['11:50', '12:25', 'Recta', V, 'Compartido', 'Proceso Completado'],
  ['12:26', '13:00', 'Collareta', F, 'Bombacha', 'Proceso Completado'],
  ['13:00', '13:30', null, null, null, 'Almuerzo'],
  ['13:30', '14:37', 'Collareta', F, 'Bombacha', 'Proceso Completado'],
];
const seg = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 3600 + b * 60; };

async function main() {
  if (await p.tiemposProduccion.count({ where: { fecha: FECHA } })) throw new Error(`${FECHA} ya tiene registros`);
  const molde = await p.tiemposProduccion.findFirst({ where: { fecha: '2026-11-19', sku: V } });
  if (!molde) throw new Error('sin registro molde');
  const filas = HOJA.map(([d, h, maquina, sku, parte, actividad]) => ({
    usuario: molde.usuario, fecha: FECHA, estado: molde.estado, cantidad: 0, defectos: 0, lote: null,
    horaInicio: d + ':00', horaFin: h + ':00', minutosNetos: (seg(h) - seg(d)) / 60,
    maquina, sku, parte, actividad, marca: sku ? molde.marca : null, detalle: NOTA,
  }));
  const por: Record<string, number> = {};
  for (const f of filas) { console.log(f.horaInicio, f.horaFin, String(f.minutosNetos).padStart(4), (f.maquina ?? '-').padEnd(14), f.sku ?? f.actividad, f.parte ?? ''); const k = f.sku ? `${f.sku.slice(8, -4)} ${f.parte}` : f.actividad; por[k] = (por[k] ?? 0) + f.minutosNetos; }
  console.log(JSON.stringify(por), '· usuario', molde.usuario, '· marca', molde.marca);
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }
  const ids: string[] = [];
  await p.$transaction(async (tx) => { for (const f of filas) ids.push((await tx.tiemposProduccion.create({ data: f as never })).id); }, { timeout: 60000, maxWait: 20000 });
  for (const id of ids) await sincronizarGastoDelTiempo(id);
  console.log(`APLICADO: ${ids.length} registros; gastos automáticos: ${await p.gasto.count({ where: { tiempoId: { in: ids } } })}`);
}
main().finally(() => p.$disconnect());
