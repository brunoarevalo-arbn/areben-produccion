// Remeras BOXY Stunned, cortes del 24 y 27-nov (fichas de corte, Bruno 29-nov):
//
//   24/11 · Fernando $450 · Boxy · jersey 20/1 ROJO + rib · tizada 3,61 m con 4 prendas
//           (la ficha dice «7,22 × 4»; Bruno: «la del rojo es la mitad de ese tamaño y por 4»)
//           S17·M17·L16·XL17 = 67 → Lote 1 6·6·6·6 · Lote 2 el resto 🙈
//   27/11 · Mario (CORTADOR NUEVO) $500 · tizadas 3, 4 y 5:
//     T3 Boxy con puños · 20/1 almíbar («Amarillo») + ribb chocolate · 3,58 m (ribb 0,35) · 8·8·8·8 = 32
//     T4 Boxy · 20/1 camuflado + ribb verde · 3,84 m · 10·10·10·10 = 40
//     T5 jersey doble crudo + 20/1 rosa kitty · 3,80 m × 4:
//          crudo 40 repartido 60/40 (Bruno): Boxy lisa 6·6·6·6 = 24 · Boxy doble cuello 4·4·4·4 = 16
//          Boxy con puños rosa kitty 7·7·7·7 = 28
//   Lotes (Bruno): doble cuello completo en Lote 1; rojo 6 por talle; camuflado, rosa con puños,
//   amarilla y cruda lisa 3 por talle. El resto, Lote 2 oculto.
//   Corte «cargado», ⛔ validado.
//
//   npx tsx --env-file=.env prisma/boxy-cortes-24-27nov.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/boxy-cortes-24-27nov.ts --aplicar  # escribe
//
// ⚠️ Se planta si algo ya existe (órdenes, colores, artículos, Mario): correrlo dos veces no duplica nada.
import { prisma } from '../lib/prisma';
import { DESPUES_DE_LOTE_1 } from '../lib/constants/lotes';

const APLICAR = process.argv.includes('--aplicar');
const TALLES = ['S', 'M', 'L', 'XL'] as const;
type T = Record<(typeof TALLES)[number], number>;
const suma = (t: T) => TALLES.reduce((s, k) => s + t[k], 0);
const resta = (a: T, b: T): T => ({ S: a.S - b.S, M: a.M - b.M, L: a.L - b.L, XL: a.XL - b.XL });
const txt = (t: T) => TALLES.map((k) => t[k]).join('·');
const de = (n: number): T => ({ S: n, M: n, L: n, XL: n });

const BOXY = 'REMERA BOXY';
const PUNOS = 'REMERA BOXY CON PUÑOS';
const DOBLE = 'REMERA BOXY DOBLE CUELLO';
const MODELOS = [BOXY, PUNOS, DOBLE];
const COLORES_NUEVOS = [
  { abreviatura: 'CRU', nombre: 'Crudo' },
  { abreviatura: 'CRUDC', nombre: 'Crudo doble cuello' },
];

