// Geometral de los 4 corpiños TAYRA de la tizada NYA (TAY-NYA → MADDIE), 6-nov-2026.
// Bruno pasó la lámina «BIKINI TAY-NYA» (4 bikinis); recortada en 4 en
// ~/Documents/bikinis-2027/img/TAYNYA-<abrev>.png. Hasta hoy las 4 órdenes tenían geometralUrl null
// y su lote también ⇒ el tablero no mostraba dibujo.
//
//   npx tsx --env-file=.env prisma/geometral-taynya-6nov.ts            # muestra el plan
//   npx tsx --env-file=.env prisma/geometral-taynya-6nov.ts --aplicar  # sube a Blob y escribe
//
// ⚠️ Se planta si alguna orden ya tiene geometral (⛔ pisa uno cargado a mano) o si la descripción
// no es la esperada (⛔ un SKU cruzado le pone el dibujo a otra tela). Necesita BLOB_READ_WRITE_TOKEN.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { put } from '@vercel/blob';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Falta DATABASE_URL');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const APLICAR = process.argv.includes('--aplicar');
const IMG = `${homedir()}/Documents/bikinis-2027/img`;

const ORDENES = [
  { abrev: 'FLOVIT', tela: 'Flores violetas' },
  { abrev: 'CUARVT', tela: 'Cuadrillé rosa y verde' },
  { abrev: 'CUARST', tela: 'Cuadrillé rosa' },
  { abrev: 'CUAAMT', tela: 'Cuadrillé amarillo' },
];
const sku = (a: string) => `ZAT-BIK-${a}-001`;

async function main() {
  console.log(`Base: ${url!.replace(/:[^:@/]+@/, ':***@').replace(/\?.*/, '')}`);
  console.log(APLICAR ? '▶ APLICANDO' : '◻ SÓLO PLAN (agregá --aplicar para escribir)');
  if (APLICAR && !process.env.BLOB_READ_WRITE_TOKEN) throw new Error('Falta BLOB_READ_WRITE_TOKEN: no escribo nada');

  for (const o of ORDENES) {
    const op = await prisma.ordenProduccion.findUnique({ where: { sku: sku(o.abrev) }, select: { descripcion: true, geometralUrl: true } });
    if (!op) throw new Error(`No existe ${sku(o.abrev)}`);
    if (!op.descripcion?.includes('TAYRA') || !op.descripcion.includes(o.tela)) throw new Error(`${sku(o.abrev)} es «${op.descripcion}», esperaba TAYRA · ${o.tela}`);
    if (op.geometralUrl) throw new Error(`${sku(o.abrev)} ya tiene geometral (${op.geometralUrl}): no lo piso`);
    readFileSync(`${IMG}/TAYNYA-${o.abrev}.png`);
    console.log(`  ${sku(o.abrev)}  ${op.descripcion}  ← TAYNYA-${o.abrev}.png`);
  }
  if (!APLICAR) return;

  // Se sube todo ANTES de escribir: si falla un upload, la base queda como estaba.
  const urls = new Map<string, string>();
  for (const o of ORDENES) {
    const { url: u } = await put(`geometrales/bikinis-2027/TAYNYA-${o.abrev}.png`, readFileSync(`${IMG}/TAYNYA-${o.abrev}.png`),
      { access: 'public', addRandomSuffix: true, contentType: 'image/png' });
    urls.set(o.abrev, u);
  }
  await prisma.$transaction(ORDENES.map((o) =>
    prisma.ordenProduccion.update({ where: { sku: sku(o.abrev) }, data: { geometralUrl: urls.get(o.abrev)! } })));

  // Releer lo escrito.
  for (const o of ORDENES) {
    const op = await prisma.ordenProduccion.findUnique({ where: { sku: sku(o.abrev) }, select: { geometralUrl: true } });
    const ok = op?.geometralUrl === urls.get(o.abrev) && (await fetch(op!.geometralUrl!)).ok;
    console.log(`  ${ok ? '✅' : '❌'} ${sku(o.abrev)}  ${op?.geometralUrl}`);
  }
}

main().finally(() => prisma.$disconnect());
