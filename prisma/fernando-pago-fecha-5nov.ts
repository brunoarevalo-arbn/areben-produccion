// 5-nov-2026, Bruno: el pago de $100.000 a Fernando fue el 31-oct por transferencia.
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { cuentaDe } from '../lib/produccion/cuenta-cortador';
async function main() {
  const f = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true }, select: { id: true } });
  if (!f) throw new Error('No está Fernando');
  const ps = await prisma.pagoCorte.findMany({ where: { cortadorId: f.id, fecha: new Date('2026-11-05T00:00:00.000Z'), montoTotal: new Prisma.Decimal(100000) }, select: { id: true } });
  if (ps.length !== 1) throw new Error(`Esperaba 1 pago, hay ${ps.length}`);
  await prisma.pagoCorte.update({ where: { id: ps[0].id }, data: { fecha: new Date('2026-10-31T00:00:00.000Z'), notas: 'transferencia' } });
  console.log('RELEÍDO', JSON.stringify(await prisma.pagoCorte.findUnique({ where: { id: ps[0].id }, select: { fecha: true, montoTotal: true, notas: true, beneficiario: true } })));
  console.log('CUENTA', JSON.stringify(await cuentaDe(f.id)));
}
main().finally(() => prisma.$disconnect());
