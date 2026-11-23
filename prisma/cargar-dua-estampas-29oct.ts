// Carga del corte de la DUA estampada (DOBLE-1 lunares rosas sobre chocolate y DOBLE-3
// cuadrillé rojo), cortada el 29-oct-2026, Fernando. Planilla de Bruno: 40 c/u (16·16·8).
//
// 2 órdenes, sumadas al lote de la DUA que ya tiene ZAT-BIK-PRINT-001, directo en COSTURA.
// 🔴 La forrería no alcanzó ⇒ se separa YA (no programado): Lote 1 = lo que tiene forro y se
// puede coser; Lote 2 = el resto, que nace OCULTO en la tablet (enTaller = false) hasta que
// llegue la forrería y se lo muestre con el 👁 de Órdenes.
// 🔑 Los lotes son POR TALLE, no por pieza: con forro hay 2·2·2 corpiños y 4·4·2 bombachas ⇒
// el Lote 1 son los CONJUNTOS completos (2·2·2); las bombachas de más quedan en el Lote 2.
//
// Precio del corte: $600/u (Bruno, 29-oct, el de la DUA PRINT). Queda 'cargado' con ese precio:
// validar el corte en Órdenes es lo que mueve la cuenta del cortador.
//
//   npx tsx --env-file=.env prisma/cargar-dua-estampas-29oct.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/cargar-dua-estampas-29oct.ts --aplicar  # escribe
//
// ⚠️ Escribe en la base a la que apunte DIRECT_URL/DATABASE_URL. Se planta si alguna de las
// 2 órdenes ya existe: correrlo dos veces no duplica nada.
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { separarLote } from '../lib/produccion/lotesPlanificados';

const APLICAR = process.argv.includes('--aplicar');
const url = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const MODELO = 'Bikini DUA corpiño doble + bombacha doble';
const FECHA_CORTE = '2026-10-29';
type Talles = { S: number; M: number; L: number };
const LOTE1: Talles = { S: 2, M: 2, L: 2 };       // conjuntos con forro (planilla de Bruno, 29-oct)
// ⚠️ CUADRJ ya es la TAYRA cuadrillé rojo (ZAT-BIK-CUADRJ-001): la DUA lleva su propio código.
const ESTAMPAS: { color: string; abrev: string; estampa: string; cortado: Talles }[] = [
  { color: 'Lunares rosas sobre chocolate', abrev: 'LUNRCH', estampa: 'DOBLE-1 lunares rosas sobre chocolate + interior rosa liso', cortado: { S: 16, M: 16, L: 8 } },
  { color: 'Cuadrillé rojo (DUA)',          abrev: 'CUADRD', estampa: 'DOBLE-3 cuadrillé rojo + interior rojo liso',                  cortado: { S: 16, M: 16, L: 8 } },
];

const suma = (t: Talles) => t.S + t.M + t.L;
const filas = (t: Talles) => (['S', 'M', 'L'] as const).map((talle) => ({ talle, cantidad: t[talle] }));
const resta = (a: Talles, b: Talles): Talles => ({ S: a.S - b.S, M: a.M - b.M, L: a.L - b.L });

