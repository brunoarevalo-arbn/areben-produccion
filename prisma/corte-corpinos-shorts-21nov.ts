// Corte de los corpiños MADDIE sueltos y de los shorts 2027 (Bruno 21-nov): $450/u, «suelto o en conjunto».
// Corpiños: SIN cortador ⇒ ⛔ entran a la cuenta de nadie (el cortador lo cobra en la otra OP); sólo costo.
// Shorts: el cortador ya cargó (corteEstado 'cargado') ⇒ se VALIDA acá a $450 —igual que validar-corte— y además
// se suma a costoTotal (validar-corte ⛔ lo suma). costoTotal = costoTela + costoSublimacion + costoCorte.
//   npx tsx --env-file=.env prisma/corte-corpinos-shorts-21nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
const PRECIO = 450;
const SKUS = ['CUAAMT', 'CUARST', 'CUARVT', 'FLOVIT'].map((c) => `ZAT-BIK-${c}-001`)
  .concat(['RAYROS', 'RAYCEL', 'RAYVIO', 'CUADRJ'].map((c) => `ZAT-SHB-${c}-001`));
(async () => {
  const aplicar = process.argv.includes('--aplicar');
  // --solo-corpinos: los shorts esperan a Bruno (Fernando cargó $600/u, Bruno dijo $450)
  const lista = process.argv.includes('--solo-corpinos') ? SKUS.filter((s) => s.startsWith('ZAT-BIK-')) : SKUS;
  const ops = await prisma.ordenProduccion.findMany({ where: { sku: { in: lista } }, include: { cortadorRef: true } });
  if (ops.length !== lista.length) throw new Error('faltan OP');
  await prisma.$transaction(async (tx) => {
    for (const o of ops) {
      const n = o.cantidadCortada ?? o.cantidad, corte = n * PRECIO;
      const fd = (o.fichaCorteData ?? {}) as Record<string, unknown>;
      const short = o.sku!.startsWith('ZAT-SHB-');
      if (Number(o.costoCorte) !== 0) throw new Error(`${o.sku} ya tiene corte ${o.costoCorte}`);
      if (short && o.corteEstado !== 'cargado') throw new Error(`${o.sku} corteEstado ${o.corteEstado}`);
      if (!short && o.cortadorId) throw new Error(`${o.sku} tiene cortador: entraría a su cuenta`);
      const total = Number(o.costoTela) + Number(o.costoSublimacion) + corte;
      console.log(`${o.sku!.padEnd(20)} ${n} u · el cortador cargó $${fd.costoCorte ?? '—'}/u · corte $${corte} · total $${Number(o.costoTotal).toFixed(0)} → $${total.toFixed(0)} (${(total / n).toFixed(0)}/u)${short ? ` · VALIDA (${o.cortadorRef?.nombre})` : ' · sin cortador'}`);
      await tx.ordenProduccion.update({ where: { id: o.id }, data: {
        costoCorte: new Prisma.Decimal(corte), costoTotal: new Prisma.Decimal(total.toFixed(2)),
        ...(short ? { corteEstado: 'validado', cortador: o.cortadorRef?.nombre ?? null } : {}),
      } });
    }
    if (!aplicar) throw new Error('ROLLBACK');
  }).then(() => console.log('✅ APLICADO'), (e) => { if (e.message === 'ROLLBACK') console.log('(ensayo: deshecho)'); else throw e; });
  await prisma.$disconnect();
})();
