// Libres de la tablet que dicen en el detalle de qué OP son (análisis 19-nov, Bruno «vamos con los minutos» 22-nov):
//  · CUAAMT (corpiños MADDIE Honey, sólo corpiño) ← «Tayra cuadrillé amarillo / corpiños» 16 y 17-nov, 6 registros, 142,08 min
//  · VER ← «Zat_bik_ ver_001 lote 1» 13-nov, 127,7 min (VER ⛔ tiene lotes ⇒ sin lote; sin pieza ⇒ mitad y mitad)
//  · STU-BER-NG ← «Bermudas negras» 17-nov, 18,68 min
// Sólo se les pone el SKU (y la pieza en CUAAMT): horarios y minutos ⛔ se tocan.
//   npx tsx --env-file=.env prisma/libres-claros-22nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/libres-claros-22nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const NOTA = ' · [SKU asignado 22-nov por el detalle de la costurera (Bruno)]';
const ASIG: { sku: string; parte: string | null; ids: string[]; total: number }[] = [
  { sku: 'ZAT-BIK-CUAAMT-001', parte: 'Corpiño', total: 142.08, ids: [
    'cmwjbpuvc000408l8ah57by5r', 'cmwjckici000008jpz04paml9', 'cmwjcxkh8000007l3plwhferm',
    'cmwkp9gnf000008icg1v2crn2', 'cmwkq4z98000007jqyn65c94w', 'cmwks55oh000008lbpl501jsf'] },
  { sku: 'ZAT-BIK-VER-001', parte: null, total: 127.7, ids: ['cmweyr2zr000108lbz6m0xfta'] },
  { sku: 'STU-BER-NG-001', parte: null, total: 18.68, ids: ['cmwkudl4p000008ia47tgsltj'] },
];

async function main() {
  for (const a of ASIG) {
    const o = await p.ordenProduccion.findFirst({ where: { sku: a.sku } });
    if (!o || o.estado !== 'COSTURA') throw new Error(`${a.sku}: no está en costura`);
    const rs = await p.tiemposProduccion.findMany({ where: { id: { in: a.ids } } });
    if (rs.length !== a.ids.length) throw new Error(`${a.sku}: faltan registros`);
    if (rs.some((r) => r.sku)) throw new Error(`${a.sku}: algún registro ya tiene SKU`);
    const tot = Math.round(rs.reduce((s, r) => s + r.minutosNetos, 0) * 100) / 100;
    if (Math.abs(tot - a.total) > 0.05) throw new Error(`${a.sku}: el total cambió (${tot})`);
    console.log(`${a.sku} ← ${rs.length} registros, ${tot} min${a.parte ? ` (${a.parte})` : ''}`);
  }
  if (!aplicar) { console.log('ENSAYO: nada escrito. Repetir con --aplicar.'); return; }

  // el detalle de la costurera se conserva: la nota va al final
  const todos = await p.tiemposProduccion.findMany({ where: { id: { in: ASIG.flatMap((a) => a.ids) } } });
  await p.$transaction(ASIG.flatMap((a) => a.ids.map((id) => p.tiemposProduccion.update({
    where: { id, sku: null },
    data: { sku: a.sku, parte: a.parte, detalle: (todos.find((r) => r.id === id)!.detalle ?? '') + NOTA },
  }))));
  const t = await p.tiemposProduccion.groupBy({ by: ['sku', 'parte'], where: { id: { in: ASIG.flatMap((a) => a.ids) } }, _sum: { minutosNetos: true } });
  console.log('APLICADO. Releído:'); for (const x of t) console.log(`  ${x.sku} ${x.parte ?? '—'} ${Math.round((x._sum.minutosNetos ?? 0) * 100) / 100}`);
}
main().finally(() => p.$disconnect());
