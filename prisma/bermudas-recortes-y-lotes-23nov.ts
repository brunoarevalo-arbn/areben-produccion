// Bermudas de frisa Stunned, 23-nov (Bruno):
//
// 1. CORTE NUEVO «Bermuda de frisa con recortes» (ficha 18/11, cortada 23-11 por Fernando), laterales camuflados:
//      Negro con camuflado  S12·M12·L12·XL12 = 48 → STU-BER-NGCAM-001 (color NUEVO NGCAM)
//      Gris con camuflado   S10·M11·L11·XL10 = 42 → STU-BER-GRCAM-001 (color NUEVO GRCAM)
//    Tizadas: 3,27 m con 4 prendas (frisa negra/gris) y 0,93 m × 8 (frisa camuflada).
//    Corte $500/u (Fer: «450 una tizada, 500 dos»), queda «cargado», ⛔ validado.
//    Lote 1 = 3·3·3·3 de cada color (en el taller, para el drop del 3/12) · Lote 2 = el resto, OCULTO (🙈).
//
// 2. LISAS (corte del 14-nov, STU-BER-NG-001 / STU-BER-CAMO-001) partidas en lotes:
//      Lote 1 = lo que ya cosió Marisol (16-19 nov), contando las XL de fotos: negras 4·4·4·4 · camo 4·4·4·4
//      Lote 2 = el resto: negras 4·4·4·4 · camo 3·4·4·3 (en el taller: es lo próximo que se cose)
//    Los minutos de la tablet de esas dos órdenes (todos sin lote) pasan a Lote 1: si no, «sin lote» los
//    repartiría también sobre el Lote 2, que todavía no se cosió.
//
//   npx tsx --env-file=.env prisma/bermudas-recortes-y-lotes-23nov.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/bermudas-recortes-y-lotes-23nov.ts --aplicar  # escribe
//
// ⚠️ Se planta si algo ya existe (órdenes, colores, lotes): correrlo dos veces no duplica nada.
import { prisma } from '../lib/prisma';
import { DESPUES_DE_LOTE_1 } from '../lib/constants/lotes';

const APLICAR = process.argv.includes('--aplicar');
const FECHA_CORTE = '2026-11-23';
const PRECIO = 500;
const TALLES = ['S', 'M', 'L', 'XL'] as const;
type T = Record<(typeof TALLES)[number], number>;
const suma = (t: T) => TALLES.reduce((s, k) => s + t[k], 0);
const resta = (a: T, b: T): T => ({ S: a.S - b.S, M: a.M - b.M, L: a.L - b.L, XL: a.XL - b.XL });
const txt = (t: T) => TALLES.map((k) => t[k]).join('·');

const MODELO = 'BERMUDA DE FRISA CON RECORTES';
const NUEVAS = [
  { sku: 'STU-BER-NGCAM-001', color: 'NGCAM', colorNombre: 'Negro con laterales camuflado', planilla: 'NEGRO CON CAMUFLADO',
    cortado: { S: 12, M: 12, L: 12, XL: 12 }, lote1: { S: 3, M: 3, L: 3, XL: 3 } },
  { sku: 'STU-BER-GRCAM-001', color: 'GRCAM', colorNombre: 'Gris con laterales camuflado', planilla: 'GRIS CON CAMUFLADO',
    cortado: { S: 10, M: 11, L: 11, XL: 10 }, lote1: { S: 3, M: 3, L: 3, XL: 3 } },
];
const LISAS = [
  { sku: 'STU-BER-NG-001', cortado: { S: 8, M: 8, L: 8, XL: 8 }, lote1: { S: 4, M: 4, L: 4, XL: 4 } },
  { sku: 'STU-BER-CAMO-001', cortado: { S: 7, M: 8, L: 8, XL: 7 }, lote1: { S: 4, M: 4, L: 4, XL: 4 } },
];

