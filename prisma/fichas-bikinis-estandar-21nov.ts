// FICHAS DE CORTE bikinis/shorts 2027 — v3 «ESTÁNDAR» (21-nov-2026, con Bruno). ⛔ SÓLO ENSAYO: no escribe nada.
//
// Regla (Bruno 21-nov, reemplaza a la v1 «rollo entero» y a la v2 «bolsa por modelo» de fichas-bikinis-21nov.ts):
//   1. UN precio por METRO ÚTIL de tricot sublimado para la temporada =
//      (tela + flete + sublimado cobrado de TODOS los envíos) ÷ metros que volvieron usables.
//      La merma ANTES del corte (rinde del kg, faltante de la sublimadora) queda adentro, igual para todos.
//   2. Tela de cada OP = unidades × consumo ESTÁNDAR del modelo × ese precio. Mismo modelo = mismo costo.
//   3. Lo que queda en rollos/paños ⛔ es costo de ninguna bikini: queda en stock. Excepción: los retazos
//      del SHORT van al short (Bruno) ⇒ el consumo del short = todo lo sublimado para shorts ÷ shorts.
//   4. «¿Faltó o sobró?» se cuenta UNA vez, al cerrar la temporada (estándar × unidades + stock vs lo entrado).
//
//   npx tsx --env-file=.env prisma/fichas-bikinis-estandar-21nov.ts [--m3 79]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { registrarCorteOrden } from '../lib/produccion/corte';

// ── 1. precio por metro útil (lycra sublimada) ──────────────────────────────────────────────
const argM3 = process.argv.indexOf('--m3');
// sublimado 3 (R-0065, 22 kg): el cortador anotó 79 m («con pinzas», Bruno 16-oct); 22 × 2,73 = 60 m.
// 🏁 Bruno 21-nov: 79. Con 60 ⛔ cierra: las OP del sublimado 3 piden ≈63 m a consumo estándar.
const M3 = argM3 > 0 ? Number(process.argv[argM3 + 1]) : 79;
const ENVIOS = [
  { n: 'envío 1 (R-0063/64)', kg: 39.6, pKg: 15162.24, mUtil: 108, subl: 108 * 2700 },
  { n: 'sublimado 3 (R-0065)', kg: 22, pKg: 15162.24, mUtil: M3, subl: M3 * 2700 },
  { n: 'sublimados 4/5 (R-0070/71)', kg: 34, pKg: 15466.46, mUtil: 83.95, subl: 95.5 * 2800 },
];
const totTela = ENVIOS.reduce((s, e) => s + e.kg * e.pKg, 0);
const totSubl = ENVIOS.reduce((s, e) => s + e.subl, 0);
const totM = ENVIOS.reduce((s, e) => s + e.mUtil, 0);
const P_TELA = totTela / totM, P_SUBL = totSubl / totM;
// Muselina: primero R-0072 (Levi, 6 kg = 33 m) y lo que falte contra la vieja R-0069 (Goldie, $20.000/kg) — Bruno 21-nov.
// Precio estándar = promedio ponderado de lo que se consume (se calcula en main, cuando se sabe el total).
const MUS_LEVI_M = 6 * 5.5, MUS_LEVI_PM = 17768.6 / 5.5, MUS_VIEJA_PM = 20000 / 5.5;
let P_MUS = MUS_LEVI_PM;
// REBECCA Leopard (PRINT): tela vieja de Goldie, misma tanda que las lisas ($26.875,75/kg, rinde 2,7), sin sublimar.
const P_GOLDIE = 26875.75 / 2.7;

