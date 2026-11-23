// Bermuda de frisa STUNNED — corte de Fernando del 14-11-2026 (ficha de corte del 13/11, foto de Bruno 17-nov).
//
// El catálogo de SKU no tenía la prenda «Bermuda» ni el color «Camuflado», así que Stefania (17-nov 12:46)
// la cargó con lo que había: `STU-SHB-NG-001` y `STU-SHB-CAMROS-001` (SHB = Short de baño, CAMROS = la
// bikini camuflada con rosa), 16 c/u, sin corte cargado. Este script:
//   1. agrega al catálogo la prenda BER «Bermuda» y el color CAMO «Camuflado»,
//   2. corrige ESAS dos órdenes (no crea otras): SKU → STU-BER-NG-001 / STU-BER-CAMO-001, lote → prenda BER,
//   3. les carga el corte de la ficha como lo haría el cortador (`/api/cortador/carga`): fichaCorteData,
//      corteEstado 'cargado', cantidadCortada — a $450/u, ⛔ SIN validar (validar en Órdenes es lo que
//      descuenta la tela y mueve la cuenta del cortador).
//
// Ficha: Negro S8·M8·L8·XL8 = 32 · Camuflado S7·M8·L8·XL7 = 30 · total 62 · consumo «3,67 × 4».
//
//   npx tsx --env-file=.env prisma/bermudas-frisa-stunned-17nov.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/bermudas-frisa-stunned-17nov.ts --aplicar  # escribe
//
// Se planta si el SKU viejo ya está usado en otra tabla (tablet, stock, gastos…) o si ya se corrió.
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const APLICAR = process.argv.includes('--aplicar');
const url = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const FECHA_CORTE = '2026-11-14';
const PRECIO = 450;
const TALLES = ['S', 'M', 'L', 'XL'] as const;
type Talles = Record<(typeof TALLES)[number], number>;
const DESCRIPCION = 'BERMUDA DE FRISA';

const ORDENES: { viejo: string; nuevo: string; colorNombre: string; cortado: Talles; total: number }[] = [
  { viejo: 'STU-SHB-NG-001',     nuevo: 'STU-BER-NG-001',   colorNombre: 'Negro',     cortado: { S: 8, M: 8, L: 8, XL: 8 }, total: 32 },
  { viejo: 'STU-SHB-CAMROS-001', nuevo: 'STU-BER-CAMO-001', colorNombre: 'Camuflado', cortado: { S: 7, M: 8, L: 8, XL: 7 }, total: 30 },
];
const suma = (t: Talles) => TALLES.reduce((s, k) => s + t[k], 0);
const txt = (t: Talles) => TALLES.map((k) => `${k}${t[k]}`).join('·');

