// Bruno 23-nov: «borrá los viejos, ahora nos basamos en los nuevos» ⇒ los 5 escandallos por color de la MADDIE
// estampada (21-oct, $9.086, 20,36 min) se borran; queda «MADDIE estampada — Verano 2027 (escandallo del modelo)».
// Guarda un respaldo JSON de lo borrado en prisma/respaldo-escandallos-maddie-21oct.json.
//   npx tsx --env-file=.env prisma/borrar-escandallos-viejos-maddie-23nov.ts [--aplicar]
import { writeFileSync } from 'node:fs';
import { prisma as p } from '../lib/prisma';
const aplicar = process.argv.includes('--aplicar');
const IDS = ['cmvig96wt00019ewaqzms11iy', 'cmvig96sg00009ewar24q5p88', 'cmvig975f00039ewaji2thhgh', 'cmvig971300029ewaeev9wka2', 'cmubaznqp00005fwak7f2gx11'];
async function main() {
  const es = await p.escandallo.findMany({ where: { id: { in: IDS } } });
  if (es.length !== 5) throw new Error(`esperaba 5, hay ${es.length}`);
  const refs = await p.corridaMuestra.count({ where: { escandalloId: { in: IDS } } });
  for (const e of es) console.log(e.id, e.sku, e.nombre.slice(0, 70));
  console.log('corridas que los usan:', refs);
  if (refs) throw new Error('hay corridas que los referencian');
  if (!aplicar) { console.log('ENSAYO'); return; }
  writeFileSync('prisma/respaldo-escandallos-maddie-21oct.json', JSON.stringify(es, null, 1));
  const r = await p.escandallo.deleteMany({ where: { id: { in: IDS } } });
  console.log(`BORRADOS: ${r.count} · respaldo en prisma/respaldo-escandallos-maddie-21oct.json · quedan del modelo: ${await p.escandallo.count({ where: { nombre: { contains: 'escandallo del modelo' } } })}`);
}
main().finally(() => p.$disconnect());
