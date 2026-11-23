// Ajuste 2 (23-nov): MATERIAL de reguladores y argollas — compra Polibot 22-oct (dashboard, sin IVA, efectivo):
// 1000 reguladores 10 mm $35.050 ($35,05 c/u) + 1000 argollas 10 mm $36.180 ($36,18 c/u).
// Cantidades contadas en los geometrales (❓ Bruno confirma): JULIET 4 reg · SERENA 4 reg + 2 argollas ·
// REBECCA 4 reg + 3 argollas · MADDIE y short ⛔ llevan. El pasaje afuera de las argollas ⛔ está (sólo reguladores).
//   npx tsx --env-file=.env prisma/escandallos-bikinis-herrajes-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { calcular, parseDatos } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';
const aplicar = process.argv.includes('--aplicar');
const REG = 35.05, ARG = 36.18;
const CANT: Record<string, [number, number]> = {
  'JULIET estampada': [4, 0], 'JULIET Lace': [4, 0], SERENA: [4, 2],
  'REBECCA estampada (Cocoa, Vichy)': [4, 3], 'REBECCA Leopard': [4, 3],
};
async function main() {
  const cm = await calcularCostoMinuto();
  const es = await p.escandallo.findMany({ where: { nombre: { contains: '— Verano 2027 (escandallo del modelo)' } } });
  const ups: { id: string; datos: string }[] = [];
  for (const e of es) {
    const c = CANT[e.nombreComercial!]; if (!c) continue;
    const d = parseDatos(e.datos); const antes = calcular(d, cm, d).costoTotal;
    d.varios = d.varios.filter((x) => !/^Regulador 10 mm|^Argolla 10 mm/.test(x.nombre));
    if (c[0]) d.varios.push({ nombre: 'Regulador 10 mm (Polibot)', cantidad: c[0], costoUnitario: REG });
    if (c[1]) d.varios.push({ nombre: 'Argolla 10 mm (Polibot)', cantidad: c[1], costoUnitario: ARG });
    const despues = calcular(d, cm, d).costoTotal;
    console.log(`${e.nombreComercial!.padEnd(34)} ${c[0]} reg + ${c[1]} arg  ${Math.round(antes)} → ${Math.round(despues)}`);
    ups.push({ id: e.id, datos: JSON.stringify(d) });
  }
  if (!aplicar) { console.log('ENSAYO'); return; }
  for (const u of ups) await p.escandallo.update({ where: { id: u.id }, data: { datos: u.datos } });
  console.log(`APLICADO: ${ups.length}`);
}
main().finally(() => p.$disconnect());
