// Ajuste 4 (Bruno 23-nov): el finish afuera es SÓLO pasar la tira por los REGULADORES, $250 cada DOS = $125 c/u.
// Las argollitas ⛔ suman pasaje: las pone la costurera en la recta (atracado) ⇒ ya están en el tiempo medido.
// El MATERIAL de las argollitas sigue (Polibot $36,18).
//   npx tsx --env-file=.env prisma/escandallos-bikinis-finish-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { calcular, parseDatos } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';
const aplicar = process.argv.includes('--aplicar');
const POR_REG = 125;
async function main() {
  const cm = await calcularCostoMinuto();
  const es = await p.escandallo.findMany({ where: { nombre: { contains: '— Verano 2027 (escandallo del modelo)' } } });
  const ups: { id: string; datos: string }[] = [];
  for (const e of es) {
    const d = parseDatos(e.datos);
    const reg = d.varios.find((x) => x.nombre.startsWith('Regulador 10 mm'))?.cantidad ?? 0;
    if (!reg) continue;
    const antes = calcular(d, cm, d).costoTotal;
    d.varios = d.varios.filter((x) => !/\(afuera, finish/.test(x.nombre));
    d.varios.push({ nombre: `Pasaje de tira por ${reg} reguladores (afuera, finish, $250 cada 2; argollitas en la recta)`, cantidad: reg, costoUnitario: POR_REG });
    const despues = calcular(d, cm, d).costoTotal;
    console.log(`${e.nombreComercial!.padEnd(34)} ${reg} reg  ${Math.round(antes)} → ${Math.round(despues)}`);
    ups.push({ id: e.id, datos: JSON.stringify(d) });
  }
  if (!aplicar) { console.log('ENSAYO'); return; }
  for (const u of ups) await p.escandallo.update({ where: { id: u.id }, data: { datos: u.datos } });
  console.log(`APLICADO: ${ups.length}`);
}
main().finally(() => p.$disconnect());
