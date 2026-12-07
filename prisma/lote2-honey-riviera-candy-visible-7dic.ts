// 7-dic, Stefania: a Marisol no le aparecen los Lote 2 de SERENA Honey (CUADAM), JULIET Riviera (RAYAZ) y JULIET Candy (RAYROS).
// Causa: las 3 OP tenían el aviso «ya terminé» del Lote 1 (oct/nov) ⇒ la tablet saca la ORDEN ENTERA, aunque el Lote 2 esté en 👁.
// Candy además tenía el Lote 2 en 🙈. Va en el orden de lote2-urgente-6dic (Berry → Honey → Riviera → Candy).
//   npx tsx --env-file=.env prisma/lote2-honey-riviera-candy-visible-7dic.ts [--aplicar]
// 7-dic (2), Bruno «dale»: con --resto, lo mismo para bermudas negra y camo lisas y MADDIE Camo.
import { prisma } from '../lib/prisma';
import { estadoDeLotes, lotesVisibles } from '../lib/produccion/lotesPlanificados';
const APLICAR = process.argv.includes('--aplicar');
const SKUS = process.argv.includes('--resto') ? ['STU-BER-NG-001', 'STU-BER-CAMO-001', 'ZAT-BIK-CAMROS-001'] : ['ZAT-BIK-CUADAM-001', 'ZAT-BIK-RAYAZ-001', 'ZAT-BIK-RAYROS-001'];
(async () => {
  const usuario = await prisma.usuario.findFirst({ where: { nombre: { contains: 'Bruno', mode: 'insensitive' } }, select: { id: true } });
  if (!usuario) throw new Error('sin usuario Bruno');
  for (const sku of SKUS) {
    const o = await prisma.ordenProduccion.findFirstOrThrow({ where: { sku }, select: { id: true, sku: true, estado: true, avisoCosturaAt: true, avisoCosturaPor: true } });
    const l2 = await prisma.lotePlanificado.findFirstOrThrow({ where: { ordenId: o.id, numero: 2 } });
    console.log(sku, o.estado, '| aviso', o.avisoCosturaAt?.toISOString() ?? '-', o.avisoCosturaPor ?? '', '| Lote 2', l2.enTaller ? '👁' : '🙈');
    if (APLICAR && o.estado === 'COSTURA') {
      await prisma.$transaction([
        prisma.ordenProduccion.update({ where: { id: o.id }, data: { avisoCosturaAt: null, avisoCosturaPor: null } }),
        prisma.lotePlanificado.update({ where: { id: l2.id }, data: { enTaller: true } }),
        prisma.estadoTransicion.create({ data: { ordenId: o.id, estadoAnterior: 'COSTURA', estadoNuevo: 'COSTURA', usuarioId: usuario.id,
          notas: `Lote 2 a la tablet (7-dic, pedido de Stefania): se saca el aviso «terminó» del ${o.avisoCosturaAt?.toISOString().slice(0, 10)} (era del Lote 1) y Lote 2 visible.` } }),
      ]);
    }
  }
  console.log(APLICAR ? '--- después:' : '--- (en seco)');
  for (const sku of SKUS) {
    const o = await prisma.ordenProduccion.findFirstOrThrow({ where: { sku }, select: { id: true, sku: true, avisoCosturaAt: true } });
    console.log(sku, '| aviso', o.avisoCosturaAt ? 'SÍ' : 'no', '| visibles en tablet', JSON.stringify(lotesVisibles(await estadoDeLotes(prisma, o))));
  }
  await prisma.$disconnect();
})();
