// Bruno 23-nov: «lote 2 lo dejamos para el final, primero que entre el lote 1 de todos los artículos… lo mismo que
// las bikinis» ⇒ el Lote 2 de las lisas (STU-BER-NG-001 / STU-BER-CAMO-001) pasa a OCULTO (🙈), como el de recortes.
//   npx tsx --env-file=.env prisma/bermudas-lisas-lote2-oculto-23nov.ts [--aplicar]
import { prisma } from '../lib/prisma';
const APLICAR = process.argv.includes('--aplicar');
(async () => {
  const lotes = await prisma.lotePlanificado.findMany({ where: { numero: 2, orden: { sku: { in: ['STU-BER-NG-001', 'STU-BER-CAMO-001'] } } }, include: { orden: { select: { sku: true } } } });
  if (lotes.length !== 2 || lotes.some((l) => !l.enTaller)) throw new Error(`estado inesperado: ${lotes.map((l) => `${l.orden.sku} enTaller=${l.enTaller}`).join(', ')}`);
  if (APLICAR) await prisma.lotePlanificado.updateMany({ where: { id: { in: lotes.map((l) => l.id) } }, data: { enTaller: false } });
  const re = await prisma.lotePlanificado.findMany({ where: { orden: { sku: { startsWith: 'STU-BER' } } }, include: { orden: { select: { sku: true } } }, orderBy: [{ ordenId: 'asc' }, { numero: 'asc' }] });
  for (const l of re) console.log(APLICAR ? '✅' : '◻', l.orden.sku, `Lote ${l.numero}`, l.enTaller ? 'en el taller' : '🙈 oculto');
  await prisma.$disconnect();
})();
