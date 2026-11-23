// 5-nov-2026, pedido de Bruno: validar los cortes DUA (LUNRCH y CUADRD) y sumar un pago de $100.000 a Fernando.
// Sin --aplicar sólo muestra. Misma regla que POST validar-corte y POST pagos-cortes.
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { cantidadCortada } from '../lib/produccion/cantidades';
import { cuentaDe } from '../lib/produccion/cuenta-cortador';

const APLICAR = process.argv.includes('--aplicar');
const SKUS = ['ZAT-BIK-LUNRCH-001', 'ZAT-BIK-CUADRD-001'];
const FECHA = new Date('2026-11-05T00:00:00.000Z');
const MONTO = 100000;

async function main() {
  const f = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true }, select: { id: true, nombre: true } });
  if (!f) throw new Error('No está Fernando');
  console.log('ANTES', JSON.stringify(await cuentaDe(f.id)));

  const ops = await prisma.ordenProduccion.findMany({ where: { sku: { in: SKUS } }, select: { id: true, sku: true, cantidad: true, cantidadCortada: true, corteEstado: true, fichaCorteCargada: true, cortadorId: true, fechaCorte: true, fichaCorteData: true } });
  if (ops.length !== SKUS.length) throw new Error(`Esperaba ${SKUS.length} OP, hay ${ops.length}`);

  const cambios = ops.map((o) => {
    const fd = o.fichaCorteData as Record<string, unknown> | null;
    if (o.cortadorId !== f.id) throw new Error(`${o.sku} no es de Fernando`);
    if (o.corteEstado !== 'cargado' || o.fichaCorteCargada) throw new Error(`${o.sku} no está para validar: ${o.corteEstado}`);
    if (fd?.modoCosto !== 'unidad') throw new Error(`${o.sku}: modoCosto ${fd?.modoCosto}`);
    const total = Number(fd?.costoCorte) * cantidadCortada(o);
    if (!(total > 0)) throw new Error(`${o.sku}: total ${total}`);
    const fechaCorte = typeof fd?.fechaCorte === 'string' ? new Date(`${fd.fechaCorte}T12:00:00Z`) : (o.fechaCorte ?? new Date());
    console.log(`VALIDAR ${o.sku}: ${cantidadCortada(o)} u × $${fd?.costoCorte} = $${total}`);
    return { id: o.id, total, fechaCorte };
  });

  const repetido = await prisma.pagoCorte.findFirst({ where: { cortadorId: f.id, fecha: FECHA, montoTotal: new Prisma.Decimal(MONTO) } });
  if (repetido) throw new Error('Ya hay un pago de ese monto en esa fecha');
  console.log(`PAGO ${f.nombre}: $${MONTO}, ${FECHA.toISOString().slice(0, 10)}, a cuenta`);

  if (!APLICAR) { console.log('Sin --aplicar: no se escribió nada.'); return; }

  await prisma.$transaction(async (tx) => {
    for (const c of cambios) {
      await tx.ordenProduccion.update({ where: { id: c.id }, data: { costoCorte: new Prisma.Decimal(c.total), corteEstado: 'validado', cortador: f.nombre, fechaCorte: c.fechaCorte } });
    }
    await tx.pagoCorte.create({ data: { fecha: FECHA, beneficiario: f.nombre, montoTotal: new Prisma.Decimal(MONTO), cortadorId: f.id, notas: null, comprobanteUrl: null, creadoPor: 'Bruno Arevalo' } });
  });

  // Relectura desde la base.
  const rel = await prisma.ordenProduccion.findMany({ where: { sku: { in: SKUS } }, select: { sku: true, corteEstado: true, costoCorte: true, fechaCorte: true, cortador: true } });
  console.log('RELEÍDO', JSON.stringify(rel));
  const p = await prisma.pagoCorte.findMany({ where: { cortadorId: f.id, fecha: FECHA }, select: { montoTotal: true, fecha: true, beneficiario: true, creadoPor: true } });
  console.log('PAGO RELEÍDO', JSON.stringify(p));
  console.log('DESPUÉS', JSON.stringify(await cuentaDe(f.id)));
}
main().finally(() => prisma.$disconnect());
