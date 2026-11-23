// FICHAS DE CORTE de las OP de bikinis/shorts 2027 que no tenían tela (21-nov-2026, con Bruno).
// Usa registrarCorteOrden (la misma función de la app): valida, descuenta rollos (CONSUMO),
// crea cortes por talle y avíos, y escribe costoTela/costoSublimacion/costoTotal en la OP.
//
// Regla (Bruno 21-nov): cada ROLLO se consume ENTERO y su costo se reparte entre las OP que lo
// usaron, por los metros REALES de cada tela; una tela compartida se parte por unidades × consumo
// del modelo (fracciones de abajo). Lo perdido (sublimados 4/5: cobrados 95,5 m, llegaron 83,95)
// queda en el costo de las bikinis. Rinde del insumo ⛔ se toca: los metros que se pasan a la
// función son «metros equivalentes» = kg × rinde, para que descuente los kg reales.
// Sublimado: 2/3 a $2.700 por metro real (ConfigCostos) · 4/5 = $267.400 (95,5 m × $2.800)
// repartidos por metro real ⇒ se pisa costoSublimacion/costoTotal en la MISMA transacción.
//   npx tsx --env-file=.env prisma/fichas-bikinis-21nov.ts [--aplicar]
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { registrarCorteOrden } from '../lib/produccion/corte';

const USUARIO = { id: 'cmok1mzv1000004jum9o91wzt', nombre: 'Bruno Arevalo' } as const;
const SUBL_45_TOTAL = 95.5 * 2800;              // $267.400 (Soluciones 11)
const SUBL_23_PM = 2700;

type Parte = Record<string, number>;           // sku corto → fracción
type Tela = { tela: string; m: number; reparto: Parte };
type Rollo = { codigo: string; subl: '23' | '45' | null; telas: Tela[] };

const ROLLOS: Rollo[] = [
  { codigo: 'R-0064', subl: '23', telas: [   // sublimado 2: NYA-2 y NYA-3 (README 19-oct: «R-0064 quedan 5,988 kg = NYA-2 y NYA-3»)
    { tela: 'tartán amarillo (NYA-2)', m: 8, reparto: { CUADAM: 0.72, CUAAMT: 0.28 } },
    { tela: 'tartán rosa y verde (NYA-3)', m: 8, reparto: { CUADRV: 0.72, CUARVT: 0.28 } },
  ] },
  { codigo: 'R-0065', subl: '23', telas: [   // resto del sublimado 3 (79 m − 10 de CUADRJ)
    { tela: 'rosa liso (DOBLE-1 int)', m: 11, reparto: { LUNRCH: 8.7 / 11, CAMROS: 2.3 / 11 } },
    { tela: 'lunares rosas s/ chocolate (DOBLE-1 ext)', m: 10, reparto: { LUNRCH: 1 } },
    { tela: 'cuadrillé rojo (DOBLE-3 ext)', m: 10, reparto: { CUADRD: 1 } },
    { tela: 'rojo liso (DOBLE-3 int)', m: 10, reparto: { CUADRD: 1 } },
    { tela: 'cuadrillé rosa (NYA-4)', m: 8, reparto: { CUADRS: 0.72, CUARST: 0.28 } },
    { tela: 'cuadrillé (NYA-1 ribete)', m: 10, reparto: { FLOVIO: 0.73, FLOVIT: 0.27 } },
    { tela: 'flores (NYA-1)', m: 10, reparto: { FLOVIO: 0.72, FLOVIT: 0.28 } },
  ] },
  { codigo: 'R-0070', subl: '45', telas: [   // sublimado 4 (metros dictados por Bruno 3-nov)
    { tela: 'flores naranjas', m: 6.6, reparto: { FLONAR: 1 } },
    { tela: 'cuadrillé naranja', m: 4.7, reparto: { FLONAR: 1 } },
    { tela: 'cuadrillé rosa', m: 11.6, reparto: { CUADRS: 0.73, CUARST: 0.27 } },
    { tela: 'tartán rosa y verde', m: 11.4, reparto: { CUADRV: 0.44, CUARVT: 0.56 } },
    { tela: 'tartán amarillo', m: 12.8, reparto: { CUADAM: 0.73, CUAAMT: 0.27 } },
  ] },
  { codigo: 'R-0071', subl: '45', telas: [   // sublimado 5
    { tela: 'flores violetas', m: 5, reparto: { FLOVIO: 0.75, FLOVIT: 0.25 } },
    { tela: 'cuadrillé violeta y rosa', m: 4.7, reparto: { FLOVIO: 0.55, FLOVIT: 0.45 } },
    { tela: 'camuflado', m: 6.3, reparto: { CAMROS: 1 } },
    { tela: 'rosa liso', m: 6.6, reparto: { CAMROS: 1 } },
    { tela: 'rayas fucsia', m: 3.9, reparto: { 'SHB-RAYROS': 1 } },
    { tela: 'rayas celestes', m: 2.8, reparto: { 'SHB-RAYCEL': 1 } },
    { tela: 'rayas violetas y rosas', m: 3.75, reparto: { 'SHB-RAYVIO': 1 } },
    { tela: 'cuadrillé rojo', m: 3.8, reparto: { 'SHB-CUADRJ': 1 } },
  ] },
  { codigo: 'R-0072', subl: null, telas: [   // muselina Levi Textil: lo que faltaba (lista de Bruno 3-nov ≈29,5 m) + forros DUA
    { tela: 'muselina', m: 33, reparto: { 'SHB-RAYROS': 12.1 * 10 / 36 / 33, 'SHB-RAYCEL': 12.1 * 6 / 36 / 33, 'SHB-RAYVIO': 12.1 * 10 / 36 / 33, 'SHB-CUADRJ': 12.1 * 10 / 36 / 33,
      FLONAR: 5.4 / 33, CAMROS: 5.3 / 33, FLOVIO: 4.1 / 33, FLOVIT: 0.9 / 33, CUARVT: 1.7 / 33, LUNRCH: 1.75 / 33, CUADRD: 1.75 / 33 } },
  ] },
];