// ── 2. consumo estándar por modelo (m/u) ────────────────────────────────────────────────────
// lycra: SERENA 0,130 piezas (tizada FLONAR sola) + ribete 0,1085 × 1,25 (margen de tira, Bruno 11-nov)
//        REBECCA ≈0,41 + margen de tira ($233 ⇒ ≈0,028) · MADDIE 0,245 (ficha TAYRA 9,81/40) · JULIET 0,278
//        corpiño MADDIE suelto ≈0,092 · corpiño + bombacha MADDIE ≈0,19
//        short = TODO lo sublimado para shorts (14,25 m) ÷ 36 shorts (los retazos van al short)
const SHORT_M = (3.9 + 2.8 + 3.75 + 3.8) / 36;
const MODELO = {
  SERENA:  { n: 'SERENA',                 lycra: 0.130 + 0.1085 * 1.25, mus: 0.108 },
  MADDIE:  { n: 'MADDIE',                 lycra: 0.245,                 mus: 0.106 },
  CORPINO: { n: 'MADDIE corpiño suelto',  lycra: 0.092,                 mus: 0.053 },
  MADDIEN: { n: 'MADDIE (tizada SERENA)', lycra: 0.19,                  mus: 0.106 },
  JULIET:  { n: 'JULIET',                 lycra: 0.278,                 mus: 0.153 },   // Bruno 21-nov: forrería = el CORTE (tizada 0,92/6), ⛔ el ribete
  REBECCA: { n: 'REBECCA',                lycra: 0.41 + 0.028,          mus: 0.2 },
  SHORT:   { n: 'short',                  lycra: SHORT_M,               mus: 0.334 },
} as const;
type M = keyof typeof MODELO;
// muselina por OP (v2/lista de Bruno 3-nov): sólo donde se forró con la de Levi; MADDIE camo y corpiños TAYRA según esa lista
const MUS_OP: Record<string, number> = {};   // Bruno 21-nov: TODAS llevan forro ⇒ muselina estándar por modelo, sin excepciones por OP

const NUEVAS: Record<string, M> = {      // las 17 sin ficha (PRINT aparte: su tela ⛔ está en stock)
  CUADAM: 'SERENA', CUADRS: 'SERENA', CUADRV: 'SERENA', FLOVIO: 'SERENA', FLONAR: 'SERENA',
  CAMROS: 'MADDIE', CUAAMT: 'CORPINO', CUARST: 'CORPINO', CUARVT: 'MADDIEN', FLOVIT: 'MADDIEN',
  LUNRCH: 'REBECCA', CUADRD: 'REBECCA',
  'SHB-RAYROS': 'SHORT', 'SHB-RAYCEL': 'SHORT', 'SHB-RAYVIO': 'SHORT', 'SHB-CUADRJ': 'SHORT',
};
const YA: Record<string, M> = {          // las 9 sublimadas que YA tienen ficha (rollo entero) ⇒ cuánto cambiarían
  LUNCEL: 'MADDIE', LUNCH: 'MADDIE', RAYCEL: 'MADDIE', RAYVIO: 'MADDIE', CUADRJ: 'MADDIE',
  CUADNG: 'JULIET', LUNAMA: 'JULIET', RAYAZ: 'JULIET', RAYROS: 'JULIET',
};
const sku = (c: string) => c.startsWith('SHB-') ? `ZAT-${c}-001` : `ZAT-BIK-${c}-001`;
const $ = (x: number) => '$' + Math.round(x).toLocaleString('es-AR');

