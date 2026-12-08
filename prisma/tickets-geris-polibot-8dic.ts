// Revisión de los 3 primeros tickets subidos en foto (8-dic-2026). Bruno, 8-dic: «si polibot,
// 2 si dale. si dale cargalos, totebags son de zattia, son produccion».
//  - Ticket sin proveedor impreso = Polibot. Geris va como «Geris»; se borra el duplicado «Ger&s».
//  - Los avíos se crean en el catálogo de avíos y entran al stock (el sistema de avíos de este repo:
//    EtiquetaCatalogo + AvioMovimiento; Insumo+Lote ya ⛔ se usa para avíos).
//  - Un Gasto-compra por ticket (categoría producción, con proveedor ⇒ aparece en Compras), PAGADO en
//    efectivo como lo dijo quien subió el ticket. monto = lo que se pagó (total del comprobante).
//  - Costo del avío: Factura A ⇒ precio NETO (el IVA se recupera); ticket a consumidor final ⇒ lo pagado.
// Replica app/api/costos/etiquetas/[id]/ingreso/route.ts (stock + AvioMovimiento INGRESO con gastoId).
//   npx tsx --env-file=.env prisma/tickets-geris-polibot-8dic.ts            (ensayo, no escribe)
//   npx tsx --env-file=.env prisma/tickets-geris-polibot-8dic.ts --aplicar
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const APLICAR = process.argv.includes('--aplicar');

const GERIS = 'cmppii66c000004jotuc5nen6';
const GERS_DUPLICADO = 'cmqqq544x000104l5gsneq895';
const POLIBOT = 'cmppiia0i000104joo8nr0r81';
const QUIEN = 'Claude (OK de Bruno, 8-dic)';
const FECHA = '2026-11-30';

type Avio = { nombre: string; marca: string; unidad: string; cantidad: number; costo: number; stock: boolean; proveedorId: string };
type Ticket = { id: string; proveedorId: string; proveedorNombre: string; numero: string; total: number; concepto: string; avios: Avio[]; controlLineas: number[] };

const TICKETS: Ticket[] = [
  {
    id: 'cmxetw4wa000008lb1uw5s9bn', proveedorId: GERIS, proveedorNombre: 'Geris', numero: 'FA 0004-00082492', total: 18257.93,
    concepto: 'Cinta mochila 30 mm ×50 m (manijas de las tote bags de Zattia) · neto $15.089,20 + IVA $3.168,73',
    controlLineas: [50 * 301.784],
    // La cinta ya se usó en las totes del Lote 1 (155 armadas × 1,50 m > los 200 m comprados) ⇒ ⛔ entra al stock.
    avios: [{ nombre: 'Cinta mochila 30 mm', marca: 'Zattia', unidad: 'metro', cantidad: 50, costo: 301.784, stock: false, proveedorId: GERIS }],
  },
  {
    id: 'cmxety0p2000108lbherp96fx', proveedorId: POLIBOT, proveedorNombre: 'Polibot', numero: 'Ticket 0100-00017835', total: 76638.70,
    concepto: 'Bermudas Stunned: cordón polip. 5 mm 5×50 m $31.507,50 · 400 punteras bronce 9816 $11.572 · matriz puntera MA/9816 $33.559,20 (consumidor final)',
    controlLineas: [5 * 6301.50, 400 * 28.93, 33559.20],
    avios: [
      { nombre: 'Cordón polipropileno 5 mm', marca: 'Stunned', unidad: 'metro', cantidad: 250, costo: 6301.50 / 50, stock: true, proveedorId: POLIBOT },
      { nombre: 'Puntera bronce p/cordón 9816', marca: 'Stunned', unidad: 'unidad', cantidad: 400, costo: 28.93, stock: true, proveedorId: POLIBOT },
    ],
  },
  {
    id: 'cmxetys3e000208lboplgva41', proveedorId: GERIS, proveedorNombre: 'Geris', numero: 'FA 0004-00082495', total: 35569.58,
    concepto: 'Cordón seda art. 350 ×100 m (bermudas Stunned) $7.625,20 · hilo poly N120 caimán ×2 $4.722,64 · hilo poly 1,2 kg $17.048,51 · neto $29.396,35 + IVA $6.173,23',
    controlLineas: [100 * 76.252, 2 * 2361.318, 1.2 * 14207.093],
    avios: [{ nombre: 'Cordón seda art. 350', marca: 'Stunned', unidad: 'metro', cantidad: 100, costo: 76.252, stock: true, proveedorId: GERIS }],
  },
];
const SUBTOTALES = [15089.20, 76638.70, 29396.35]; // lo impreso: subtotal neto (FA) o total (ticket)