const sku = (c: string) => c.startsWith('SHB-') ? `ZAT-${c}-001` : `ZAT-BIK-${c}-001`;

// 🔁 v2 (Bruno 21-nov: «un mismo producto con un costo distinto» ⛔): BOLSA ÚNICA repartida por
// MODELO. Toda la lycra sublimada (R-0064/65/70/71) + todo el sublimado (2/3 a $2.700 × 85 m reales,
// 4/5 = $267.400) se reparten por unidades × coeficiente del modelo; la muselina (R-0072) igual,
// con su propio coeficiente. ⇒ mismo modelo = mismo costo, sea cual sea el color.
// Coeficientes (m por unidad): SERENA = 0,130 piezas (tizada FLONAR sola 1,30 × 10) + 0,1085 ribete ·
// MADDIE bikini = 0,245 (ficha TAYRA 9,81 m / 40) · corpiño MADDIE suelto (tizada SERENA) ≈ 0,092 ·
// ídem + bombacha TAYRA ≈ 0,19 · REBECCA ≈ 0,41 (dos telas) · short 0,334 (1,67 / 5).
const MODELO: Record<string, { n: string; lycra: number; mus: number; dije: boolean }> = {
  SERENA:  { n: 'SERENA', lycra: 0.2385, mus: 0.108, dije: true },
  MADDIE:  { n: 'MADDIE', lycra: 0.245, mus: 0.106, dije: true },
  CORPINO: { n: 'MADDIE corpiño suelto', lycra: 0.092, mus: 0.053, dije: false },
  MADDIEN: { n: 'MADDIE (tizada SERENA)', lycra: 0.19, mus: 0.106, dije: true },
  REBECCA: { n: 'REBECCA', lycra: 0.41, mus: 0.2, dije: true },
  SHORT:   { n: 'short', lycra: 0.334, mus: 0.334, dije: false },
};
const OPS: Record<string, keyof typeof MODELO> = {
  CUADAM: 'SERENA', CUADRS: 'SERENA', CUADRV: 'SERENA', FLOVIO: 'SERENA', FLONAR: 'SERENA',
  CAMROS: 'MADDIE', CUAAMT: 'CORPINO', CUARST: 'CORPINO', CUARVT: 'MADDIEN', FLOVIT: 'MADDIEN',
  LUNRCH: 'REBECCA', CUADRD: 'REBECCA',
  'SHB-RAYROS': 'SHORT', 'SHB-RAYCEL': 'SHORT', 'SHB-RAYVIO': 'SHORT', 'SHB-CUADRJ': 'SHORT',
};