async function main() {
  console.log(`Base: ${url.replace(/:[^:@/]+@/, ':***@').replace(/\?.*/, '')}`);
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');

  const fernando = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  const print = await prisma.ordenProduccion.findFirst({ where: { sku: 'ZAT-BIK-PRINT-001' } });
  if (!fernando) throw new Error('No encuentro al cortador Fernando');
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');
  if (!print?.loteId) throw new Error('No encuentro el lote de la DUA (ZAT-BIK-PRINT-001)');

  for (const e of ESTAMPAS) {
    const n = suma(e.cortado), l2 = resta(e.cortado, LOTE1);
    if (await prisma.ordenProduccion.findFirst({ where: { sku: { startsWith: `ZAT-BIK-${e.abrev}-` } } })) {
      throw new Error(`Ya existe una orden ZAT-BIK-${e.abrev}-…: no toco nada (¿ya se corrió?)`);
    }
    const ocupada = await prisma.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: e.abrev } });
    if (ocupada && ocupada.nombre !== e.color) throw new Error(`${e.abrev} ya es «${ocupada.nombre}» en el catálogo`);
    console.log(`  ZAT-BIK-${e.abrev}-001  ${e.color} (${e.estampa})  S${e.cortado.S}·M${e.cortado.M}·L${e.cortado.L} = ${n}` +
      `  →  Lote 1 = S${LOTE1.S}·M${LOTE1.M}·L${LOTE1.L} = ${suma(LOTE1)}  ·  Lote 2 (oculto, sin forro) = S${l2.S}·M${l2.M}·L${l2.L} = ${suma(l2)}`);
  }
  const total = ESTAMPAS.reduce((s, e) => s + suma(e.cortado), 0);
  console.log(`  TOTAL ${total} u · lote DUA ${print.loteId.slice(-6)} · corte Fernando ${FECHA_CORTE} a $600/u (queda «cargado»: validar en Órdenes)`);
  if (total !== 80) throw new Error(`La planilla suma 80 y acá da ${total}`);
  if (!APLICAR) return;

  const session = { id: bruno.id, nombre: bruno.nombre, rol: 'admin', username: '' } as never;
  await prisma.$transaction(async (tx) => {
    const maxOrden = await tx.skuCatalogo.aggregate({ where: { categoria: 'color' }, _max: { orden: true } });
    let orden = (maxOrden._max.orden ?? 0) + 1;
    for (const e of ESTAMPAS) {
      const ya = await tx.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: e.abrev } });
      if (!ya) await tx.skuCatalogo.create({ data: { categoria: 'color', nombre: e.color, abreviatura: e.abrev, orden: orden++ } });
    }

    for (const e of ESTAMPAS) {
      const n = suma(e.cortado);
      const op = await tx.ordenProduccion.create({
        data: {
          sku: `ZAT-BIK-${e.abrev}-001`,
          descripcion: `${MODELO} · ${e.color}`,
          marca: 'Zattia',
          cantidad: n,
          cantidadCortada: n,
          notas: `${e.estampa}. Corte del ${FECHA_CORTE}, cargado por script. Lote 2 sin forrería (faltó forro). Corte $600/u (Bruno), falta validar.`,
          creadoPor: bruno.nombre,
          cortadorId: fernando.id,
          cortador: fernando.nombre,
          loteId: print.loteId,
          estado: 'COSTURA',
          fichaCorteData: {
            tizadas: [],
            talles: { S: String(e.cortado.S), M: String(e.cortado.M), L: String(e.cortado.L) },
            avios: [],
            cortadorId: fernando.id,
            costoCorte: 600,
            modoCosto: 'unidad',
            fechaCorte: FECHA_CORTE,
            cargaInterna: true,
            cargadaPor: bruno.nombre,
            cantidadPrevia: n,
          },
          corteEstado: 'cargado',
          fechaCorte: new Date(`${FECHA_CORTE}T12:00:00Z`),
        },
      });
      await tx.estadoTransicion.createMany({
        data: [
          { ordenId: op.id, estadoAnterior: null, estadoNuevo: 'PENDIENTE', usuarioId: bruno.id, notas: 'OP creada' },
          { ordenId: op.id, estadoAnterior: 'PENDIENTE', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
            notas: `Corte cargado (${FECHA_CORTE}, ${fernando.nombre}, ${n} u; $600/u, falta validar) → costura` },
        ],
      });
      // Separado YA: el Lote 2 nace oculto (enTaller = false) hasta que llegue la forrería.
      await separarLote(tx, op.id, filas(resta(e.cortado, LOTE1)), 'Todo cortado', session, false);
    }
  }, { timeout: 60_000 });

  const ops = await prisma.ordenProduccion.findMany({
    where: { sku: { in: ESTAMPAS.map((e) => `ZAT-BIK-${e.abrev}-001`) } },
    include: { lotesPlanificados: { include: { talles: true }, orderBy: { numero: 'asc' } } },
  });
  for (const o of ops) {
    console.log(`  ✅ ${o.sku} ${o.estado} cortadas ${o.cantidadCortada} corte ${o.corteEstado} lote ${o.loteId?.slice(-6)} | ` +
      o.lotesPlanificados.map((l) => `Lote ${l.numero}${l.enTaller ? '' : ' (oculto)'}: ` +
        l.talles.map((t) => `${t.talle}${t.cantidad}`).join(' ')).join(' · '));
  }
}

main().catch((e) => { console.error('❌', e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
