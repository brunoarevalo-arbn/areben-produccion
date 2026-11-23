// Shorts: corrige el reparto del remallado del mismo día (`shorts-remallado-partes-iguales-21nov.ts`).
// Bruno 21-nov: «por unidad tiene que ser SIEMPRE, imaginate si alguno se cortó más que otros». Las unidades son las
// que PASARON por el remallado: las buenas + los 3 fallados de RAYROS S (se remallaron y fallaron) = 31. Los 5 que
// faltan (no se confeccionaron) ⛔ cuentan.
// Se vuelve cada registro original a su tramo entero, se borran los 9 tramos creados y se parte de nuevo, proporcional.
//
//   npx tsx --env-file=.env prisma/shorts-remallado-por-unidad-21nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/shorts-remallado-por-unidad-21nov.ts --aplicar
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const NOTA_VIEJA = 'Repartido el 21-nov (Bruno): remallado de los 4 shorts cosido junto, partes iguales';
const NOTA = 'Repartido el 21-nov (Bruno): remallado de los 4 shorts cosido junto, POR UNIDAD remallada (28 buenas + 3 falladas RAYROS S = 31)';
const UNIDADES: [string, number][] = [['ZAT-SHB-RAYVIO-001', 8], ['ZAT-SHB-RAYCEL-001', 5], ['ZAT-SHB-RAYROS-001', 9], ['ZAT-SHB-CUADRJ-001', 9]];
const TOTAL_U = UNIDADES.reduce((s, [, u]) => s + u, 0);
const ORIG = [
  { id: 'cmw55vmvg000008jnoy72cw0y', fecha: '2026-11-06', hi: '11:25:23', hf: '13:00:49', min: 95.43 },
  { id: 'cmw5c98gb000007l5cisfki2o', fecha: '2026-11-06', hi: '13:31:29', hf: '15:59:20', min: 147.82 },
  { id: 'cmw981rz3000008l997dgxke8', fecha: '2026-11-09', hi: '06:59:16', hf: '09:12:39', min: 133.39 },
];
const seg = (h: string) => h.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
const hora = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;
const SKUS = UNIDADES.map(([s]) => s);

async function main() {
  const tramos = await p.tiemposProduccion.findMany({ where: { sku: { in: SKUS }, maquina: 'Remalladora' } });
  if (tramos.length !== 12 || tramos.some((t) => t.detalle !== NOTA_VIEJA)) throw new Error(`esperaba los 12 tramos de partes iguales, hay ${tramos.length}`);
  if (Math.abs(r2(tramos.reduce((s, t) => s + t.minutosNetos, 0)) - 376.64) > 0.05) throw new Error('el total cambió');
  const creados = tramos.filter((t) => !ORIG.some((o) => o.id === t.id));
  if (creados.length !== 9) throw new Error('no encuentro los 9 tramos creados');
  const base = tramos.find((t) => t.id === ORIG[0].id)!;

  const ops: Prisma.PrismaPromise<unknown>[] = [p.tiemposProduccion.deleteMany({ where: { id: { in: creados.map((c) => c.id) } } })];
  for (const o of ORIG) {
    const ini = seg(o.hi), fin = seg(o.hf);
    let acu = 0, acuMin = 0;
    console.log(`${o.fecha} ${o.hi}-${o.hf} ${o.min} min`);
    UNIDADES.forEach(([sku, u], i) => {
      const ult = i === UNIDADES.length - 1;
      const hi = hora(Math.round(ini + (fin - ini) * acu / TOTAL_U));
      acu += u;
      const hf = ult ? o.hf : hora(Math.round(ini + (fin - ini) * acu / TOTAL_U));
      const m = ult ? r2(o.min - acuMin) : r2(o.min * u / TOTAL_U);
      acuMin = r2(acuMin + m);
      console.log(`   ${sku} ${u} u  ${hi}-${hf} ${m}`);
      if (i === 0) ops.push(p.tiemposProduccion.update({ where: { id: o.id, sku }, data: { horaInicio: hi, horaFin: hf, minutosNetos: m, detalle: NOTA } }));
      else ops.push(p.tiemposProduccion.create({ data: {
        usuario: base.usuario, actividad: base.actividad, fecha: o.fecha, marca: base.marca, maquina: 'Remalladora', sku, lote: base.lote,
        parte: null, cantidad: 0, defectos: 0, horaInicio: hi, horaFin: hf, minutosNetos: m, estado: 'guardado', detalle: NOTA,
      } }));
    });
  }
  if (!aplicar) { console.log('\nENSAYO: nada escrito. Repetir con --aplicar.'); return; }
  await p.$transaction(ops);
  const t = await p.tiemposProduccion.groupBy({ by: ['sku'], where: { sku: { in: SKUS }, maquina: 'Remalladora', estado: 'guardado' }, _sum: { minutosNetos: true }, _count: true });
  console.log('\nAPLICADO. Releído:');
  for (const x of t) console.log(`  ${x.sku} ${x._count} tramos ${r2(x._sum.minutosNetos ?? 0)}`);
  console.log('  total', r2(t.reduce((s, x) => s + (x._sum.minutosNetos ?? 0), 0)));
}
main().finally(() => p.$disconnect());
