// Ajuste 1 de los escandallos por modelo (Bruno 23-nov):
//  · MOLDERÍA como línea aparte = factura $135.000 (11-nov) ÷ cortadas de ese molde (README § 11-nov):
//    MADDIE $30 · JULIET $119 · SERENA $75 · REBECCA $395 · short $833.
//  · FINISH = pasaje de reguladores afuera, $125 c/u (JULIET: 4 = $500, Bruno 21-oct). Contados en los geometrales:
//    JULIET 4 · SERENA 4 (2 breteles + 2 bombacha regulable) · REBECCA 4 · MADDIE ⛔ tiene (sigue pasaje de tiras $300).
//    ❓ argollas (SERENA ~2, REBECCA ~3): ⛔ sumadas hasta que Bruno confirme cuántas y cuánto.
//  · BOLSA: bikini completa SÍ · short SÍ («capaz») · corpiño suelto ⛔ (se vende con la bombacha NYA).
//   npx tsx --env-file=.env prisma/escandallos-bikinis-ajuste1-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { calcular, parseDatos } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';

const aplicar = process.argv.includes('--aplicar');
const MOLD: Record<string, number> = {
  'MADDIE estampada': 30, 'MADDIE lisa (Olive, Choco)': 30, 'MADDIE corpiño suelto (Honey, Gum)': 30,
  'JULIET estampada': 119, 'JULIET Lace': 119, SERENA: 75,
  'REBECCA estampada (Cocoa, Vichy)': 395, 'REBECCA Leopard': 395, 'Short de baño': 833,
};
const FINISH: Record<string, { nombre: string; costoUnitario: number } | null> = {
  SERENA: { nombre: '4 reguladores (afuera, finish)', costoUnitario: 500 },
  'REBECCA estampada (Cocoa, Vichy)': { nombre: '4 reguladores (afuera, finish)', costoUnitario: 500 },
  'REBECCA Leopard': { nombre: '4 reguladores (afuera, finish)', costoUnitario: 500 },
};

async function main() {
  const cm = await calcularCostoMinuto();
  const es = await p.escandallo.findMany({ where: { nombre: { contains: '— Verano 2027 (escandallo del modelo)' } } });
  if (es.length !== 9) throw new Error(`esperaba 9, hay ${es.length}`);
  const ups: { id: string; datos: string }[] = [];
  for (const e of es) {
    const m = e.nombreComercial!;
    const d = parseDatos(e.datos);
    const antes = calcular(d, cm, d).costoTotal;
    let v = d.varios.filter((x) => !/^Moldería/.test(x.nombre));
    const f = FINISH[m];
    if (f) v = v.filter((x) => !/finish/i.test(x.nombre)).concat({ nombre: f.nombre, cantidad: 1, costoUnitario: f.costoUnitario });
    v.push({ nombre: 'Moldería (factura $135.000 ÷ cortadas del molde)', cantidad: 1, costoUnitario: MOLD[m] });
    d.varios = v;
    const despues = calcular(d, cm, d).costoTotal;
    console.log(`${m.padEnd(36)} ${Math.round(antes).toLocaleString('es-AR').padStart(7)} → ${Math.round(despues).toLocaleString('es-AR').padStart(7)}   ${v.map((x) => `${x.nombre.split(' (')[0]} ${x.costoUnitario}`).join(' · ')}`);
    ups.push({ id: e.id, datos: JSON.stringify(d) });
  }
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }
  for (const u of ups) await p.escandallo.update({ where: { id: u.id }, data: { datos: u.datos } });
  console.log(`APLICADO: ${ups.length} escandallos.`);
}
main().finally(() => p.$disconnect());