type Orden = {
  sku: string; modelo: string; colorNombre: string; cortador: 'Fernando' | 'Mario'; precio: number; fecha: string;
  ficha: string; tizadas: { nombre: string; unidades: string }[]; cortado: T; lote1: T;
};
const ORDENES: Orden[] = [
  { sku: 'STU-REM-ROJ-001', modelo: BOXY, colorNombre: 'Rojo', cortador: 'Fernando', precio: 450, fecha: '2026-11-24',
    ficha: 'Ficha 24/11 «ROJO», jersey 20/1 + rib',
    tizadas: [{ nombre: 'jersey 20/1 rojo: 3,61 m con 4 prendas', unidades: '4' }],
    cortado: { S: 17, M: 17, L: 16, XL: 17 }, lote1: de(6) },
  { sku: 'STU-REM-AMA-001', modelo: PUNOS, colorNombre: 'Amarillo (almíbar)', cortador: 'Mario', precio: 500, fecha: '2026-11-27',
    ficha: 'Ficha 27/11 tizada 3 «ALMÍBAR», jersey 20/1 almíbar + ribb chocolate (cuello y puños)',
    tizadas: [{ nombre: 'jersey 20/1 almíbar: 3,58 m con 4 prendas', unidades: '4' },
      { nombre: 'ribb chocolate: 0,35 m', unidades: '4' }],
    cortado: de(8), lote1: de(3) },
  { sku: 'STU-REM-CAMO-001', modelo: BOXY, colorNombre: 'Camuflado', cortador: 'Mario', precio: 500, fecha: '2026-11-27',
    ficha: 'Ficha 27/11 tizada 4 «CAMUFLADO», jersey 20/1 camuflado + ribb verde (cuello)',
    tizadas: [{ nombre: 'jersey 20/1 camuflado: 3,84 m con 4 prendas', unidades: '4' }],
    cortado: de(10), lote1: de(3) },
  { sku: 'STU-REM-CRU-001', modelo: BOXY, colorNombre: 'Crudo', cortador: 'Mario', precio: 500, fecha: '2026-11-27',
    ficha: 'Ficha 27/11 tizada 5 «CRUDO LISA», jersey doble crudo (60% de los 40 crudos)',
    tizadas: [{ nombre: 'jersey doble crudo: 3,80 m con 4 prendas', unidades: '4' }],
    cortado: de(6), lote1: de(3) },
  { sku: 'STU-REM-CRUDC-001', modelo: DOBLE, colorNombre: 'Crudo doble cuello', cortador: 'Mario', precio: 500, fecha: '2026-11-27',
    ficha: 'Ficha 27/11 tizada 5 «CRUDO DOBLE CUELLO», jersey doble crudo (40% de los 40 crudos)',
    tizadas: [{ nombre: 'jersey doble crudo: 3,80 m con 4 prendas', unidades: '4' }],
    cortado: de(4), lote1: de(4) },
  { sku: 'STU-REM-ROS-001', modelo: PUNOS, colorNombre: 'Rosa kitty', cortador: 'Mario', precio: 500, fecha: '2026-11-27',
    ficha: 'Ficha 27/11 tizada 5 «ROSA KITTY CON PUÑOS», jersey 20/1 rosa kitty',
    tizadas: [{ nombre: 'jersey 20/1 rosa kitty: 3,80 m con 4 prendas', unidades: '4' }],
    cortado: de(7), lote1: de(3) },
];
// Totales de las fichas, para no cargar un número mal tipeado.
const TOTALES_FICHA: [string[], number][] = [
  [['STU-REM-ROJ-001'], 67], [['STU-REM-AMA-001'], 32], [['STU-REM-CAMO-001'], 40],
  [['STU-REM-CRU-001', 'STU-REM-CRUDC-001', 'STU-REM-ROS-001'], 68],
];

