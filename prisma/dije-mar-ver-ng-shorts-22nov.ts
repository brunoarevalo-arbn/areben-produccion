// Dije (Bruno 22-nov): «no viene MAR ni VER, y el resto lo tienen todos, incluso los shorts».
// Verificado el 22-nov: sobraba en MAR/VER y faltaba en NG y los 4 shorts. Ninguna descontó avíos todavía.
//   npx tsx --env-file=.env prisma/dije-mar-ver-ng-shorts-22nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/dije-mar-ver-ng-shorts-22nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const SACAR = ['ZAT-BIK-MAR-001', 'ZAT-BIK-VER-001'];
const PONER = ['ZAT-BIK-NG-001', 'ZAT-SHB-RAYVIO-001', 'ZAT-SHB-RAYCEL-001', 'ZAT-SHB-RAYROS-001', 'ZAT-SHB-CUADRJ-001'];

async function main() {
  const dije = await p.etiquetaCatalogo.findFirstOrThrow({ where: { nombre: 'Dije bikini' } });
  const ops = await p.ordenProduccion.findMany({ where: { sku: { in: [...SACAR, ...PONER] } }, include: { avios: true } });
  if (ops.length !== 7) throw new Error(`esperaba 7 OP, hay ${ops.length}`);
  if (ops.some((o) => o.aviosDescontados)) throw new Error('alguna ya descontó avíos');
  for (const o of ops) {
    const tiene = o.avios.some((a) => a.etiquetaId === dije.id);
    if (SACAR.includes(o.sku!) !== tiene) throw new Error(`${o.sku}: el estado cambió (tiene dije: ${tiene})`);
    console.log(`${o.sku}: ${SACAR.includes(o.sku!) ? 'SACAR' : 'PONER'} dije`);
  }
  if (!aplicar) { console.log('ENSAYO: nada escrito. Repetir con --aplicar.'); return; }

  const id = (s: string) => ops.find((o) => o.sku === s)!.id;
  await p.$transaction([
    p.ordenAvio.deleteMany({ where: { etiquetaId: dije.id, ordenId: { in: SACAR.map(id) } } }),
    p.ordenAvio.createMany({ data: PONER.map((s) => ({ ordenId: id(s), etiquetaId: dije.id, cantidad: 1, origen: 'corte' })) }),
  ]);
  const r = await p.ordenAvio.findMany({ where: { etiquetaId: dije.id, ordenId: { in: ops.map((o) => o.id) } } });
  console.log('APLICADO. Releído — con dije:', r.map((x) => ops.find((o) => o.id === x.ordenId)!.sku).sort().join(', '));
}
main().finally(() => p.$disconnect());
