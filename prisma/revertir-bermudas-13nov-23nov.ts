// Bruno 23-nov: el 13-nov fue un día de MUESTRAS de bermuda (la producción se cortó el 14-nov) ⇒ deshace la parte
// de bermudas de `libres-camaras-23nov.ts`: los 2 registros «Muestra Stunned» vuelven a ser enteros, sin SKU,
// y se borran los 4 tramos creados. El atraque LUNRCH ⛔ se toca. Gastos re-sincronizados con la función de la app.
//   npx tsx --env-file=.env prisma/revertir-bermudas-13nov-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';
const aplicar = process.argv.includes('--aplicar');
const ORIG = [
  { id: 'cmwf60ua2000008jjchpe7y0g', desde: '12:13:21', hasta: '13:02:33', min: 49.2 },
  { id: 'cmwf8kks4000308jjnfakg6az', desde: '13:33:43', hasta: '14:13:53', min: 40.17 },
];
async function main() {
  const creados = await p.tiemposProduccion.findMany({ where: { fecha: '2026-11-13', detalle: { contains: 'asignado 23-nov' }, id: { notIn: ORIG.map((o) => o.id) }, OR: [{ sku: { startsWith: 'STU-BER' } }, { actividad: 'Muestra Stunned' }] } });
  const suma = creados.reduce((s, t) => s + t.minutosNetos, 0) + (await p.tiemposProduccion.findMany({ where: { id: { in: ORIG.map((o) => o.id) } } })).reduce((s, t) => s + t.minutosNetos, 0);
  console.log(`a borrar ${creados.length} tramos; minutos bermudas hoy ${suma.toFixed(2)} (debe ser 89.37)`);
  if (creados.length !== 4 || Math.abs(suma - 89.37) > 0.05) throw new Error('el estado no es el esperado');
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }
  await p.$transaction(async (tx) => {
    await tx.gasto.deleteMany({ where: { tiempoId: { in: creados.map((c) => c.id) }, proveedorId: null, estadoPago: null } });
    await tx.tiemposProduccion.deleteMany({ where: { id: { in: creados.map((c) => c.id) } } });
    for (const o of ORIG) await tx.tiemposProduccion.update({ where: { id: o.id }, data: { horaInicio: o.desde, horaFin: o.hasta, minutosNetos: o.min, sku: null, parte: null, actividad: 'Muestra Stunned', marca: null, detalle: 'bermudas de MUESTRA (Bruno 23-nov: ese día no había producción cortada)' } });
  }, { timeout: 60000, maxWait: 20000 });
  for (const o of ORIG) await sincronizarGastoDelTiempo(o.id);
  for (const o of ORIG) { const t = await p.tiemposProduccion.findUnique({ where: { id: o.id } }); const g = await p.gasto.findFirst({ where: { tiempoId: o.id } }); console.log(t!.horaInicio, t!.horaFin, t!.minutosNetos, t!.sku ?? '(libre)', t!.actividad, '→', g ? `${g.categoria} ${g.marca} $${g.monto}` : 'sin gasto'); }
  const huerfanos = await p.gasto.count({ where: { tiempoId: { in: creados.map((c) => c.id) } } });
  console.log('gastos huérfanos:', huerfanos);
}
main().finally(() => p.$disconnect());
