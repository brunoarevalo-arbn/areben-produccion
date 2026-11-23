// DUA (Bruno, 4-nov: «ya terminaron el remallado»): las DOBLE 1 y 3 se remallaron JUNTAS y la tablet
// cargó cada tramo a una sola estampa y a Lote 1 (10 registros: 2 en LUNRCH, 8 en CUADRD).
// Se reparte como la NYA del 30-oct: cada registro se parte en dos tramos seguidos (no se pisan
// horarios, Σ minutos queda igual). Las dos estampas van 40/40, 16·16·8 y sin fallas ⇒ mitad y mitad.
// Quedan SIN lote: el remallado fue de los dos lotes y `loteCorte.ts` reparte lo nulo por unidades.
// ⛔ Collareta y cortacollareta no se tocan: esas sí son del Lote 1. ⛔ PRINT-001 tampoco.
//
//   npx tsx --env-file=.env prisma/dua-remallado-4nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/dua-remallado-4nov.ts --aplicar
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const SKUS = ['ZAT-BIK-LUNRCH-001', 'ZAT-BIK-CUADRD-001'];
const REGISTROS_ESPERADOS = 10;
const TOTAL_ESPERADO = 1049.29;
const NOTA = 'Repartido el 4-nov (Bruno): remallado DUA cosido junto, mitad y mitad entre DOBLE 1 y 3 (40 c/u, sin fallas), sin lote';

const seg = (h: string) => h.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
const hora = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const rem = await p.tiemposProduccion.findMany({
    where: { sku: { in: SKUS }, maquina: 'Remalladora', estado: 'guardado' },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
  });
  if (rem.length !== REGISTROS_ESPERADOS) throw new Error(`esperaba ${REGISTROS_ESPERADOS} registros, hay ${rem.length} (¿ya se repartió, o se remalló más?)`);
  const total = r2(rem.reduce((s, r) => s + r.minutosNetos, 0));
  if (Math.abs(total - TOTAL_ESPERADO) > 0.05) throw new Error(`el total cambió: ${total}`);
  if (rem.some((r) => r.parte !== 'Compartido' || r.lote !== 1 || r.detalle)) throw new Error('hay remallado con otra pieza, otro lote o ya con nota');

  const ordenes = await p.ordenProduccion.findMany({ where: { sku: { in: SKUS } }, include: { lotesPlanificados: { include: { fallas: true } } } });
  for (const o of ordenes) {
    if (o.cantidadCortada !== 40) throw new Error(`${o.sku}: cortadas ${o.cantidadCortada}`);
    if (o.lotesPlanificados.some((l) => l.fallas.length)) throw new Error(`${o.sku}: tiene fallas, ya no es mitad y mitad`);
  }

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  for (const r of rem) {
    const otro = SKUS.find((s) => s !== r.sku)!;
    const ini = seg(r.horaInicio!), fin = seg(r.horaFin!);
    const medio = hora(Math.round((ini + fin) / 2));
    const m1 = r2(r.minutosNetos / 2);
    const m2 = r2(r.minutosNetos - m1);
    console.log(`${r.fecha} ${r.horaInicio}-${r.horaFin} ${r.minutosNetos} ⇒ ${r.sku} ${r.horaInicio}-${medio} ${m1} · ${otro} ${medio}-${r.horaFin} ${m2}`);
    ops.push(p.tiemposProduccion.update({ where: { id: r.id, sku: r.sku }, data: { horaFin: medio, minutosNetos: m1, lote: null, detalle: NOTA } }));
    ops.push(p.tiemposProduccion.create({ data: {
      usuario: r.usuario, actividad: r.actividad, fecha: r.fecha, marca: r.marca, maquina: r.maquina, sku: otro, lote: null,
      parte: r.parte, cantidad: 0, defectos: 0, horaInicio: medio, horaFin: r.horaFin, minutosNetos: m2, estado: 'guardado', detalle: NOTA,
    } }));
  }
  console.log(`\ntotal ${total} min / 80 bikinis = ${r2(total / 80)} min/u`);
  if (!aplicar) { console.log('ENSAYO: nada escrito. Repetir con --aplicar.'); return; }

  await p.$transaction(ops);
  const t = await p.tiemposProduccion.groupBy({ by: ['sku', 'lote'], where: { sku: { in: SKUS }, maquina: 'Remalladora', estado: 'guardado' }, _sum: { minutosNetos: true }, _count: true });
  console.log('\nAPLICADO. Releído:');
  for (const x of t) console.log(`  ${x.sku} lote ${x.lote} · ${x._count} registros · ${r2(x._sum.minutosNetos ?? 0)} min`);
  console.log('  total', r2(t.reduce((s, x) => s + (x._sum.minutosNetos ?? 0), 0)));
}
main().finally(() => p.$disconnect());
