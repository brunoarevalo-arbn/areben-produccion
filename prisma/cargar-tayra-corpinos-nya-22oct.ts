// Los corpiños TAYRA que Fernando metió en la tizada de la NYA (cortada el 20-oct): una sola
// orden para REMALLARLOS y CONTARLOS. Bruno (22-oct): «estamos suponiendo la cantidad, una vez
// remallado se cuenta bien» ⇒ un solo registro, se remalla todo y después se cuenta.
//
// · cantidad = 84 es lo PLANIFICADO (14 tizadas × 6 corpiños, ≈28·28·28) y es un supuesto.
//   cantidadCortada queda en null: el número real sale del conteo después del remallado.
// · Sin ficha de corte, sin tela, sin corte y sin avíos: la tela y el corte ya están dentro de
//   las 4 OP de la NYA (la tizada de 1,72 m los incluye). Cargarlos acá los contaría dos veces.
// · Directo en COSTURA (lo único que pide la cola de la tablet), en un lote propio.
// · Después del conteo se arman las OP por estampa para completarlas con bombacha y tiras.
//
//   npx tsx --env-file=.env prisma/cargar-tayra-corpinos-nya-22oct.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/cargar-tayra-corpinos-nya-22oct.ts --aplicar  # escribe
//
// ⚠️ Escribe en la base a la que apunte DIRECT_URL/DATABASE_URL. Se planta si la orden ya
// existe: correrlo dos veces no duplica nada.
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const APLICAR = process.argv.includes('--aplicar');
const url = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const MODELO = 'Corpiños TAYRA triangulito con ruedo · estampas NYA';
const COLOR = { nombre: 'Estampas NYA (varias)', abrev: 'TAYNYA' };
const SKU = `ZAT-BIK-${COLOR.abrev}-001`;
const CANTIDAD = 84;

async function main() {
  console.log(`Base: ${url.replace(/:[^:@/]+@/, ':***@').replace(/\?.*/, '')}`);
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');

  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');
  if (await prisma.ordenProduccion.findFirst({ where: { sku: { startsWith: `ZAT-BIK-${COLOR.abrev}-` } } })) {
    throw new Error(`Ya existe una orden ZAT-BIK-${COLOR.abrev}-…: no toco nada (¿ya se corrió?)`);
  }
  const ocupada = await prisma.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: COLOR.abrev } });
  if (ocupada && ocupada.nombre !== COLOR.nombre) throw new Error(`${COLOR.abrev} ya es «${ocupada.nombre}» en el catálogo`);

  console.log(`  ${SKU}  ${MODELO}`);
  console.log(`  cantidad planificada ${CANTIDAD} (supuesto) · cortadas: sin cargar · sin tela/corte/avíos · estado COSTURA`);
  if (!APLICAR) return;

  await prisma.$transaction(async (tx) => {
    if (!ocupada) {
      const max = await tx.skuCatalogo.aggregate({ where: { categoria: 'color' }, _max: { orden: true } });
      await tx.skuCatalogo.create({
        data: { categoria: 'color', nombre: COLOR.nombre, abreviatura: COLOR.abrev, orden: (max._max.orden ?? 0) + 1 },
      });
    }
    const lote = await tx.loteProduccion.create({
      data: { marca: 'Zattia', prenda: 'BIK', descripcion: MODELO, creadoPor: bruno.nombre },
    });
    const op = await tx.ordenProduccion.create({
      data: {
        sku: SKU,
        descripcion: MODELO,
        marca: 'Zattia',
        cantidad: CANTIDAD,
        notas:
          'Corpiños TAYRA cortados por error dentro de la tizada de la NYA (20-oct). ' +
          `${CANTIDAD} es un SUPUESTO (14 tizadas × 6): se remallan todos y se cuentan. ` +
          'Sin tela ni corte: ya están en las 4 OP de la NYA. Después del conteo, OP por estampa con bombacha y tiras.',
        creadoPor: bruno.nombre,
        loteId: lote.id,
        estado: 'COSTURA',
      },
    });
    await tx.estadoTransicion.createMany({
      data: [
        { ordenId: op.id, estadoAnterior: null, estadoNuevo: 'PENDIENTE', usuarioId: bruno.id, notas: 'OP creada' },
        { ordenId: op.id, estadoAnterior: 'PENDIENTE', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
          notas: 'Ya cortados en la tizada de la NYA → remallado y conteo' },
      ],
    });
  }, { timeout: 60_000 });

  // Lo escrito, leído de nuevo.
  const op = await prisma.ordenProduccion.findUnique({ where: { sku: SKU }, include: { transiciones: true } });
  if (!op) throw new Error('No encuentro la orden recién creada');
  console.log(`  ✅ ${op.sku} ${op.estado} · cantidad ${op.cantidad} · cortadas ${op.cantidadCortada ?? '—'} · ` +
    `costo ${op.costoTotal} · lote ${op.loteId?.slice(-6)} · ${op.transiciones.length} transiciones`);
}

main().catch((e) => { console.error('❌', e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