async function main() {
  console.log(`Base: ${url.replace(/:[^:@/]+@/, ':***@').replace(/\?.*/, '')}`);
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');

  const fernando = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!fernando) throw new Error('No encuentro al cortador Fernando');
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');

  const ber = await prisma.skuCatalogo.findFirst({ where: { categoria: 'prenda', abreviatura: 'BER' } });
  const camo = await prisma.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: 'CAMO' } });
  if (ber) throw new Error(`La prenda BER ya existe («${ber.nombre}»): ¿ya se corrió?`);
  if (camo) throw new Error(`El color CAMO ya existe («${camo.nombre}»): ¿ya se corrió?`);
  console.log('  catálogo: + prenda BER «Bermuda» · + color CAMO «Camuflado»');

  const ops = [];
  for (const o of ORDENES) {
    if (suma(o.cortado) !== o.total) throw new Error(`${o.nuevo}: los talles suman ${suma(o.cortado)} y la ficha dice ${o.total}`);
    if (await prisma.ordenProduccion.findUnique({ where: { sku: o.nuevo } })) throw new Error(`Ya existe ${o.nuevo}: no toco nada`);
    const op = await prisma.ordenProduccion.findUnique({ where: { sku: o.viejo }, include: { lote: true, cortesPorTalle: true } });
    if (!op) throw new Error(`No encuentro ${o.viejo}`);
    if (op.descripcion !== DESCRIPCION || op.marca !== 'Stunned') throw new Error(`${o.viejo} no es «${DESCRIPCION}» de Stunned`);
    if (op.fichaCorteCargada || op.corteEstado !== 'asignado' || op.pagoCorteId) throw new Error(`${o.viejo}: el corte ya se tocó (${op.corteEstado}), no lo piso`);
    if (op.cortesPorTalle.length) throw new Error(`${o.viejo} ya tiene talles cortados cargados`);

    // ¿Alguien ya usa el SKU viejo? Si sí, renombrar dejaría huérfanos: me planto.
    // Los minutos de la tablet (Marisol ya cosió la negra el 17-nov) cuelgan SÓLO del SKU: se mudan con
    // la orden en la misma transacción. Si hay alguno que no esté «guardado», me planto.
    const tiempos = await prisma.tiemposProduccion.findMany({ where: { sku: o.viejo } });
    const raros = tiempos.filter((t) => t.estado !== 'guardado');
    if (raros.length) throw new Error(`${o.viejo}: ${raros.length} tramos de la tablet en estado ≠ guardado (${raros.map((t) => t.estado).join(', ')})`);
    if (tiempos.length) console.log(`    + mueve ${tiempos.length} tramos de la tablet (${tiempos.reduce((s, t) => s + t.minutosNetos, 0).toFixed(1)} min, ` +
      `${[...new Set(tiempos.map((t) => t.usuario))].join(', ')}) al SKU nuevo`);
    const usos = {
      stock: await prisma.stockTerminado.count({ where: { sku: o.viejo } }),
      movimientos: await prisma.movimientoTerminado.count({ where: { sku: o.viejo } }),
      gastos: await prisma.gasto.count({ where: { sku: o.viejo } }),
      lotesCorte: await prisma.loteCorte.count({ where: { sku: o.viejo } }),
      escandallo: await prisma.escandallo.count({ where: { sku: o.viejo } }),
      pasajes: await prisma.pasajeItem.count({ where: { sku: o.viejo } }),
      muestras: await prisma.corridaMuestra.count({ where: { sku: o.viejo } }),
    };
    const usados = Object.entries(usos).filter(([, n]) => n > 0);
    if (usados.length) throw new Error(`${o.viejo} ya está usado en: ${usados.map(([k, n]) => `${k}=${n}`).join(', ')}`);

    console.log(`  ${o.viejo} → ${o.nuevo} · ${o.colorNombre} · planificado ${op.cantidad} → ${o.total} · ` +
      `cortado ${txt(o.cortado)} = ${o.total} · Fernando ${FECHA_CORTE} $${PRECIO}/u «cargado» (falta validar) · lote prenda ${op.lote?.prenda} → BER`);
    ops.push({ o, op });
  }
  const lotes = new Set(ops.map(({ op }) => op.loteId));
  if (lotes.size !== 1 || !ops[0].op.loteId) throw new Error('Esperaba las dos órdenes en el mismo lote');
  console.log(`  TOTAL ${ORDENES.reduce((s, o) => s + o.total, 0)} u`);
  if (!APLICAR) return;

  await prisma.$transaction(async (tx) => {
    const max = async (categoria: string) => (await tx.skuCatalogo.aggregate({ where: { categoria }, _max: { orden: true } }))._max.orden ?? 0;
    await tx.skuCatalogo.create({ data: { categoria: 'prenda', nombre: 'Bermuda', abreviatura: 'BER', orden: (await max('prenda')) + 1 } });
    await tx.skuCatalogo.create({ data: { categoria: 'color', nombre: 'Camuflado', abreviatura: 'CAMO', orden: (await max('color')) + 1 } });
    await tx.loteProduccion.update({ where: { id: ops[0].op.loteId! }, data: { prenda: 'BER' } });

    for (const { o, op } of ops) {
      const fichaCorteData = {
        tizadas: [{ id: 't1', nombre: 'según ficha: 3,67 × 4', modo: 'tizada' as const, metros: '', unidades: '1', rollos: [] }],
        talles: Object.fromEntries(TALLES.map((t) => [t, String(o.cortado[t])])),
        avios: [],
        cortadorId: fernando.id,
        costoCorte: PRECIO,
        modoCosto: 'unidad',
        fechaCorte: FECHA_CORTE,
        cargaInterna: true,
        cargadaPor: bruno.nombre,
      };
      await tx.ordenProduccion.update({
        where: { id: op.id },
        data: {
          sku: o.nuevo,
          cantidad: o.total,
          cantidadCortada: o.total,
          cortadorId: fernando.id,
          cortador: fernando.nombre,
          fichaCorteData,
          corteEstado: 'cargado',
          fechaCorte: new Date(`${FECHA_CORTE}T12:00:00Z`),
          notas: [op.notas, `Ficha de corte 13/11 (consumo «3,67 × 4»), corte ${FECHA_CORTE} Fernando, cargado por script 17-nov. ` +
            `Era ${o.viejo} (cargada como Short de baño porque no existía Bermuda). Corte $${PRECIO}/u, falta validar.`].filter(Boolean).join('\n'),
        },
      });
      const movidos = await tx.tiemposProduccion.updateMany({ where: { sku: o.viejo }, data: { sku: o.nuevo } });
      if (movidos.count) console.log(`  ↪ ${movidos.count} tramos de la tablet ${o.viejo} → ${o.nuevo}`);
      await tx.estadoTransicion.create({
        data: { ordenId: op.id, estadoAnterior: op.estado, estadoNuevo: op.estado, usuarioId: bruno.id,
          notas: `SKU ${o.viejo} → ${o.nuevo}; corte cargado (${FECHA_CORTE}, Fernando, ${txt(o.cortado)} = ${o.total}; $${PRECIO}/u, falta validar)` },
      });
    }
  }, { timeout: 60_000 });

  // Relectura desde la base.
  const leidas = await prisma.ordenProduccion.findMany({ where: { sku: { in: ORDENES.map((o) => o.nuevo) } }, include: { lote: true } });
  for (const r of leidas) {
    const t = (r.fichaCorteData as { talles?: Record<string, string> } | null)?.talles ?? {};
    console.log(`  ✅ ${r.sku} ${r.estado} planif ${r.cantidad} cortadas ${r.cantidadCortada} corte ${r.corteEstado} ${r.cortador} ` +
      `${r.fechaCorte?.toISOString().slice(0, 10)} talles ${TALLES.map((k) => `${k}${t[k] ?? 0}`).join('·')} lote prenda ${r.lote?.prenda}`);
  }
  const cat = await prisma.skuCatalogo.findMany({ where: { abreviatura: { in: ['BER', 'CAMO'] } } });
  console.log(`  ✅ catálogo: ${cat.map((c) => `${c.categoria} ${c.abreviatura} «${c.nombre}»`).join(' · ')}`);
  const huerfanos = await prisma.tiemposProduccion.count({ where: { sku: { in: ORDENES.map((o) => o.viejo) } } });
  const enNuevo = await prisma.tiemposProduccion.count({ where: { sku: { in: ORDENES.map((o) => o.nuevo) } } });
  console.log(`  ✅ tablet: ${enNuevo} tramos en el SKU nuevo · ${huerfanos} quedan en el viejo`);
  if (leidas.length !== 2 || cat.length !== 2) throw new Error('La relectura no da 2 órdenes + 2 entradas de catálogo');
  if (huerfanos) throw new Error(`Quedaron ${huerfanos} tramos con el SKU viejo`);
}

main().catch((e) => { console.error('❌', e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
