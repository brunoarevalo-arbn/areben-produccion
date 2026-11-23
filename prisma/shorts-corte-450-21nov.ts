// Shorts 2027: el precio de corte PROVISORIO de la ficha (600, cargar-shorts-5nov.ts) pasa a $450/u (Bruno 21-nov:
// «no puede salir más caro que eso»). Sólo fichaCorteData.costoCorte: ⛔ se valida ni se toca costoCorte/corteEstado
// (costoCorte > 0 con ficha cargada ya entraría a la cuenta del cortador).
import { prisma } from '../lib/prisma';
(async () => {
  const ops = await prisma.ordenProduccion.findMany({ where: { sku: { startsWith: 'ZAT-SHB-' } } });
  if (ops.length !== 4) throw new Error(`esperaba 4 shorts, hay ${ops.length}`);
  await prisma.$transaction(async (tx) => {
    for (const o of ops) {
      const fd = (o.fichaCorteData ?? {}) as Record<string, unknown>;
      if (Number(fd.costoCorte) !== 600 || Number(o.costoCorte) !== 0 || o.corteEstado !== 'cargado') throw new Error(`${o.sku}: estado inesperado`);
      await tx.ordenProduccion.update({ where: { id: o.id }, data: { fichaCorteData: { ...fd, costoCorte: 450 } } });
    }
  });
  const re = await prisma.ordenProduccion.findMany({ where: { sku: { startsWith: 'ZAT-SHB-' } } });
  for (const o of re) console.log(o.sku, 'ficha costoCorte', (o.fichaCorteData as any).costoCorte, '· costoCorte', Number(o.costoCorte), '·', o.corteEstado);
  await prisma.$disconnect();
})();
