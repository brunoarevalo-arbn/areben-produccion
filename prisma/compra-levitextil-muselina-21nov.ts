// Compra Levi Textil (Rosario): 6 kg de MUSELINA para lo que quedaba por cortar de bikinis 2027.
// Es la MISMA compra que Bruno cargó por WhatsApp en el DASHBOARD (compras id
// 6c2a3a13-c48b-457d-820a-0d007abc7378, 4-nov, $129.000, PAGADO). No hay campo que las vincule ⇒
// va desconectada (Bruno 21-nov: «sino desconectado, no pasa nada»), con el id en la nota.
// $17.768,6/kg sin IVA (Bruno 21-nov) · SIN flete: proveedor de Rosario (Bruno 21-nov) · PAGADA.
// Proveedor nuevo en producción. Replica app/api/compras/route.ts.
//   npx tsx --env-file=.env prisma/compra-levitextil-muselina-21nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { nextCodigoRollo } from '../lib/insumos/codigos';

const INSUMO = 'cmvfpm9gc0002j3ysdpt5jno5';      // Muselina (rinde 5,5)
const USUARIO = 'cmok1mzv1000004jum9o91wzt';     // Bruno Arevalo
const PROVEEDOR = 'Levi Textil';
const DASHBOARD_ID = '6c2a3a13-c48b-457d-820a-0d007abc7378';
const PRECIO = 17768.6;
const KG = 6;
const FECHA = new Date('2026-11-04T12:00:00Z');
const BRUTO = 129000;                            // lo que dice la compra del dashboard

async function main() {
  const aplicar = process.argv.includes('--aplicar');
  const ya = await prisma.compra.findFirst({ where: { notas: { contains: DASHBOARD_ID } } });
  if (ya) { console.log(`Ya está cargada (${ya.id}). No hago nada.`); return; }
  const prov = await prisma.proveedor.findFirst({ where: { nombre: { equals: PROVEEDOR, mode: 'insensitive' } } });
  const neto = PRECIO * KG;
  const codigo = await nextCodigoRollo();

  console.log(`${PROVEEDOR}${prov ? '' : ' (PROVEEDOR NUEVO)'} · 2026-11-04 · Muselina ${KG} kg × $${PRECIO} = neto $${neto.toFixed(2)} · bruto $${BRUTO} · sin flete · PAGADA`);
  console.log(`  ${codigo} · ${KG} kg (≈${(KG * 5.5).toFixed(1)} m a rinde 5,5) · $${PRECIO}/kg (la anterior: $20.000)`);
  if (!aplicar) { console.log('\n(ensayo: no se escribió nada; correr con --aplicar)'); return; }

  const id = await prisma.$transaction(async (tx) => {
    const p = prov ?? await tx.proveedor.create({ data: { nombre: PROVEEDOR, notas: 'Rosario: sin flete (Bruno 21-nov-2026). Muselina de bikinis 2027.' } });
    const c = await tx.compra.create({
      data: {
        proveedorId: p.id, fecha: FECHA, numeroFactura: null, conIva: true,
        totalBruto: new Prisma.Decimal(BRUTO), totalNeto: new Prisma.Decimal(neto),
        costoEnvio: new Prisma.Decimal(0), fleteModo: 'monto', fletePorcentaje: null,
        estadoPago: 'PAGADA', montoPagado: new Prisma.Decimal(BRUTO), fechaPago: FECHA,
        notas: `Muselina 6 kg para lo que quedaba por cortar de bikinis 2027. Misma compra que la del DASHBOARD cargada por WhatsApp (compras ${DASHBOARD_ID}, 4-nov, $129.000, PAGADO): sin vínculo entre sistemas. $17.768,6/kg sin IVA y sin flete por ser de Rosario (Bruno 21-nov). Cargada por Claude a pedido de Bruno, 21-nov-2026.`,
        creadoPor: 'Bruno Arevalo',
      },
    });
    const linea = await tx.compraLinea.create({ data: { compraId: c.id, insumoId: INSUMO, cantidad: new Prisma.Decimal(KG), unidad: 'kg', precioUnitario: new Prisma.Decimal(PRECIO), subtotal: new Prisma.Decimal(neto) } });
    const peso = new Prisma.Decimal(KG);
    const rollo = await tx.rollo.create({ data: { codigo, insumoId: INSUMO, colorProveedor: 'Cruda', compraId: c.id, compraLineaId: linea.id, pesoInicial: peso, pesoActual: peso, costoUnitario: new Prisma.Decimal(PRECIO) } });
    await tx.movimientoInsumo.create({ data: { tipo: 'INGRESO', rolloId: rollo.id, cantidad: peso, motivo: `Compra ${c.id}`, usuarioId: USUARIO } });
    return c.id;
  }, { timeout: 30000 });

  const c = await prisma.compra.findUniqueOrThrow({ where: { id }, include: { proveedor: true, rollos: true } });
  console.log(`\nreleído: compra ${c.id} · ${c.proveedor.nombre} · ${c.estadoPago} · ${c.rollos.map((r) => `${r.codigo} ${r.pesoActual} kg @ $${Number(r.costoUnitario).toFixed(2)}`).join(' · ')}`);
}
main().finally(() => prisma.$disconnect());
