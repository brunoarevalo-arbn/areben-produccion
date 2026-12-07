// 7-dic: al sacarles el aviso «terminó» (era del Lote 1), las bermudas negra y camo lisas volvieron a mostrar el Lote 1 en la tablet.
// El Lote 1 ya está cosido ⇒ 🙈, para que Marisol no le cargue minutos. Queda sólo el Lote 2.
//   npx tsx --env-file=.env prisma/bermudas-lote1-ocultar-7dic.ts
import { prisma } from '../lib/prisma';
(async () => {
  for (const sku of ['STU-BER-NG-001', 'STU-BER-CAMO-001']) {
    const r = await prisma.lotePlanificado.updateMany({ where: { numero: 1, orden: { sku } }, data: { enTaller: false } });
    console.log(sku, 'Lote 1 ocultado:', r.count);
  }
  await prisma.$disconnect();
})();
