// Carga del corte de los SHORTS DE BAÑO sublimados, cortados el 5-nov-2026 por Fernando.
// Planilla del taller (foto de Bruno, 5-nov): 36 u, tizada 1,67 m × 5 shorts, todos forrados
// con muselina cruda (la cintura ⛔ va en forro).
//
// 4 órdenes en un LoteProduccion nuevo «Short de baño», directo en COSTURA, con la prenda nueva
// SHB en el catálogo y los colores de las bikinis (mismas telas, Bruno 5-nov).
// Corte $600/u PROVISORIO (Bruno: «no lo tengo, carguemos 600 y luego lo charlo») ⇒ queda
// 'cargado', ⛔ validado: validar en Órdenes es lo que mueve la cuenta del cortador.
// 🙈 OCULTOS de la tablet (Bruno): cada orden nace con su Lote 1 = todo el corte, con
// `enTaller = false` — lo mismo que el ojo 🙈 del Lote 1. Se muestran con el 👁 de Órdenes.
// 🖼️ Geometral por orden: se sube a Blob si está BLOB_READ_WRITE_TOKEN; si no, se avisa y
// se carga a mano después (el resto se escribe igual).
//
//   npx tsx --env-file=.env prisma/cargar-shorts-5nov.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/cargar-shorts-5nov.ts --aplicar  # escribe
//
// ⚠️ Se planta si alguna de las 4 órdenes ya existe: correrlo dos veces no duplica nada.
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { put } from '@vercel/blob';
import { DESPUES_DE_LOTE_1 } from '../lib/constants/lotes';

const APLICAR = process.argv.includes('--aplicar');
const url = process.env.DIRECT_URL || process.env.DATABASE_URL || '';
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const PRENDA = { abrev: 'SHB', nombre: 'Short de baño' };
const MODELO = 'Short de baño sublimado';
const FECHA_CORTE = '2026-11-05';
const PRECIO = 600;
const IMG = '/Users/brunoarevalo/Documents/bikinis-2027/img';
type Talles = { S: number; M: number; L: number };
const ESTAMPAS: { abrev: string; color: string; planilla: string; img: string; cortado: Talles }[] = [
  { abrev: 'RAYVIO', color: 'Rayas rosas y violetas',    planilla: 'Rayas violetas y rosas',    img: 'SHORT-4.png',         cortado: { S: 4, M: 4, L: 2 } },
  { abrev: 'RAYCEL', color: 'Rayas celeste y chocolate', planilla: 'Rayas celeste y chocolate', img: 'SHORT-1-celeste.png', cortado: { S: 2, M: 3, L: 1 } },
  { abrev: 'RAYROS', color: 'Rayas rosas y rojas',       planilla: 'Rayas fucsia y rojo',       img: 'SHORT-3-rosa.png',    cortado: { S: 4, M: 4, L: 2 } },
  { abrev: 'CUADRJ', color: 'Cuadrillé rojo',            planilla: 'Cuadrillé rojo',            img: 'SHORT-2-vichy.png',   cortado: { S: 4, M: 4, L: 2 } },
];
const sku = (abrev: string) => `ZAT-${PRENDA.abrev}-${abrev}-001`;
const suma = (t: Talles) => t.S + t.M + t.L;