async function main() {
  const aplicar = process.argv.includes('--aplicar');
  const rollos = await prisma.rollo.findMany({ where: { codigo: { in: ROLLOS.map((r) => r.codigo) } }, include: { insumo: true } });
  const R = new Map(rollos.map((r) => [r.codigo, r]));
  const dije = await prisma.etiquetaCatalogo.findFirstOrThrow({ where: { nombre: 'Dije bikini', activo: true } });
  const saten = await prisma.etiquetaCatalogo.findFirstOrThrow({ where: { nombre: 'Etiqueta Satén Zattia 30x70mm S', activo: true } });

  const LYCRA = ROLLOS.filter((r) => r.subl);
  const mReal = (r: Rollo) => r.telas.reduce((s, t) => s + t.m, 0);
  const m23 = LYCRA.filter((r) => r.subl === '23').reduce((s, r) => s + mReal(r), 0);
  const m45 = LYCRA.filter((r) => r.subl === '45').reduce((s, r) => s + mReal(r), 0);
  const sublPool = m23 * SUBL_23_PM + SUBL_45_TOTAL;
  const mPool = m23 + m45;

  const ops = await Promise.all(Object.keys(OPS).map((c) => prisma.ordenProduccion.findUniqueOrThrow({ where: { sku: sku(c) }, include: { cortesPorTalle: true } }).then((op) => ({ c, op }))));
  const units = (op: (typeof ops)[number]['op']) => op.cantidadCortada ?? op.cantidad;
  const sumL = ops.reduce((s, { c, op }) => s + units(op) * MODELO[OPS[c]].lycra, 0);
  const sumM = ops.reduce((s, { c, op }) => s + units(op) * MODELO[OPS[c]].mus, 0);

  const filas: string[] = [];
  const porModelo = new Map<string, string>();
  const totKg = new Map<string, number>();
  for (const { c, op } of ops) {
    if (op.fichaCorteCargada) { filas.push(`${c}: YA tiene ficha, se saltea`); continue; }
    const md = MODELO[OPS[c]];
    const n = units(op);
    const shL = n * md.lycra / sumL, shM = n * md.mus / sumM;
    const fd = (op.fichaCorteData ?? {}) as Record<string, unknown>;
    const talles: Record<string, number> = fd.talles
      ? Object.fromEntries(Object.entries(fd.talles as Record<string, string>).map(([k, v]) => [k, Number(v)]))
      : Object.fromEntries(op.cortesPorTalle.map((t) => [t.talle, t.cantidad]));
    if (Object.values(talles).reduce((s, v) => s + v, 0) !== n) throw new Error(`${c}: talles ≠ cortadas`);
    const cons = [...LYCRA.map((r) => [r.codigo, Number(R.get(r.codigo)!.pesoActual) * shL] as const), ['R-0072', Number(R.get('R-0072')!.pesoActual) * shM] as const];
    const consumoRollos = cons.map(([cod, kg]) => ({ rolloId: R.get(cod)!.id, metrosUsados: +(kg * Number(R.get(cod)!.insumo.rinde)).toFixed(4) }));
    const tela = cons.reduce((s, [cod, kg]) => s + kg * Number(R.get(cod)!.costoUnitario), 0);
    const subl = sublPool * shL;
    const corte = Number(op.costoCorte);
    const avios = md.dije ? [{ etiquetaId: saten.id, cantidad: 1 }, { etiquetaId: dije.id, cantidad: 1 }] : [{ etiquetaId: saten.id, cantidad: 1 }];
    for (const [cod, kg] of cons) totKg.set(cod, (totKg.get(cod) ?? 0) + kg);
    porModelo.set(md.n, `${md.n.padEnd(24)} tela $${(tela / n).toFixed(0).padStart(5)} · subl $${(subl / n).toFixed(0).padStart(5)} · tela+subl $${((tela + subl) / n).toFixed(0).padStart(5)}/u`);
    filas.push(`${c.padEnd(11)} ${String(n).padStart(3)} u · ${md.n.padEnd(24)} · tela+subl $${((tela + subl) / n).toFixed(0)}/u · corte $${(corte / n).toFixed(0)}/u · total OP $${(tela + subl + corte).toFixed(0)}`);

    if (!aplicar) continue;
    await prisma.$transaction(async (tx) => {
      await tx.cortePorTalle.deleteMany({ where: { ordenId: op.id } });   // los TAY-NYA ya los tenían: la función los vuelve a crear
      await registrarCorteOrden(tx, op.id, {
        consumoRollos,
        cortesPorTalle: Object.entries(talles).map(([talle, cantidad]) => ({ talle, cantidad })),
        avios,
        cortadorId: op.cortadorId ?? undefined,
        costoCorte: corte,
        metrosSublimados: +(mPool * shL).toFixed(2),
        fichaData: { ...fd, talles: Object.fromEntries(Object.entries(talles).map(([k, v]) => [k, String(v)])),
          tizadas: [
            { id: 't1', modo: 'manual', nombre: `lycra sublimada (bolsa por modelo: ${md.n}, ${md.lycra} m/u)`, metros: (mPool * shL).toFixed(2), unidades: String(n), sublima: true, metrosSublimados: (mPool * shL).toFixed(2) },
            { id: 't2', modo: 'manual', nombre: `muselina (bolsa por modelo, ${md.mus} m/u)`, metros: (33 * shM).toFixed(2), unidades: String(n) },
          ],
          avios: avios.map((x) => ({ etiquetaId: x.etiquetaId, cantidad: x.cantidad, nombre: x.etiquetaId === dije.id ? dije.nombre : saten.nombre })),
          cargaFicha: 'Claude 21-nov-2026 (prisma/fichas-bikinis-21nov.ts v2): bolsa única repartida por modelo' },
        notas: `Ficha 21-nov (script v2): costo ESTÁNDAR por modelo — R-0064/65/70/71 + sublimado (2/3 $2.700/m, 4/5 $267.400) + muselina R-0072 en una bolsa, repartida por unidades × consumo del modelo.`,
        fechaCorte: op.fechaCorte ? op.fechaCorte.toISOString().slice(0, 10) : undefined,
      }, USUARIO as never);
      const o = await tx.ordenProduccion.findUniqueOrThrow({ where: { id: op.id } });
      await tx.ordenProduccion.update({ where: { id: op.id }, data: {
        costoSublimacion: new Prisma.Decimal(subl.toFixed(2)),
        costoTotal: new Prisma.Decimal(Number(o.costoTela) + Number(o.costoCorte) + subl),
      } });
    }, { timeout: 60000 });
  }
  console.log([...porModelo.values()].join('\n'));
  console.log('\n' + filas.join('\n'));
  console.log(`\nbolsa: lycra ${mPool.toFixed(2)} m reales (${m23} subl. 2/3 + ${m45.toFixed(2)} subl. 4/5) · sublimado $${sublPool.toFixed(0)}`);
  console.log('kg por rollo (a consumir / hay):', [...totKg.entries()].map(([cod, kg]) => `${cod} ${kg.toFixed(3)}/${Number(R.get(cod)!.pesoActual).toFixed(3)}`).join(' · '));
  if (!aplicar) { console.log('\n(ensayo: no se escribió nada; correr con --aplicar)'); return; }
  const rel = await prisma.ordenProduccion.findMany({ where: { sku: { in: Object.keys(OPS).map(sku) } }, select: { sku: true, fichaCorteCargada: true, costoTotal: true, cantidadCortada: true } });
  console.log('\nreleído:', rel.map((o) => `${o.sku!.replace('ZAT-', '')} ${o.fichaCorteCargada ? '✓' : '✗'} $${(Number(o.costoTotal) / (o.cantidadCortada || 1)).toFixed(0)}/u`).join(' · '));
  const rr = await prisma.rollo.findMany({ where: { codigo: { in: ROLLOS.map((r) => r.codigo) } } });
  console.log('rollos:', rr.map((r) => `${r.codigo} ${Number(r.pesoActual).toFixed(3)} kg ${r.estado}`).join(' · '));
}
main().finally(() => prisma.$disconnect());
