// Compra AlbiTex PR 119 (presupuesto X, 19-oct-2026): 34 kg de tricot para sublimar blanco =
// la tela de los SUBLIMADOS 4 y 5 de bikinis 2027 (rollo 4 = 18,6 kg · rollo 5 = 15,4 kg,
// pesos dictados por Bruno el 3-nov). Bruno 21-nov: es DISTINTA de la Factura A 133 (17-sep).
// Flete 6% como la compra anterior de AlbiTex. PENDIENTE salvo --pagada (Bruno lo confirma).
// Replica app/api/compras/route.ts (compra + línea + rollos + movimiento INGRESO por rollo).
//   npx tsx --env-file=.env prisma/compra-albitex-pr119-21nov.ts [--aplicar] [--pagada]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { nextCodigoRollo } from '../lib/insumos/codigos';

const PROVEEDOR = 'cmvfmeiqj0000rfwaj4h71s4w';   // AlbiTex
const INSUMO = 'cmvfmeiv30001rfwahq6n53xs';      // Tricot con elastano para sublimar Blanco
const COLOR = 'cmp5mgrjc0009iawavoo2s04q';       // mismo color que los rollos de la Factura 133
const USUARIO = 'cmok1mzv1000004jum9o91wzt';     // Bruno Arevalo
const NUMERO = 'PR 119';
const FECHA = new Date('2026-10-19T12:00:00Z');
const PRECIO = 14591;                            // $/kg neto
const KG = 34;
const FLETE_PCT = 6;
const PAGADA = process.argv.includes('--pagada'); // regla del repo: PENDIENTE salvo que Bruno diga que está pagada
const ROLLOS = [
  { peso: 18.6, color: 'Blanco · sublimado 4' },
  { peso: 15.4, color: 'Blanco · sublimado 5' },
];

async function main() {
  const aplicar = process.argv.includes('--aplicar');
  const ya = await prisma.compra.findFirst({ where: { proveedorId: PROVEEDOR, numeroFactura: NUMERO } });
  if (ya) { console.log(`Ya está cargada (${ya.id}). No hago nada.`); return; }
  if (Math.abs(ROLLOS.reduce((s, r) => s + r.peso, 0) - KG) > 1e-9) throw new Error('Los rollos no suman 34 kg');

  const neto = PRECIO * KG;                        // 496.094
  const bruto = 600273.74;                         // lo que dice el presupuesto (neto + IVA 21%)
  const flete = neto * FLETE_PCT / 100;            // 29.765,64
  const costoKg = PRECIO + flete / KG;             // 15.466,46
  const r1 = await nextCodigoRollo();
  const n = parseInt(r1.replace('R-', ''), 10);
  const codigos = ROLLOS.map((_, i) => `R-${String(n + i).padStart(4, '0')}`);

  console.log(`AlbiTex ${NUMERO} · ${FECHA.toISOString().slice(0, 10)} · ${KG} kg × $${PRECIO} = neto $${neto.toFixed(2)} · bruto $${bruto} · flete ${FLETE_PCT}% = $${flete.toFixed(2)} · ${PAGADA ? 'PAGADA contado' : 'PENDIENTE de pago'}`);
  console.log(`costo/kg del rollo = $${costoKg.toFixed(2)} (la Factura 133 quedó en $15.162,24)`);
  ROLLOS.forEach((r, i) => console.log(`  ${codigos[i]} · ${r.peso} kg · ${r.color}`));
  if (!aplicar) { console.log('\n(ensayo: no se escribió nada; correr con --aplicar)'); return; }

  const id = await prisma.$transaction(async (tx) => {
    const c = await tx.compra.create({
      data: {
        proveedorId: PROVEEDOR, fecha: FECHA, numeroFactura: NUMERO, conIva: true,
        totalBruto: new Prisma.Decimal(bruto), totalNeto: new Prisma.Decimal(neto),
        costoEnvio: new Prisma.Decimal(flete), fleteModo: 'porcentaje', fletePorcentaje: new Prisma.Decimal(FLETE_PCT),
        formaPago: 'Contado', estadoPago: PAGADA ? 'PAGADA' : 'PENDIENTE', montoPagado: new Prisma.Decimal(PAGADA ? bruto : 0), fechaPago: PAGADA ? FECHA : null,
        notas: `Presupuesto X ${NUMERO} AlbiTex (19-oct-2026). 34 kg de tricot blanco = tela de los SUBLIMADOS 4 y 5 de bikinis 2027 (rollo 4 18,6 kg · rollo 5 15,4 kg, Bruno 3-nov). Distinta de la Factura A 133 (Bruno 21-nov). Flete 6% como la compra anterior de AlbiTex. ${PAGADA ? 'Pagada (Bruno). ' : 'Condición contado, pago SIN confirmar ⇒ PENDIENTE. '}Cargada por Claude a pedido de Bruno, 21-nov-2026.`,
        creadoPor: 'Bruno Arevalo',
      },
    });
    const linea = await tx.compraLinea.create({
      data: { compraId: c.id, insumoId: INSUMO, cantidad: new Prisma.Decimal(KG), unidad: 'kg', precioUnitario: new Prisma.Decimal(PRECIO), subtotal: new Prisma.Decimal(neto) },
    });
    for (const [i, r] of ROLLOS.entries()) {
      const peso = new Prisma.Decimal(r.peso);
      const rollo = await tx.rollo.create({
        data: { codigo: codigos[i], insumoId: INSUMO, colorId: COLOR, colorProveedor: r.color, compraId: c.id, compraLineaId: linea.id, pesoInicial: peso, pesoActual: peso, costoUnitario: new Prisma.Decimal(costoKg) },
      });
      await tx.movimientoInsumo.create({ data: { tipo: 'INGRESO', rolloId: rollo.id, cantidad: peso, motivo: `Compra ${c.id}`, usuarioId: USUARIO } });
    }
    return c.id;
  }, { timeout: 30000 });

  const c = await prisma.compra.findUniqueOrThrow({ where: { id }, include: { rollos: true, lineas: true } });
  console.log(`\nreleído: compra ${c.id} · ${c.lineas.length} línea · rollos ${c.rollos.map((r) => `${r.codigo} ${r.pesoActual} kg @ $${Number(r.costoUnitario).toFixed(2)}`).join(' · ')}`);
}
main().finally(() => prisma.$disconnect());