async function main() {
  console.log(`PRECIO POR METRO ÚTIL (sublimado 3 = ${M3} m):`);
  for (const e of ENVIOS) console.log(`  ${e.n.padEnd(28)} ${e.kg} kg → ${e.mUtil} m útiles (${(e.mUtil / e.kg).toFixed(2)} m/kg) · ${$((e.kg * e.pKg + e.subl) / e.mUtil)}/m`);
  {
    const ops0 = await prisma.ordenProduccion.findMany({ where: { sku: { in: Object.keys(NUEVAS).map(sku).concat(sku('PRINT')) } } });
    const musTot = ops0.reduce((s0, o) => { const c = o.sku!.replace(/^ZAT-(BIK-)?/, '').replace(/-001$/, ''); const md = c === 'PRINT' ? 'REBECCA' : NUEVAS[c]; return s0 + (o.cantidadCortada ?? o.cantidad) * MODELO[md].mus; }, 0);
    const vieja = Math.max(0, musTot - MUS_LEVI_M);
    P_MUS = (Math.min(musTot, MUS_LEVI_M) * MUS_LEVI_PM + vieja * MUS_VIEJA_PM) / musTot;
    console.log(`  MUSELINA de las 18: ${musTot.toFixed(2)} m = R-0072 ${Math.min(musTot, MUS_LEVI_M).toFixed(2)} m (${(Math.min(musTot, MUS_LEVI_M) / 5.5).toFixed(3)} kg) + R-0069 vieja ${vieja.toFixed(2)} m (${(vieja / 5.5).toFixed(3)} kg) ⇒ ${$(P_MUS)}/m`);
  }
  console.log(`  TEMPORADA: ${totM.toFixed(2)} m · tela ${$(P_TELA)} + subl ${$(P_SUBL)} = ${$(P_TELA + P_SUBL)}/m · muselina ${$(P_MUS)}/m · Goldie ${$(P_GOLDIE)}/m\n`);

  console.log('ESTÁNDAR POR MODELO (tela + sublimado + muselina, por unidad):');
  for (const m of Object.values(MODELO))
    console.log(`  ${m.n.padEnd(24)} ${m.lycra.toFixed(3)} m × ${$(P_TELA + P_SUBL)} = ${$(m.lycra * (P_TELA + P_SUBL)).padStart(7)}  + muselina ${m.mus} m ${$(m.mus * P_MUS).padStart(5)}  ⇒ ${$(m.lycra * (P_TELA + P_SUBL) + m.mus * P_MUS)}`);

  const ops = await prisma.ordenProduccion.findMany({ where: { sku: { in: [...Object.keys(NUEVAS), ...Object.keys(YA)].map(sku) } } });
  const O = new Map(ops.map((o) => [o.sku!, o]));
  const fila = (c: string, md: M) => {
    const o = O.get(sku(c)); if (!o) return { txt: `${c}: ⛔ NO EXISTE la OP`, n: 0, m: 0, mus: 0, ts: 0 };
    const n = o.cantidadCortada ?? o.cantidad;
    const m = n * MODELO[md].lycra, mus = MUS_OP[c] ?? n * MODELO[md].mus;
    const ts = m * (P_TELA + P_SUBL) + mus * P_MUS;
    return { o, n, m, mus, ts, txt: `${c.padEnd(11)} ${String(n).padStart(3)} u ${MODELO[md].n.padEnd(24)} lycra ${m.toFixed(2).padStart(6)} m · mus ${mus.toFixed(2).padStart(5)} m · tela+subl+mus ${$(ts / n).padStart(7)}/u · OP ${$(ts).padStart(9)} · + corte ${$(Number(o.costoCorte)).padStart(8)}${o.fichaCorteCargada ? '  ⚠️ YA TIENE FICHA' : ''}` };
  };

  console.log('\nLAS 17 SIN FICHA:');
  let mL = 0, mM = 0, tot = 0;
  for (const [c, md] of Object.entries(NUEVAS)) { const f = fila(c, md); console.log('  ' + f.txt); mL += f.m; mM += f.mus; tot += f.ts; }
  console.log(`  TOTAL: lycra ${mL.toFixed(2)} m · muselina ${mM.toFixed(2)} m · ${$(tot)}`);
  {
    const o = await prisma.ordenProduccion.findUniqueOrThrow({ where: { sku: sku('PRINT') } });
    const n = o.cantidadCortada ?? o.cantidad, m = n * MODELO.REBECCA.lycra, mus = n * MODELO.REBECCA.mus;
    const ts = m * P_GOLDIE + mus * P_MUS;
    console.log(`  PRINT       ${String(n).padStart(3)} u REBECCA Leopard (Goldie)  lycra ${m.toFixed(2).padStart(6)} m (${(m / 2.7).toFixed(3)} kg) · mus ${mus.toFixed(2).padStart(5)} m · ${$(ts / n).padStart(7)}/u · OP ${$(ts).padStart(9)} · + corte ${$(Number(o.costoCorte)).padStart(8)}`);
  }

  console.log('\nLAS 9 QUE YA TIENEN FICHA (rollo entero) → con el estándar:');
  let dif = 0;
  for (const [c, md] of Object.entries(YA)) {
    const f = fila(c, md); if (!f.o) { console.log('  ' + f.txt); continue; }
    const hoy = Number(f.o.costoTela) + Number(f.o.costoSublimacion);
    dif += f.ts - hoy;
    console.log(`  ${c.padEnd(8)} ${String(f.n).padStart(3)} u ${MODELO[md].n.padEnd(7)} hoy ${$(hoy / f.n).padStart(7)}/u → estándar ${$(f.ts / f.n).padStart(7)}/u (${f.ts >= hoy ? '+' : ''}${$((f.ts - hoy) / f.n)})`);
  }
  console.log(`  diferencia total de las 9: ${$(dif)}`);
  await cargar(process.argv.includes('--aplicar'));
}