async function main() {
  console.log('base:', (process.env.DIRECT_URL || process.env.DATABASE_URL || '').split('@')[1]?.split('/')[0], APLICAR ? '· APLICANDO' : '· ENSAYO');

  // 1) Las cuentas de cada comprobante cierran.
  TICKETS.forEach((t, i) => {
    const suma = t.controlLineas.reduce((s, x) => s + x, 0);
    if (Math.abs(suma - SUBTOTALES[i]) > 0.05) throw new Error(`${t.numero}: líneas ${suma.toFixed(2)} ≠ ${SUBTOTALES[i]}`);
  });

  // 2) Nada cargado dos veces.
  for (const t of TICKETS) {
    const tk = await p.ticketCompra.findUniqueOrThrow({ where: { id: t.id } });
    if (tk.revisado) throw new Error(`${t.numero}: el ticket ya está revisado`);
    const ya = await p.gasto.findFirst({ where: { numeroFactura: t.numero } });
    if (ya) throw new Error(`${t.numero}: ya hay un gasto con ese número (${ya.id})`);
  }
  for (const a of TICKETS.flatMap((t) => t.avios)) {
    const ya = await p.etiquetaCatalogo.findFirst({ where: { nombre: { equals: a.nombre, mode: 'insensitive' } } });
    if (ya) throw new Error(`Ya existe el avío «${a.nombre}» (${ya.id})`);
  }

  // 3) El duplicado «Ger&s» no tiene nada colgado.
  const usos = {
    compras: await p.compra.count({ where: { proveedorId: GERS_DUPLICADO } }),
    gastos: await p.gasto.count({ where: { proveedorId: GERS_DUPLICADO } }),
    avios: await p.etiquetaCatalogo.count({ where: { proveedorId: GERS_DUPLICADO } }),
    movs: await p.avioMovimiento.count({ where: { proveedorId: GERS_DUPLICADO } }),
    dtf: await p.compraDtf.count({ where: { proveedorId: GERS_DUPLICADO } }),
  };
  console.log('«Ger&s» (duplicado) usos:', usos);
  const borrarGers = Object.values(usos).every((n) => n === 0);

  for (const t of TICKETS) {
    console.log(`\n${t.proveedorNombre} · ${t.numero} · ${FECHA} · PAGADA efectivo · $${t.total.toFixed(2)}\n  ${t.concepto}`);
    for (const a of t.avios) console.log(`  avío nuevo «${a.nombre}» (${a.marca}, por ${a.unidad}) $${a.costo.toFixed(3)} · ${a.stock ? `stock +${a.cantidad}` : 'sin stock (ya se usó)'}`);
  }
  console.log(`\n${borrarGers ? 'Se borra' : '⛔ NO se borra (tiene usos)'} el proveedor duplicado «Ger&s».`);
  if (!APLICAR) { console.log('\n(ensayo: no se escribió nada; correr con --aplicar)'); return; }

  await p.$transaction(async (tx) => {
    for (const t of TICKETS) {
      const gasto = await tx.gasto.create({
        data: {
          categoria: 'produccion', tipo: 'insumos', monto: t.total, concepto: t.concepto, fecha: FECHA, creadoPor: QUIEN,
          proveedorId: t.proveedorId, numeroFactura: t.numero, formaPago: 'Efectivo', estadoPago: 'PAGADA',
          montoPagado: new Prisma.Decimal(t.total), fechaPago: FECHA,
        },
      });
      for (const a of t.avios) {
        const avio = await tx.etiquetaCatalogo.create({
          data: { nombre: a.nombre, categoria: 'otro', frecuencia: 'ocasional', unidad: a.unidad, marca: a.marca, precio: new Prisma.Decimal(a.costo.toFixed(4)), stock: a.stock ? a.cantidad : null, proveedorId: a.proveedorId },
        });
        if (a.stock) {
          await tx.avioMovimiento.create({
            data: { etiquetaId: avio.id, tipo: 'INGRESO', cantidad: a.cantidad, costoUnitario: new Prisma.Decimal(a.costo.toFixed(4)), gastoId: gasto.id, proveedorId: a.proveedorId, motivo: `Compra ${t.numero}`, creadoPor: QUIEN },
          });
        }
      }
      await tx.ticketCompra.update({
        where: { id: t.id },
        data: { revisado: true, revisadoAt: new Date(), revisadoPor: QUIEN, destino: 'gasto_produccion', gastoId: gasto.id, proveedorNombre: t.proveedorNombre, total: new Prisma.Decimal(t.total) },
      });
    }
    if (borrarGers) await tx.proveedor.delete({ where: { id: GERS_DUPLICADO } });
  }, { timeout: 30000 });

  // Releer.
  for (const t of TICKETS) {
    const tk = await p.ticketCompra.findUniqueOrThrow({ where: { id: t.id } });
    const g = tk.gastoId ? await p.gasto.findUnique({ where: { id: tk.gastoId }, include: { proveedor: { select: { nombre: true } } } }) : null;
    const movs = tk.gastoId ? await p.avioMovimiento.findMany({ where: { gastoId: tk.gastoId }, include: { etiqueta: { select: { nombre: true, stock: true } } } }) : [];
    console.log(`releído ${t.numero}: revisado ${tk.revisado} · total $${tk.total} · gasto ${g?.id} ${g?.proveedor?.nombre} $${g?.monto} ${g?.estadoPago} · ${movs.map((m) => `${m.etiqueta.nombre} +${m.cantidad} (stock ${m.etiqueta.stock})`).join(' · ') || 'sin ingreso de stock'}`);
  }
  console.log('«Ger&s» sigue:', !!(await p.proveedor.findUnique({ where: { id: GERS_DUPLICADO } })));
}
main().finally(() => p.$disconnect());
