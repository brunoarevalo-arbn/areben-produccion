// ESCANDALLOS bikinis + shorts 2027, UNO POR MODELO (Bruno 23-nov: «vamos armando, incluso shorts; luego ajustamos»).
// Regla: mismo modelo = mismo costo (Bruno 21-nov). Fuentes:
//  · tela / sublimado / corte: las fichas de corte ESTÁNDAR de las OP (prisma/fichas-bikinis-estandar-21nov.ts).
//    JULIET: estándar 0,278 lycra + 0,153 muselina (sus 4 OP siguen con la ficha vieja «rollo entero», ±2%).
//  · avíos: dije $756 (bombacha; MAR/VER ⛔ llevan) + satén $11,07 por pieza.
//  · minutos: PONDERADO por modelo (Bruno 22-nov) = Σ min ÷ unidades que pasaron por el paso: lo cosido por lote ÷
//    las del lote, lo cosido sin lote ÷ lo cortado; el Lote 2 sin coser ⛔ divide (si no, subcostea). Medido 23-nov.
//  · protector $100, bolsa $700, finish afuera (MADDIE pasaje de tiras $300 · JULIET 4 reguladores $500):
//    Bruno 21-oct / costos-11nov. Desarrollo 10% + fallas 5% (márgenes de siempre).
//  ⛔ sin moldería (¿ya está en el 10% de desarrollo? abierto desde el 11-nov) ⛔ sin línea del viaje (aparte).
//   npx tsx --env-file=.env prisma/escandallos-bikinis-modelo-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { calcular, DATOS_VERSION, MEDIDAS_LAVADO_EMPTY, TELA_EMPTY, type DatosEscandallo } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';

const aplicar = process.argv.includes('--aplicar');
const DIJE = 756, SATEN = 11.07;
type V = { nombre: string; cantidad: number; costoUnitario: number };
const PROT: V = { nombre: 'Protector higiénico (bombacha)', cantidad: 1, costoUnitario: 100 };
const BOLSA: V = { nombre: 'Bolsa', cantidad: 1, costoUnitario: 700 };
const FIN_MADDIE: V = { nombre: 'Pasaje de tiras (afuera, finish)', cantidad: 1, costoUnitario: 300 };
const FIN_JULIET: V = { nombre: '4 reguladores (afuera, finish)', cantidad: 1, costoUnitario: 500 };

type Mod = { nombre: string; tipo: string; ops: string; tela: number; subl: number; corte: number; avios: number; min: number; varios: V[]; nota: string };
const MODELOS: Mod[] = [
  { nombre: 'MADDIE estampada', tipo: 'bikini', ops: 'LUNCEL, LUNCH, RAYCEL, RAYVIO, CUADRJ, CAMROS, CUARVT, FLOVIT',
    tela: 1686, subl: 698, corte: 450, avios: DIJE + 2 * SATEN, min: 19.17, varios: [PROT, BOLSA, FIN_MADDIE],
    nota: 'tela 0,245 lycra + 0,106 muselina (estándar MADDIE; CUARVT/FLOVIT salieron de la tizada SERENA a 0,19 y en su OP cuestan menos). Min 19,17 = ponderado de las 8 OP (MADDIE 19,6 sobre 280 + CUARVT 16,2 / FLOVIT 19,1 suponiendo las 60 terminadas — falta que Marisol confirme).' },
  { nombre: 'MADDIE lisa (Olive, Choco)', tipo: 'bikini', ops: 'MAR, VER',
    tela: 2988, subl: 0, corte: 500, avios: 2 * SATEN, min: 23.51, varios: [PROT, BOLSA, FIN_MADDIE],
    nota: 'lycra lisa Goldie (ficha de la OP), sin sublimado, SIN dije (Bruno 22-nov). Min 23,51: MAR 22,7 / VER 24,7, terminadas enteras (las primeras: incluye aprendizaje).' },
  { nombre: 'MADDIE corpiño suelto (Honey, Gum)', tipo: 'bikini', ops: 'CUAAMT, CUARST',
    tela: 679, subl: 262, corte: 450, avios: SATEN, min: 7.33, varios: [FIN_MADDIE],
    nota: 'sólo corpiño (0,092 lycra + 0,053 muselina). ❓ bolsa: ¿se vende suelto con bolsa propia? (hoy sin bolsa ni protector). Corte $450/u sin cortador.' },
  { nombre: 'JULIET estampada', tipo: 'bikini', ops: 'CUADNG, LUNAMA, RAYAZ, RAYROS',
    tela: 2026, subl: 792, corte: 450, avios: DIJE + 2 * SATEN, min: 28.49, varios: [PROT, BOLSA, FIN_JULIET],
    nota: 'estándar 0,278 lycra + 0,153 muselina ($2.818; las 4 OP con ficha vieja dan $2.750–2.867). Min 28,49 ponderado (27,1–29,9).' },
  { nombre: 'JULIET Lace', tipo: 'bikini', ops: 'NG',
    tela: 3037, subl: 0, corte: 650, avios: DIJE + 2 * SATEN, min: 32.33, varios: [PROT, BOLSA, FIN_JULIET],
    nota: 'lycra + ribete + encaje (ficha de la OP), corte $650. Min 32,33 = Lote 1 (42 u); el Lote 2 no divide.' },
  { nombre: 'SERENA', tipo: 'bikini', ops: 'CUADAM, CUADRS, CUADRV, FLONAR, FLOVIO',
    tela: 1804, subl: 757, corte: 450, avios: DIJE + 2 * SATEN, min: 23.77, varios: [PROT, BOLSA],
    nota: 'estándar 0,130 + ribete 0,1085 × 1,25 + 0,108 muselina. Min 23,77 ponderado (19,7–30,1; CUADRV alta: descosidos y muestras del 12-nov). ❓ finish afuera: ¿tiene?' },
  { nombre: 'REBECCA estampada (Cocoa, Vichy)', tipo: 'bikini', ops: 'LUNRCH, CUADRD',
    tela: 3051, subl: 1248, corte: 600, avios: DIJE + 2 * SATEN, min: 48.13, varios: [PROT, BOLSA, FIN_MADDIE],
    nota: 'estándar ≈0,41 + 0,028 de tira + 0,2 muselina (ESTIMADO, no medido). Corte $600. Min 48,13 ponderado (45,4 / 50,8). ❓ finish $300 supuesto como la MADDIE.' },
  { nombre: 'REBECCA Leopard', tipo: 'bikini', ops: 'PRINT',
    tela: 5051, subl: 0, corte: 600, avios: DIJE + 2 * SATEN, min: 51.76, varios: [PROT, BOLSA, FIN_MADDIE],
    nota: 'tela lisa Goldie estampada leopardo ($9.954/m), sin sublimado. Min 51,76 = 1.760 / 34 cortadas (⚠️ la OP dice cantidad 1). ❓ finish $300 supuesto.' },
  { nombre: 'Short de baño', tipo: 'short', ops: 'SHB-RAYVIO, SHB-RAYCEL, SHB-RAYROS, SHB-CUADRJ',
    tela: 3286, subl: 1128, corte: 450, avios: DIJE + SATEN, min: 13.51, varios: [BOLSA],
    nota: 'tela = TODO lo sublimado para shorts ÷ 36 (los retazos van al short, Bruno) + muselina 0,334. Corte $450 (Bruno 21-nov, ⛔ validado). Min 13,51 (remallado + collareta, 36 cortados). ❓ los 5 que faltan y los 3 fallados (Bruno consulta el 24-nov). ❓ bolsa / protector.' },
];