// ── 3. carga: crea el stock que faltaba y registra las 18 fichas, TODO en UNA transacción ─────
// Sin --aplicar la transacción corre entera (stock, registrarCorteOrden, costos) y al final se DESHACE.
const USUARIO = { id: 'cmok1mzv1000004jum9o91wzt', nombre: 'Bruno Arevalo' } as const;
const RINDE_45 = 83.95 / 34;   // rinde real de R-0070/71 (m útiles por kg)
// de qué rollo sale la lycra de cada OP: proporción de los metros REALES de la v1 (fichas-bikinis-21nov.ts)
const ORIGEN: Record<string, Record<string, number>> = {
  CUADAM: { 'R-0064': 8 * 0.72, 'R-0070': 12.8 * 0.73 }, CUAAMT: { 'R-0064': 8 * 0.28, 'R-0070': 12.8 * 0.27 },
  CUADRV: { 'R-0064': 8 * 0.72, 'R-0070': 11.4 * 0.44 }, CUARVT: { 'R-0064': 8 * 0.28, 'R-0070': 11.4 * 0.56 },
  CUADRS: { 'R-0065': 8 * 0.72, 'R-0070': 11.6 * 0.73 }, CUARST: { 'R-0065': 8 * 0.28, 'R-0070': 11.6 * 0.27 },
  FLOVIO: { 'R-0065': 10 * 0.73 + 10 * 0.72, 'R-0071': 5 * 0.75 + 4.7 * 0.55 }, FLOVIT: { 'R-0065': 10 * 0.27 + 10 * 0.28, 'R-0071': 5 * 0.25 + 4.7 * 0.45 },
  FLONAR: { 'R-0070': 1 }, CAMROS: { 'R-0065': 2.3, 'R-0071': 6.3 + 6.6 },
  LUNRCH: { 'R-0065': 1 }, CUADRD: { 'R-0065': 1 },
  'SHB-RAYROS': { 'R-0071': 1 }, 'SHB-RAYCEL': { 'R-0071': 1 }, 'SHB-RAYVIO': { 'R-0071': 1 }, 'SHB-CUADRJ': { 'R-0071': 1 },
};
const LEVI_PRIMERO = ['SHB-RAYROS', 'SHB-RAYCEL', 'SHB-RAYVIO', 'SHB-CUADRJ', 'FLONAR', 'CAMROS', 'FLOVIO', 'FLOVIT', 'CUARVT']; // la lista de la compra del 3-nov
const SIN_DIJE = new Set(['CUAAMT', 'CUARST', 'SHB-RAYROS', 'SHB-RAYCEL', 'SHB-RAYVIO', 'SHB-CUADRJ']);