async function main() {
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');
  const fernando = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!fernando || !bruno) throw new Error('No encuentro a Fernando o el usuario de Bruno');
  if (await prisma.loteProduccion.findFirst({ where: { descripcion: MODELO } })) throw new Error(`Ya existe el modelo «${MODELO}»`);

  console.log(`\n1. CORTE NUEVO «${MODELO}» · Fernando ${FECHA_CORTE} · $${PRECIO}/u «cargado» (falta validar)`);
  for (const o of NUEVAS) {
    if (await prisma.ordenProduccion.findUnique({ where: { sku: o.sku } })) throw new Error(`Ya existe ${o.sku}`);
    if (await prisma.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: o.color } })) throw new Error(`Ya existe el color ${o.color}`);
    const l2 = resta(o.cortado, o.lote1);
    console.log(`   ${o.sku} · ${o.colorNombre} (COLOR NUEVO) · cortado S·M·L·XL ${txt(o.cortado)} = ${suma(o.cortado)} · ` +
      `Lote 1 ${txt(o.lote1)} = ${suma(o.lote1)} · Lote 2 ${txt(l2)} = ${suma(l2)} 🙈`);
  }
  const totalNuevas = NUEVAS.reduce((s, o) => s + suma(o.cortado), 0);
  if (totalNuevas !== 90) throw new Error(`La ficha dice 90 y acá da ${totalNuevas}`);
  console.log(`   TOTAL ${totalNuevas} u = $${totalNuevas * PRECIO} al validar`);

  console.log('\n2. LISAS en lotes');
  const lisas: ((typeof LISAS)[number] & {
    op: { id: string; estado: import('@prisma/client').EstadoOP };
    tiempos: { id: string }[];
    l2: T;
  })[] = [];
  for (const o of LISAS) {
    const op = await prisma.ordenProduccion.findUnique({ where: { sku: o.sku }, include: { lotesPlanificados: true } });
    if (!op) throw new Error(`No existe ${o.sku}`);
    if (op.lotesPlanificados.length) throw new Error(`${o.sku} ya tiene lotes`);
    if (op.cantidadCortada !== suma(o.cortado)) throw new Error(`${o.sku}: cortadas ${op.cantidadCortada} ≠ ${suma(o.cortado)}`);
    const tiempos = await prisma.tiemposProduccion.findMany({ where: { sku: o.sku } });
    if (tiempos.some((t) => t.lote !== null)) throw new Error(`${o.sku}: hay minutos que ya tienen lote`);
    const min = tiempos.reduce((s, t) => s + t.minutosNetos, 0);
    const l2 = resta(o.cortado, o.lote1);
    console.log(`   ${o.sku} · Lote 1 ${txt(o.lote1)} = ${suma(o.lote1)} (ya cosido) · Lote 2 ${txt(l2)} = ${suma(l2)} (en el taller) · ` +
      `${tiempos.length} tramos de tablet (${min.toFixed(0)} min) → Lote 1 = ${(min / suma(o.lote1)).toFixed(1)} min/u`);
    lisas.push({ ...o, op, tiempos, l2 });
  }
  if (!APLICAR) return;

  await prisma.$transaction(async (tx) => {
    const lote = await tx.loteProduccion.create({
      data: { marca: 'Stunned', prenda: 'BER', descripcion: MODELO, creadoPor: bruno.nombre,
        notas: 'Bermuda de frisa con laterales de frisa camuflada. Ficha de corte 18/11, cortada 23-11.' },
    });
    for (const o of NUEVAS) {
      const max = await tx.skuCatalogo.aggregate({ where: { categoria: 'color' }, _max: { orden: true } });
      await tx.skuCatalogo.create({ data: { categoria: 'color', nombre: o.colorNombre, abreviatura: o.color, orden: (max._max.orden ?? 0) + 1 } });
      const n = suma(o.cortado);
      const l2 = resta(o.cortado, o.lote1);
      const op = await tx.ordenProduccion.create({
        data: {
          sku: o.sku, descripcion: `${MODELO} · ${o.colorNombre}`, marca: 'Stunned', cantidad: n, cantidadCortada: n,
          notas: `Ficha de corte 18/11: «${o.planilla}». Corte del ${FECHA_CORTE} (tizada 3,27 m con 4 prendas en frisa negra/gris + ` +
                 `0,93 m × 8 en frisa camuflada), cargado por script. Corte $${PRECIO}/u (dos tizadas), falta validar.`,
          creadoPor: bruno.nombre, cortadorId: fernando.id, cortador: fernando.nombre, loteId: lote.id, estado: 'COSTURA',
          fichaCorteData: {
            tizadas: [
              { id: 't1', modo: 'tizada', metros: '', nombre: 'frisa negra/gris: 3,27 m con 4 prendas', rollos: [], unidades: '4' },
              { id: 't2', modo: 'tizada', metros: '', nombre: 'frisa camuflada: 0,93 m × 8', rollos: [], unidades: '8' },
            ],
            talles: Object.fromEntries(TALLES.map((t) => [t, String(o.cortado[t])])),
            avios: [], cortadorId: fernando.id, costoCorte: PRECIO, modoCosto: 'unidad', fechaCorte: FECHA_CORTE,
            cargaInterna: true, cargadaPor: bruno.nombre, cantidadPrevia: n,
          },
          corteEstado: 'cargado', fechaCorte: new Date(`${FECHA_CORTE}T12:00:00Z`),
        },
      });
      const ahora = new Date();
      await tx.lotePlanificado.create({ data: { ordenId: op.id, numero: 1, despuesDe: DESPUES_DE_LOTE_1, separadoPor: bruno.nombre,
        activadoAt: ahora, enTaller: true, talles: { create: TALLES.map((t) => ({ talle: t, cantidad: o.lote1[t] })) } } });
      await tx.lotePlanificado.create({ data: { ordenId: op.id, numero: 2, despuesDe: 'Todo cortado', separadoPor: bruno.nombre,
        activadoAt: ahora, enTaller: false, talles: { create: TALLES.map((t) => ({ talle: t, cantidad: l2[t] })) } } });
      await tx.estadoTransicion.createMany({ data: [
        { ordenId: op.id, estadoAnterior: null, estadoNuevo: 'PENDIENTE', usuarioId: bruno.id, notas: 'OP creada' },
        { ordenId: op.id, estadoAnterior: 'PENDIENTE', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
          notas: `Corte cargado (${FECHA_CORTE}, ${fernando.nombre}, ${n} u; $${PRECIO}/u, falta validar) → costura` },
        { ordenId: op.id, estadoAnterior: 'COSTURA', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
          notas: `Lote 1 ${txt(o.lote1)} en el taller (drop 3/12) · Lote 2 ${txt(l2)} separado (todo cortado), oculto.` },
      ] });
    }
    for (const o of lisas) {
      const ahora = new Date();
      await tx.lotePlanificado.create({ data: { ordenId: o.op.id, numero: 1, despuesDe: DESPUES_DE_LOTE_1, separadoPor: bruno.nombre,
        activadoAt: ahora, enTaller: true, talles: { create: TALLES.map((t) => ({ talle: t, cantidad: o.lote1[t] })) } } });
      await tx.lotePlanificado.create({ data: { ordenId: o.op.id, numero: 2, despuesDe: 'Todo cortado', separadoPor: bruno.nombre,
        activadoAt: ahora, enTaller: true, talles: { create: TALLES.map((t) => ({ talle: t, cantidad: o.l2[t] })) } } });
      const r = await tx.tiemposProduccion.updateMany({ where: { id: { in: o.tiempos.map((t) => t.id) }, lote: null }, data: { lote: 1 } });
      if (r.count !== o.tiempos.length) throw new Error(`${o.sku}: esperaba mover ${o.tiempos.length} tramos y moví ${r.count}`);
      await tx.estadoTransicion.create({ data: { ordenId: o.op.id, estadoAnterior: o.op.estado, estadoNuevo: o.op.estado, usuarioId: bruno.id,
        notas: `Lote 1 ${txt(o.lote1)} = lo cosido 16-19 nov con las XL de fotos (minutos de la tablet → Lote 1) · Lote 2 ${txt(o.l2)} en el taller.` } });
    }
  }, { timeout: 60_000, maxWait: 20_000 });

  // Relectura desde la base.
  const ops = await prisma.ordenProduccion.findMany({
    where: { sku: { in: [...NUEVAS, ...LISAS].map((o) => o.sku) } },
    include: { lotesPlanificados: { include: { talles: true }, orderBy: { numero: 'asc' } }, lote: { select: { descripcion: true } } },
  });
  for (const o of ops) {
    const sinLote = await prisma.tiemposProduccion.count({ where: { sku: o.sku, lote: null } });
    const fd = o.fichaCorteData as Record<string, unknown> | null;
    console.log(`  ✅ ${o.sku} ${o.estado} cortadas ${o.cantidadCortada} · corte ${o.corteEstado} $${fd?.costoCorte}/u · «${o.lote?.descripcion}» · ` +
      o.lotesPlanificados.map((l) => `Lote ${l.numero}${l.enTaller ? '' : ' 🙈'} ` +
        TALLES.map((t) => l.talles.find((x) => x.talle === t)?.cantidad ?? 0).join('·')).join(' · ') + ` · minutos sin lote: ${sinLote}`);
  }
  if (ops.length !== 4) throw new Error(`Esperaba 4 órdenes releídas y hay ${ops.length}`);
}

main().catch((e) => { console.error('❌', e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
