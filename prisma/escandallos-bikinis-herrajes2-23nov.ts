// Ajuste 3 (23-nov): cantidades de la DISEÑADORA (vía Bruno): TAYRA (MADDIE) nada · AYLA (JULIET y Lace) 2 reguladores
// + 2 argollitas · DUA (REBECCA) 4 + 4 · NYA (SERENA) 4 + 4. Reemplaza lo contado en los geometrales.
// Finish afuera = $125 POR PIEZA (regulador o argollita): los $500 de la AYLA (Bruno 21-oct) eran sus 4 piezas.
// Material: Polibot 22-oct, regulador $35,05 · argolla $36,18.
//   npx tsx --env-file=.env prisma/escandallos-bikinis-herrajes2-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { calcular, parseDatos } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';
const aplicar = process.argv.includes('--aplicar');
const REG = 35.05, ARG = 36.18, PASAJE = 125;
const CANT: Record<string, [number, number]> = {
  'JULIET estampada': [2, 2], 'JULIET Lace': [2, 2], SERENA: [4, 4],
  'REBECCA estampada (Cocoa, Vichy)': [4, 4], 'REBECCA Leopard': [4, 4],
};
async function main() {
  const cm = await calcularCostoMinuto();
  const es = await p.escandallo.findMany({ where: { nombre: { contains: '— Verano 2027 (escandallo del modelo)' } } });
  const ups: { id: string; datos: string }[] = [];
  for (const e of es) {
    const c = CANT[e.nombreComercial!]; if (!c) continue;
    const d = parseDatos(e.datos); const antes = calcular(d, cm, d).costoTotal;
    d.varios = d.varios.filter((x) => !/^Regulador 10 mm|^Argolla 10 mm|reguladores \(afuera|argollitas \(afuera/.test(x.nombre));
    d.varios.push({ nombre: `${c[0]} reguladores + ${c[1]} argollitas (afuera, finish, $${PASAJE} c/u)`, cantidad: c[0] + c[1], costoUnitario: PASAJE });
    d.varios.push({ nombre: 'Regulador 10 mm (Polibot)', cantidad: c[0], costoUnitario: REG });
    d.varios.push({ nombre: 'Argolla 10 mm (Polibot)', cantidad: c[1], costoUnitario: ARG });
    const despues = calcular(d, cm, d).costoTotal;
    console.log(`${e.nombreComercial!.padEnd(34)} ${c[0]} reg + ${c[1]} arg  ${Math.round(antes)} → ${Math.round(despues)}   ${d.varios.map((x) => x.nombre.split(' (')[0] + ' ' + x.cantidad + '×' + x.costoUnitario).join(' · ')}`);
    ups.push({ id: e.id, datos: JSON.stringify(d) });
  }
  if (!aplicar) { console.log('ENSAYO'); return; }
  for (const u of ups) await p.escandallo.update({ where: { id: u.id }, data: { datos: u.datos } });
  console.log(`APLICADO: ${ups.length}`);
}
main().finally(() => p.$disconnect());