async function cargar(aplicar: boolean) {
  const codigos = [...LEVI_PRIMERO, ...Object.keys(NUEVAS).filter((c) => !LEVI_PRIMERO.includes(c)), 'PRINT'];
  const modeloDe = (c: string): M => (c === 'PRINT' ? 'REBECCA' : NUEVAS[c]);
  const ops = await Promise.all(codigos.map((c) => prisma.ordenProduccion.findUniqueOrThrow({ where: { sku: sku(c) }, include: { cortesPorTalle: true } })));
  const yaCargadas = ops.filter((o) => o.fichaCorteCargada).map((o) => o.sku);
  if (yaCargadas.length) throw new Error(`ya tienen ficha: ${yaCargadas.join(', ')}`);
  const dije = await prisma.etiquetaCatalogo.findFirstOrThrow({ where: { nombre: 'Dije bikini', activo: true } });
  const saten = await prisma.etiquetaCatalogo.findFirstOrThrow({ where: { nombre: 'Etiqueta Satén Zattia 30x70mm S', activo: true } });
  const ultimo = await prisma.rollo.findFirstOrThrow({ where: { codigo: { startsWith: 'R-' } }, orderBy: { codigo: 'desc' } });
  const codLeo = 'R-' + String(Number(ultimo.codigo.slice(2)) + 1).padStart(4, '0');

  const ROLLBACK = new Error('ROLLBACK (ensayo)');
  try {
    await prisma.$transaction(async (tx) => {
      const R = async (cod: string) => tx.rollo.findUniqueOrThrow({ where: { codigo: cod }, include: { insumo: true } });
      // muselina: Levi primero (en el orden de la compra), lo que falte a R-0069
      let leviLibre = Number((await R('R-0072')).pesoActual) * 5.5;
      const musPorOp = new Map<string, { levi: number; vieja: number }>();
      let viejaTot = 0;
      for (const [i, c] of codigos.entries()) {
        const n = ops[i].cantidadCortada ?? ops[i].cantidad, m = n * MODELO[modeloDe(c)].mus;
        const levi = Math.min(m, leviLibre); leviLibre -= levi; viejaTot += m - levi;
        musPorOp.set(c, { levi, vieja: m - levi });
      }
      // stock que existía y no estaba cargado (Bruno 21-nov)
      const r69 = await R('R-0069');
      const kg69 = +(viejaTot / 5.5 - Number(r69.pesoActual) + 0.0005).toFixed(3);
      await tx.rollo.update({ where: { id: r69.id }, data: { pesoActual: { increment: kg69 }, estado: 'EN_USO_PARCIAL' } });
      await tx.movimientoInsumo.create({ data: { tipo: 'AJUSTE', rolloId: r69.id, cantidad: kg69, usuarioId: USUARIO.id,
        motivo: 'Stock 2025 sin cargar: muselina vieja usada en las bikinis 2027 que no cubre la de Levi (Bruno 21-nov)' } });
      const r66 = await R('R-0066');
      const nPrint = ops[codigos.indexOf('PRINT')].cantidadCortada ?? ops[codigos.indexOf('PRINT')].cantidad;
      const kgLeo = +(nPrint * MODELO.REBECCA.lycra / 2.7 + 0.0005).toFixed(3);
      const leo = await tx.rollo.create({ data: { codigo: codLeo, insumoId: r66.insumoId, compraId: r66.compraId, colorProveedor: 'Animal print Leopard',
        pesoInicial: kgLeo, pesoActual: kgLeo, costoUnitario: r66.costoUnitario, estado: 'DISPONIBLE' } });
      await tx.movimientoInsumo.create({ data: { tipo: 'INGRESO', rolloId: leo.id, cantidad: kgLeo, usuarioId: USUARIO.id,
        motivo: 'Stock 2025 Goldie (animal print de la REBECCA Leopard), cargado con lo justo consumido (Bruno 21-nov)' } });
      // lycra: si el estándar pide más kg de los que el sistema tiene en un rollo, AJUSTE por la diferencia
      const pideKg = new Map<string, number>();
      for (const [i, c] of codigos.entries()) {
        if (c === 'PRINT') continue;
        const n = ops[i].cantidadCortada ?? ops[i].cantidad, mL = n * MODELO[modeloDe(c)].lycra, o = ORIGEN[c], t = Object.values(o).reduce((a, b) => a + b, 0);
        for (const [cod, w] of Object.entries(o)) pideKg.set(cod, (pideKg.get(cod) ?? 0) + mL * w / t / (['R-0070', 'R-0071'].includes(cod) ? RINDE_45 : 2.73));
      }
      for (const [cod, kg] of pideKg) {
        const r = await R(cod), falta = +(kg - Number(r.pesoActual) + 0.0005).toFixed(3);
        console.log(`  ${cod}: pide ${kg.toFixed(3)} kg · hay ${Number(r.pesoActual).toFixed(3)}${falta > 0 ? ` ⇒ AJUSTE +${falta}` : ''}`);
        if (falta <= 0) continue;
        await tx.rollo.update({ where: { id: r.id }, data: { pesoActual: { increment: falta }, estado: 'EN_USO_PARCIAL' } });
        await tx.movimientoInsumo.create({ data: { tipo: 'AJUSTE', rolloId: r.id, cantidad: falta, usuarioId: USUARIO.id,
          motivo: cod === 'R-0065'
            ? 'Sublimado 3 volvió 79 m (hoja del cortador 14-oct) y el sistema tenía 22 kg × 2,73 = 60 m: lo que pide el consumo estándar de las bikinis 2027 (Bruno 21-nov)'
            : `Consumo estándar de las bikinis 2027 mayor que el stock del sistema (Bruno 21-nov)` } });
      }
      console.log(`\nstock: R-0069 +${kg69} kg (AJUSTE) · ${codLeo} Leopard ${kgLeo} kg (INGRESO, Goldie)`);

      for (const [i, c] of codigos.entries()) {
        const op = ops[i], md = MODELO[modeloDe(c)], n = op.cantidadCortada ?? op.cantidad;
        const mL = n * md.lycra, mus = musPorOp.get(c)!;
        const fd = (op.fichaCorteData ?? {}) as Record<string, unknown>;
        const talles: Record<string, number> = fd.talles
          ? Object.fromEntries(Object.entries(fd.talles as Record<string, string>).map(([k, v]) => [k, Number(v)]))
          : Object.fromEntries(op.cortesPorTalle.map((t) => [t.talle, t.cantidad]));
        if (Object.values(talles).reduce((s0, v) => s0 + v, 0) !== n) throw new Error(`${c}: talles ≠ cortadas (${JSON.stringify(talles)} vs ${n})`);
        const consumo: { cod: string; m: number }[] = [];
        if (c === 'PRINT') consumo.push({ cod: codLeo, m: mL });
        else { const o = ORIGEN[c], t = Object.values(o).reduce((a, b) => a + b, 0);
          for (const [cod, w] of Object.entries(o)) consumo.push({ cod, m: mL * w / t }); }
        if (mus.levi > 0) consumo.push({ cod: 'R-0072', m: mus.levi });
        if (mus.vieja > 0) consumo.push({ cod: 'R-0069', m: mus.vieja });
        const consumoRollos = [];
        for (const x of consumo) {
          const r = await R(x.cod);
          const kg = ['R-0070', 'R-0071'].includes(x.cod) ? x.m / RINDE_45 : x.m / Number(r.insumo.rinde);
          consumoRollos.push({ rolloId: r.id, metrosUsados: +(kg * Number(r.insumo.rinde)).toFixed(4) });
        }
        const avios = SIN_DIJE.has(c) ? [{ etiquetaId: saten.id, cantidad: 1 }] : [{ etiquetaId: saten.id, cantidad: 1 }, { etiquetaId: dije.id, cantidad: 1 }];
        const musM = mus.levi + mus.vieja;
        const costoTela = c === 'PRINT' ? mL * P_GOLDIE + musM * P_MUS : mL * P_TELA + musM * P_MUS;
        const costoSubl = c === 'PRINT' ? 0 : mL * P_SUBL;
        await tx.cortePorTalle.deleteMany({ where: { ordenId: op.id } });
        await registrarCorteOrden(tx, op.id, {
          consumoRollos,
          cortesPorTalle: Object.entries(talles).map(([talle, cantidad]) => ({ talle, cantidad })),
          avios, cortadorId: op.cortadorId ?? undefined, costoCorte: Number(op.costoCorte),
          metrosSublimados: c === 'PRINT' ? 0 : +mL.toFixed(2),
          fichaData: { ...fd, talles: Object.fromEntries(Object.entries(talles).map(([k, v]) => [k, String(v)])),
            tizadas: [
              { id: 't1', modo: 'manual', nombre: `${c === 'PRINT' ? 'lycra Goldie animal print' : 'lycra sublimada'} — ESTÁNDAR ${md.n} ${md.lycra.toFixed(4)} m/u`, metros: mL.toFixed(2), unidades: String(n), sublima: c !== 'PRINT', metrosSublimados: c === 'PRINT' ? '0' : mL.toFixed(2) },
              { id: 't2', modo: 'manual', nombre: `muselina (forrería) — ESTÁNDAR ${md.mus} m/u`, metros: musM.toFixed(2), unidades: String(n) },
            ],
            avios: avios.map((x) => ({ etiquetaId: x.etiquetaId, cantidad: x.cantidad, nombre: x.etiquetaId === dije.id ? dije.nombre : saten.nombre })),
            cargaFicha: 'Claude 21-nov-2026 (prisma/fichas-bikinis-estandar-21nov.ts): consumo ESTÁNDAR × precio por metro útil de la temporada' },
          notas: `Ficha 21-nov ESTÁNDAR: ${md.n} ${md.lycra.toFixed(4)} m lycra + ${md.mus} m muselina por unidad. Lycra sublimada a $${Math.round(P_TELA + P_SUBL)}/m útil (tela+flete+sublimado de los 3 envíos ÷ ${totM} m útiles; sublimado 3 = ${M3} m). Muselina a $${Math.round(P_MUS)}/m (Levi + vieja).`,
          fechaCorte: op.fechaCorte ? op.fechaCorte.toISOString().slice(0, 10) : undefined,
        }, USUARIO as never);
        const total = costoTela + costoSubl + Number(op.costoCorte);
        await tx.ordenProduccion.update({ where: { id: op.id }, data: {
          costoTela: new Prisma.Decimal(costoTela.toFixed(2)), costoSublimacion: new Prisma.Decimal(costoSubl.toFixed(2)),
          costoTotal: new Prisma.Decimal(total.toFixed(2)) } });
        const re = await tx.ordenProduccion.findUniqueOrThrow({ where: { id: op.id } });
        console.log(`  ${c.padEnd(11)} ✓ ficha ${re.fichaCorteCargada ? 'sí' : 'NO'} · ${consumoRollos.length} rollos · tela+subl ${$((Number(re.costoTela) + Number(re.costoSublimacion)) / n)}/u · total OP ${$(Number(re.costoTotal))}`);
      }
      const rr = await tx.rollo.findMany({ where: { codigo: { in: ['R-0064', 'R-0065', 'R-0069', 'R-0070', 'R-0071', 'R-0072', codLeo] } }, orderBy: { codigo: 'asc' } });
      console.log('  rollos después:', rr.map((r) => `${r.codigo} ${Number(r.pesoActual).toFixed(3)} kg ${r.estado}`).join(' · '));
      if (!aplicar) throw ROLLBACK;
    }, { timeout: 120000, maxWait: 20000 });
    console.log('\n✅ APLICADO');
  } catch (e) {
    if (e === ROLLBACK) { console.log('\n(ensayo: la transacción corrió entera y se DESHIZO — no quedó nada escrito; correr con --aplicar)'); return; }
    throw e;
  }
}
main().finally(() => prisma.$disconnect());