async function main() {
  const cm = await calcularCostoMinuto();
  const mg = { margenDesarrollo: 10, margenFallas: 5 };
  const filas = MODELOS.map((m) => {
    const datos: DatosEscandallo = {
      version: DATOS_VERSION, telas: [{ ...TELA_EMPTY }], costoCorte: m.corte, costoTizada: 0, costoLavadero: 0,
      tiempoConfeccion: m.min, varios: m.varios,
      avios: { etiquetaPrincipal: 0, etiquetaComposicion: 0, etiquetaPrincipalId: null, etiquetaComposicionId: null, bolsaPolipropileno: 0, tiempoEmbolsado: 0, extras: [] } as never,
      medidasPreLavado: { ...MEDIDAS_LAVADO_EMPTY }, medidasPostLavado: { ...MEDIDAS_LAVADO_EMPTY },
      ...mg, costoTelaFicha: m.tela, costoCorteFicha: m.corte, costoAviosFicha: m.avios, costoSublimacionFicha: m.subl,
    };
    const c = calcular(datos, cm, mg);
    return { m, datos, c };
  });
  const $ = (x: number) => Math.round(x).toLocaleString('es-AR').padStart(7);
  console.log(`costoMinuto $${cm.toFixed(2)}\n${'modelo'.padEnd(36)}   tela+subl  corte  avíos     MO  varios   base   TOTAL`);
  for (const { m, c } of filas) console.log(`${m.nombre.padEnd(36)} ${$(m.tela + m.subl)} ${$(m.corte)} ${$(c.costoAvios)} ${$(c.costoMO)} ${$(c.costoVarios)} ${$(c.costoBase)} ${$(c.costoTotal)}`);
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }
  for (const { m, datos } of filas) {
    const nombre = `${m.nombre} — Verano 2027 (escandallo del modelo)`;
    if (await p.escandallo.findFirst({ where: { nombre } })) throw new Error(`ya existe: ${nombre}`);
    await p.escandallo.create({ data: { nombre, nombreComercial: m.nombre, sku: null, marca: 'Zattia', tipoPrenda: m.tipo,
      notas: `Armado 23-nov-2026 (prisma/escandallos-bikinis-modelo-23nov.ts), SIN CERRAR: «luego vemos si ajustamos» (Bruno). OP: ${m.ops}. ${m.nota}`,
      datos: JSON.stringify(datos) } });
  }
  console.log(`APLICADO: ${filas.length} escandallos creados.`);
}
main().finally(() => p.$disconnect());
