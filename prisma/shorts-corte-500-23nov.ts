// Shorts 2027: Bruno 23-nov «el short dejalo a 500» (Fer cobra $500 la prenda de dos tizadas) ⇒ el precio de corte de la
// ficha pasa de $450 (shorts-corte-450-21nov.ts) a $500/u. Sólo fichaCorteData.costoCorte: ⛔ se valida ni se toca
// costoCorte/corteEstado (validar en Órdenes es lo que mueve la cuenta del cortador).
//   npx tsx --env-file=.env prisma/shorts-corte-500-23nov.ts
import { prisma } from '../lib/prisma';
(async () => {
  const ops = await prisma.ordenProduccion.findMany({ where: { sku: { startsWith: 'ZAT-SHB-' } } });
  if (ops.length !== 4) throw new Error(`esperaba 4 shorts, hay ${ops.length}`);
  await prisma.$transaction(async (tx) => {
    for (const o of ops) {
      const fd = (o.fichaCorteData ?? {}) as Record<string, unknown>;
      if (Number(fd.costoCorte) !== 450 || Number(o.costoCorte) !== 0 || o.corteEstado !== 'cargado') throw new Error(`${o.sku}: estado inesperado`);
      await tx.ordenProduccion.update({ where: { id: o.id }, data: { fichaCorteData: { ...fd, costoCorte: 500 } } });
    }
  });
  const re = await prisma.ordenProduccion.findMany({ where: { sku: { startsWith: 'ZAT-SHB-' } } });
  for (const o of re) console.log(o.sku, o.cantidadCortada, 'u · ficha costoCorte', (o.fichaCorteData as any).costoCorte, '· costoCorte', Number(o.costoCorte), '·', o.corteEstado);
  await prisma.$disconnect();
})();
