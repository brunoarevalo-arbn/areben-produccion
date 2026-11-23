// DUA (Bruno, 3-nov): la DOBLE-1 y 3 tenían Lote 1 = 2·2·2 porque faltaba forro. Ya se remalla todo ⇒
// para collareta el Lote 1 pasa a la curva de siempre, 6·6·3, y el Lote 2 a 10·10·5. El total sigue en 16·16·8.
//
//   npx tsx --env-file=.env prisma/dua-lote1-663-3nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/dua-lote1-663-3nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const SKUS = ['ZAT-BIK-LUNRCH-001', 'ZAT-BIK-CUADRD-001'];
const ANTES = { 1: { S: 2, M: 2, L: 2 }, 2: { S: 14, M: 14, L: 6 } } as const;
const AHORA = { 1: { S: 6, M: 6, L: 3 }, 2: { S: 10, M: 10, L: 5 } } as const;
const TALLES = ['S', 'M', 'L'] as const;

async function main() {
  const ops: any[] = [];
  for (const sku of SKUS) {
    const o = await p.ordenProduccion.findFirstOrThrow({
      where: { sku },
      include: { lotesPlanificados: { include: { talles: true, ingresos: true, fallas: true }, orderBy: { numero: 'asc' } } },
    });
    if (o.estado !== 'COSTURA') throw new Error(`${sku}: estado ${o.estado}`);
    if (o.lotesPlanificados.length !== 2) throw new Error(`${sku}: esperaba 2 lotes`);
    for (const l of o.lotesPlanificados) {
      const n = l.numero as 1 | 2;
      if (l.ingresos.length || l.fallas.length) throw new Error(`${sku} Lote ${n}: tiene ingresos o fallas`);
      for (const t of TALLES) {
        const fila = l.talles.find((x) => x.talle === t);
        if (fila?.cantidad !== ANTES[n][t]) throw new Error(`${sku} Lote ${n} ${t}: esperaba ${ANTES[n][t]}, hay ${fila?.cantidad}`);
        ops.push(p.lotePlanificadoTalle.update({ where: { id: fila.id }, data: { cantidad: AHORA[n][t] } }));
      }
      console.log(`${sku} Lote ${n}: ${TALLES.map((t) => ANTES[n][t]).join('·')} → ${TALLES.map((t) => AHORA[n][t]).join('·')}`);
    }
  }
  if (!aplicar) { console.log('ENSAYO: no se escribió nada'); return; }
  await p.$transaction(ops);
  for (const sku of SKUS) {
    const o = await p.ordenProduccion.findFirstOrThrow({ where: { sku }, include: { lotesPlanificados: { include: { talles: true }, orderBy: { numero: 'asc' } } } });
    console.log('RELEÍDO', sku, o.lotesPlanificados.map((l) => `L${l.numero} ${TALLES.map((t) => l.talles.find((x) => x.talle === t)?.cantidad).join('·')}`).join(' | '));
  }
}
main().finally(() => p.$disconnect());
