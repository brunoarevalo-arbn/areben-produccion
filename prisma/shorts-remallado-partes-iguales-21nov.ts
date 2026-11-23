// Shorts de baño: el remallado (6 y 9-nov, 3 registros, 376,64 min) se cargó todo a SHB-RAYVIO y los otros
// 3 shorts quedaron en 0. Bruno 21-nov: «en partes iguales» entre los 4. Cada registro se parte en 4 tramos
// seguidos de igual duración (uno por short), así no se pisan horarios y Σ minutos queda igual. Se mantiene
// el lote del registro original (1).
//
//   npx tsx --env-file=.env prisma/shorts-remallado-partes-iguales-21nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/shorts-remallado-partes-iguales-21nov.ts --aplicar
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const SKUS = ['ZAT-SHB-RAYVIO-001', 'ZAT-SHB-RAYCEL-001', 'ZAT-SHB-RAYROS-001', 'ZAT-SHB-CUADRJ-001'];
const NOTA = 'Repartido el 21-nov (Bruno): remallado de los 4 shorts cosido junto, partes iguales';
const IDS = ['cmw55vmvg000008jnoy72cw0y', 'cmw5c98gb000007l5cisfki2o', 'cmw981rz3000008l997dgxke8'];
const TOTAL_ESPERADO = 376.64;

const seg = (h: string) => h.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
const hora = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const otros = await p.tiemposProduccion.count({ where: { sku: { in: SKUS.slice(1) }, maquina: 'Remalladora' } });
  if (otros) throw new Error(`ya hay ${otros} registros de Remalladora en los otros shorts: ¿ya se repartió?`);
  const rem = await p.tiemposProduccion.findMany({
    where: { sku: SKUS[0], maquina: 'Remalladora', estado: 'guardado' },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
  });
  if (rem.map((r) => r.id).join() !== IDS.join()) throw new Error(`los registros cambiaron: ${rem.map((r) => r.id)}`);
  const total = r2(rem.reduce((s, r) => s + r.minutosNetos, 0));
  if (Math.abs(total - TOTAL_ESPERADO) > 0.05) throw new Error(`el total cambió: ${total}`);

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  for (const r of rem) {
    const ini = seg(r.horaInicio!), fin = seg(r.horaFin!);
    const paso = (fin - ini) / SKUS.length;
    const min = r2(r.minutosNetos / SKUS.length);
    console.log(`${r.fecha} ${r.horaInicio}-${r.horaFin} ${r.minutosNetos} min (lote ${r.lote ?? '—'}) ⇒ 4 × ${min}`);
    SKUS.forEach((sku, i) => {
      const hi = hora(Math.round(ini + paso * i)), hf = i === SKUS.length - 1 ? r.horaFin! : hora(Math.round(ini + paso * (i + 1)));
      const m = i === SKUS.length - 1 ? r2(r.minutosNetos - min * (SKUS.length - 1)) : min;
      console.log(`   ${sku} ${hi}-${hf} ${m}`);
      if (i === 0) ops.push(p.tiemposProduccion.update({ where: { id: r.id, sku: SKUS[0] }, data: { horaFin: hf, minutosNetos: m, detalle: NOTA } }));
      else ops.push(p.tiemposProduccion.create({ data: {
        usuario: r.usuario, actividad: r.actividad, fecha: r.fecha, marca: r.marca, maquina: r.maquina, sku, lote: r.lote,
        parte: r.parte, cantidad: 0, defectos: 0, horaInicio: hi, horaFin: hf, minutosNetos: m, estado: 'guardado', detalle: NOTA,
      } }));
    });
  }
  if (!aplicar) { console.log('\nENSAYO: nada escrito. Repetir con --aplicar.'); return; }

  await p.$transaction(ops);
  const t = await p.tiemposProduccion.groupBy({ by: ['sku', 'lote'], where: { sku: { in: SKUS }, maquina: 'Remalladora', estado: 'guardado' }, _sum: { minutosNetos: true } });
  console.log('\nAPLICADO. Releído:');
  for (const x of t) console.log(`  ${x.sku} L${x.lote} ${r2(x._sum.minutosNetos ?? 0)}`);
  console.log('  total', r2(t.reduce((s, x) => s + (x._sum.minutosNetos ?? 0), 0)));
}
main().finally(() => p.$disconnect());
