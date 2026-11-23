// Ajuste 5 (Bruno 23-nov): «sólo tiene reguladores y se pasa la tira por el regulador» ⇒ el «pasaje de tiras $300»
// de las MADDIE (TAYRA, sin reguladores) SALE. Se suma $400 por prenda de TERMINACIÓN (limpieza + etiquetado +
// colocar protector): ⛔ está en los minutos medidos (la tablet mide costura; la limpieza quedó como gasto general).
//   npx tsx --env-file=.env prisma/escandallos-bikinis-terminacion-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { calcular, parseDatos } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';
const aplicar = process.argv.includes('--aplicar');
async function main() {
  const cm = await calcularCostoMinuto();
  const es = await p.escandallo.findMany({ where: { nombre: { contains: '— Verano 2027 (escandallo del modelo)' } }, orderBy: { nombre: 'asc' } });
  if (es.length !== 9) throw new Error(`esperaba 9, hay ${es.length}`);
  const ups: { id: string; datos: string }[] = [];
  for (const e of es) {
    const d = parseDatos(e.datos); const antes = calcular(d, cm, d).costoTotal;
    d.varios = d.varios.filter((x) => !/^Pasaje de tiras \(afuera|^Terminación/.test(x.nombre));
    d.varios.push({ nombre: 'Terminación: limpieza + etiquetado + protector', cantidad: 1, costoUnitario: 400 });
    const despues = calcular(d, cm, d).costoTotal;
    console.log(`${e.nombreComercial!.padEnd(36)} ${Math.round(antes).toLocaleString('es-AR').padStart(7)} → ${Math.round(despues).toLocaleString('es-AR').padStart(7)}`);
    ups.push({ id: e.id, datos: JSON.stringify(d) });
  }
  if (!aplicar) { console.log('ENSAYO'); return; }
  for (const u of ups) await p.escandallo.update({ where: { id: u.id }, data: { datos: u.datos } });
  console.log(`APLICADO: ${ups.length}`);
}
main().finally(() => p.$disconnect());