async function main() {
  console.log(`Base: ${url.replace(/:[^:@/]+@/, ':***@').replace(/\?.*/, '')}`);
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');
  const hayBlob = !!process.env.BLOB_READ_WRITE_TOKEN;
  console.log(hayBlob ? '🖼️ geometral: se sube a Blob' : '⚠️ sin BLOB_READ_WRITE_TOKEN: el geometral queda para cargar a mano');

  const fernando = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!fernando) throw new Error('No encuentro al cortador Fernando');
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');

  const prendaYa = await prisma.skuCatalogo.findFirst({ where: { categoria: 'prenda', abreviatura: PRENDA.abrev } });
  if (prendaYa && prendaYa.nombre !== PRENDA.nombre) throw new Error(`${PRENDA.abrev} ya es «${prendaYa.nombre}»`);
  for (const e of ESTAMPAS) {
    if (await prisma.ordenProduccion.findFirst({ where: { sku: { startsWith: `ZAT-${PRENDA.abrev}-${e.abrev}-` } } })) {
      throw new Error(`Ya existe ${sku(e.abrev)}: no toco nada (¿ya se corrió?)`);
    }
    const c = await prisma.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: e.abrev } });
    if (!c || c.nombre !== e.color) throw new Error(`El color ${e.abrev} no es «${e.color}» en el catálogo (es «${c?.nombre}»)`);
    readFileSync(`${IMG}/${e.img}`); // que exista
    console.log(`  ${sku(e.abrev)}  ${e.color} (planilla: ${e.planilla})  S${e.cortado.S}·M${e.cortado.M}·L${e.cortado.L} = ${suma(e.cortado)}  · ${e.img}`);
  }
  const total = ESTAMPAS.reduce((s, e) => s + suma(e.cortado), 0);
  if (total !== 36) throw new Error(`La planilla suma 36 y acá da ${total}`);
  console.log(`  TOTAL ${total} u · prenda ${PRENDA.abrev} ${prendaYa ? 'ya existe' : 'NUEVA'} · lote nuevo «${MODELO}» · ` +
    `corte Fernando ${FECHA_CORTE} a $${PRECIO}/u PROVISORIO (queda «cargado») · Lote 1 OCULTO de la tablet`);
  if (!APLICAR) return;

  // El geometral se sube ANTES de la transacción: si falla, no se escribió nada en la base.
  const geometral = new Map<string, string>();
  if (hayBlob) {
    for (const e of ESTAMPAS) {
      const { url: u } = await put(`estampas/${sku(e.abrev)}.png`, readFileSync(`${IMG}/${e.img}`), { access: 'public', addRandomSuffix: true, contentType: 'image/png' });
      geometral.set(e.abrev, u);
    }
  }

  await prisma.$transaction(async (tx) => {
    if (!prendaYa) {
      const max = await tx.skuCatalogo.aggregate({ where: { categoria: 'prenda' }, _max: { orden: true } });
      await tx.skuCatalogo.create({ data: { categoria: 'prenda', nombre: PRENDA.nombre, abreviatura: PRENDA.abrev, orden: (max._max.orden ?? 0) + 1 } });
    }
    const lote = await tx.loteProduccion.create({
      data: { marca: 'Zattia', prenda: PRENDA.abrev, descripcion: MODELO, creadoPor: bruno.nombre,
        notas: `Corte del ${FECHA_CORTE} (Fernando): tizada 1,67 m × 5 shorts. Forrados con muselina cruda; la cintura no va en forro.` },
    });
    for (const e of ESTAMPAS) {
      const n = suma(e.cortado);
      const op = await tx.ordenProduccion.create({
        data: {
          sku: sku(e.abrev),
          descripcion: `${MODELO} · ${e.color}`,
          marca: 'Zattia',
          cantidad: n,
          cantidadCortada: n,
          notas: `Planilla: «${e.planilla}». Corte del ${FECHA_CORTE}, cargado por script. Forro muselina cruda (cintura sin forro). ` +
                 `Corte $${PRECIO}/u PROVISORIO (Bruno lo confirma), falta validar.`,
          creadoPor: bruno.nombre,
          cortadorId: fernando.id,
          cortador: fernando.nombre,
          loteId: lote.id,
          estado: 'COSTURA',
          geometralUrl: geometral.get(e.abrev) ?? null,
          fichaCorteData: {
            tizadas: [],
            talles: { S: String(e.cortado.S), M: String(e.cortado.M), L: String(e.cortado.L) },
            avios: [],
            cortadorId: fernando.id,
            costoCorte: PRECIO,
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
      // Lote 1 = todo el corte, OCULTO: igual que separar y tocar 🙈 en el Lote 1.
      await tx.lotePlanificado.create({
        data: {
          ordenId: op.id, numero: 1, despuesDe: DESPUES_DE_LOTE_1, separadoPor: bruno.nombre,
          activadoAt: new Date(), enTaller: false,
          talles: { create: (['S', 'M', 'L'] as const).map((t) => ({ talle: t, cantidad: e.cortado[t] })) },
        },
      });
      await tx.estadoTransicion.createMany({
        data: [
          { ordenId: op.id, estadoAnterior: null, estadoNuevo: 'PENDIENTE', usuarioId: bruno.id, notas: 'OP creada' },
          { ordenId: op.id, estadoAnterior: 'PENDIENTE', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
            notas: `Corte cargado (${FECHA_CORTE}, ${fernando.nombre}, ${n} u; $${PRECIO}/u provisorio, falta validar) → costura` },
          { ordenId: op.id, estadoAnterior: 'COSTURA', estadoNuevo: 'COSTURA', usuarioId: bruno.id, notas: 'Lote 1 oculto de la tablet.' },
        ],
      });
    }
  }, { timeout: 60_000 });

  // Relectura desde la base.
  const ops = await prisma.ordenProduccion.findMany({
    where: { sku: { in: ESTAMPAS.map((e) => sku(e.abrev)) } },
    include: { lotesPlanificados: { include: { talles: true } }, lote: { select: { descripcion: true } } },
  });
  for (const o of ops) {
    console.log(`  ✅ ${o.sku} ${o.estado} cortadas ${o.cantidadCortada} corte ${o.corteEstado} lote «${o.lote?.descripcion}» ` +
      `geometral ${o.geometralUrl ? 'sí' : 'NO'} | ` + o.lotesPlanificados.map((l) => `Lote ${l.numero}${l.enTaller ? '' : ' (oculto)'}: ` +
        l.talles.map((t) => `${t.talle}${t.cantidad}`).join(' ')).join(' · '));
  }
  if (ops.length !== 4) throw new Error(`Esperaba 4 órdenes releídas y hay ${ops.length}`);
}

main().catch((e) => { console.error('❌', e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