async function main() {
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');
  const fernando = await prisma.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  const bruno = await prisma.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!fernando || !bruno) throw new Error('No encuentro a Fernando o el usuario de Bruno');
  if (await prisma.cortador.findFirst({ where: { nombre: { equals: 'Mario', mode: 'insensitive' } } })) throw new Error('Ya existe el cortador Mario');
  for (const m of MODELOS) if (await prisma.loteProduccion.findFirst({ where: { descripcion: m } })) throw new Error(`Ya existe el modelo «${m}»`);
  for (const c of COLORES_NUEVOS)
    if (await prisma.skuCatalogo.findFirst({ where: { categoria: 'color', abreviatura: c.abreviatura } })) throw new Error(`Ya existe el color ${c.abreviatura}`);
  for (const [skus, total] of TOTALES_FICHA) {
    const n = ORDENES.filter((o) => skus.includes(o.sku)).reduce((s, o) => s + suma(o.cortado), 0);
    if (n !== total) throw new Error(`${skus.join('+')}: la ficha dice ${total} y acá da ${n}`);
  }

  console.log('\nCortador NUEVO: Mario ($500/u)');
  console.log(`Colores NUEVOS: ${COLORES_NUEVOS.map((c) => `${c.abreviatura}=${c.nombre}`).join(' · ')}`);
  for (const m of MODELOS) {
    console.log(`\n«${m}»`);
    for (const o of ORDENES.filter((x) => x.modelo === m)) {
      if (await prisma.ordenProduccion.findUnique({ where: { sku: o.sku } })) throw new Error(`Ya existe ${o.sku}`);
      const l2 = resta(o.cortado, o.lote1);
      if (TALLES.some((t) => l2[t] < 0)) throw new Error(`${o.sku}: el Lote 1 supera lo cortado`);
      console.log(`   ${o.sku} · ${o.colorNombre} · ${o.cortador} ${o.fecha} $${o.precio}/u · cortado ${txt(o.cortado)} = ${suma(o.cortado)} · ` +
        `Lote 1 ${txt(o.lote1)} = ${suma(o.lote1)}` + (suma(l2) ? ` · Lote 2 ${txt(l2)} = ${suma(l2)} 🙈` : ' (completo)'));
    }
  }
  const plata = (c: string) => ORDENES.filter((o) => o.cortador === c).reduce((s, o) => s + suma(o.cortado) * o.precio, 0);
  console.log(`\nAl validar: Fernando $${plata('Fernando')} · Mario $${plata('Mario')}`);
  if (!APLICAR) return;

  await prisma.$transaction(async (tx) => {
    const mario = await tx.cortador.create({ data: { nombre: 'Mario', tarifaDefault: 500, tarifaModo: 'unidad', notas: 'Cortador nuevo (boxy 27-nov).' } });
    const cortadores = { Fernando: fernando, Mario: mario };
    for (const c of COLORES_NUEVOS) {
      const max = await tx.skuCatalogo.aggregate({ where: { categoria: 'color' }, _max: { orden: true } });
      await tx.skuCatalogo.create({ data: { categoria: 'color', nombre: c.nombre, abreviatura: c.abreviatura, orden: (max._max.orden ?? 0) + 1 } });
    }
    const articulos: Record<string, string> = {};
    for (const m of MODELOS) {
      const a = await tx.loteProduccion.create({ data: { marca: 'Stunned', prenda: 'REM', descripcion: m, creadoPor: bruno.nombre,
        notas: 'Fichas de corte 24/11 y 27/11, Primavera/Verano 2026/27.' } });
      articulos[m] = a.id;
    }
    for (const o of ORDENES) {
      const cor = cortadores[o.cortador];
      const n = suma(o.cortado);
      const l2 = resta(o.cortado, o.lote1);
      const op = await tx.ordenProduccion.create({
        data: {
          sku: o.sku, descripcion: `${o.modelo} · ${o.colorNombre}`, marca: 'Stunned', cantidad: n, cantidadCortada: n,
          notas: `${o.ficha}. Corte del ${o.fecha} (${o.tizadas.map((t) => t.nombre).join(' + ')}), cargado por script. ` +
                 `Corte $${o.precio}/u, falta validar.`,
          creadoPor: bruno.nombre, cortadorId: cor.id, cortador: cor.nombre, loteId: articulos[o.modelo], estado: 'COSTURA',
          fichaCorteData: {
            tizadas: o.tizadas.map((t, i) => ({ id: `t${i + 1}`, modo: 'tizada', metros: '', nombre: t.nombre, rollos: [], unidades: t.unidades })),
            talles: Object.fromEntries(TALLES.map((t) => [t, String(o.cortado[t])])),
            avios: [], cortadorId: cor.id, costoCorte: o.precio, modoCosto: 'unidad', fechaCorte: o.fecha,
            cargaInterna: true, cargadaPor: bruno.nombre, cantidadPrevia: n,
          },
          corteEstado: 'cargado', fechaCorte: new Date(`${o.fecha}T12:00:00Z`),
        },
      });
      const ahora = new Date();
      await tx.lotePlanificado.create({ data: { ordenId: op.id, numero: 1, despuesDe: DESPUES_DE_LOTE_1, separadoPor: bruno.nombre,
        activadoAt: ahora, enTaller: true, talles: { create: TALLES.map((t) => ({ talle: t, cantidad: o.lote1[t] })) } } });
      if (suma(l2)) await tx.lotePlanificado.create({ data: { ordenId: op.id, numero: 2, despuesDe: 'Todo cortado', separadoPor: bruno.nombre,
        activadoAt: ahora, enTaller: false, talles: { create: TALLES.map((t) => ({ talle: t, cantidad: l2[t] })) } } });
      await tx.estadoTransicion.createMany({ data: [
        { ordenId: op.id, estadoAnterior: null, estadoNuevo: 'PENDIENTE', usuarioId: bruno.id, notas: 'OP creada' },
        { ordenId: op.id, estadoAnterior: 'PENDIENTE', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
          notas: `Corte cargado (${o.fecha}, ${cor.nombre}, ${n} u; $${o.precio}/u, falta validar) → costura` },
        { ordenId: op.id, estadoAnterior: 'COSTURA', estadoNuevo: 'COSTURA', usuarioId: bruno.id,
          notas: `Lote 1 ${txt(o.lote1)} en el taller` + (suma(l2) ? ` · Lote 2 ${txt(l2)} separado (todo cortado), oculto.` : ' (corte completo).') },
      ] });
    }
  }, { timeout: 60_000, maxWait: 20_000 });

  // Relectura desde la base.
  const ops = await prisma.ordenProduccion.findMany({
    where: { sku: { in: ORDENES.map((o) => o.sku) } },
    include: { lotesPlanificados: { include: { talles: true }, orderBy: { numero: 'asc' } }, lote: { select: { descripcion: true } } },
  });
  for (const o of ops) {
    const fd = o.fichaCorteData as Record<string, unknown> | null;
    console.log(`  ✅ ${o.sku} ${o.estado} ${o.cortador} cortadas ${o.cantidadCortada} · corte ${o.corteEstado} $${fd?.costoCorte}/u · «${o.lote?.descripcion}» · ` +
      o.lotesPlanificados.map((l) => `Lote ${l.numero}${l.enTaller ? '' : ' 🙈'} ` +
        TALLES.map((t) => l.talles.find((x) => x.talle === t)?.cantidad ?? 0).join('·')).join(' · '));
  }
  if (ops.length !== ORDENES.length) throw new Error(`Esperaba ${ORDENES.length} órdenes releídas y hay ${ops.length}`);
}

main().catch((e) => { console.error('❌', e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
