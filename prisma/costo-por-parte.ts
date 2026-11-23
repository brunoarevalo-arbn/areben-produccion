// COSTO POR PARTE (corpiño / bombacha) de un escandallo de bikini — la regla, lista para reusar (Bruno 23-nov-2026:
// «esa proporción dejala lista porque va a servir a futuro»). SÓLO LECTURA: imprime, no escribe nada.
// Gestión (GN / ERP) carga parte por parte; el escandallo es por bikini ⇒ esto lo parte. Corpiño + bombacha = bikini exacto.
//
// La regla:
//   · tela + sublimado + corte  → % de material de la parte (`PartePrenda.porcentajeMaterial`: hoy 49 / 51)
//   · costura (min × costoMinuto) → los minutos que la TABLET marcó de cada parte; «Compartido» / sin parte = mitad y mitad
//   · dije y protector           → bombacha · satén → uno por pieza
//   · reguladores, argollas y su pasaje → la parte donde van (HERRAJES_CORPINO: fracción del corpiño; default mitad)
//   · bolsa, terminación, moldería y el resto de «varios» → mitad y mitad
//   · desarrollo + fallas        → en cadena sobre cada parte, igual que el escandallo
//
//   npx tsx --env-file=.env prisma/costo-por-parte.ts "<nombre del escandallo>" SKU1 SKU2 ...   (SKU = las OP del modelo, para los minutos)
//   ej: npx tsx --env-file=.env prisma/costo-por-parte.ts "JULIET estampada — Verano 2027 (escandallo del modelo)" ZAT-BIK-RAYAZ-001 ZAT-BIK-LUNAMA-001
//   opcional: --herrajes-corpino 1   (JULIET: reguladores en los breteles, bombacha entera) · --dije 756
import { prisma as p } from '../lib/prisma';
import { calcular, parseDatos } from '../lib/costos/escandallo';
import { calcularCostoMinuto } from '../lib/costoMinuto';

const args = process.argv.slice(2);
const opt = (k: string, def: number) => { const i = args.indexOf(k); return i >= 0 ? Number(args.splice(i, 2)[1]) : def; };
const HERRAJES_CORPINO = opt('--herrajes-corpino', 0.5);
const DIJE = opt('--dije', 756);
const [nombre, ...skus] = args;

async function main() {
  if (!nombre || skus.length === 0) throw new Error('uso: costo-por-parte.ts "<escandallo>" SKU1 [SKU2…]');
  const e = await p.escandallo.findFirst({ where: { nombre } });
  if (!e) throw new Error(`no existe el escandallo «${nombre}»`);
  const partes = await p.partePrenda.findMany({ orderBy: { orden: 'asc' } });
  const pctCor = Number(partes.find((x) => x.nombre === 'Corpiño')?.porcentajeMaterial ?? NaN) / 100;
  if (!(pctCor > 0)) throw new Error('falta el % de material del corpiño en PartePrenda');
  const cm = await calcularCostoMinuto();
  const d = parseDatos(e.datos);

  const rs = await p.tiemposProduccion.findMany({ where: { sku: { in: skus }, actividad: 'Proceso Completado' } });
  let cor = 0, bom = 0;
  for (const r of rs) { if (r.parte === 'Corpiño') cor += r.minutosNetos; else if (r.parte === 'Bombacha') bom += r.minutosNetos; else { cor += r.minutosNetos / 2; bom += r.minutosNetos / 2; } }
  if (cor + bom === 0) throw new Error('esos SKU no tienen minutos en la tablet');
  const fMin = cor / (cor + bom);

  const suma = (re: RegExp) => d.varios.filter((x) => re.test(x.nombre)).reduce((s, x) => s + x.cantidad * x.costoUnitario, 0);
  const herr = suma(/Regulador|Argolla|Pasaje de tira por/);
  const prot = suma(/Protector/);
  const resto = suma(/./) - herr - prot;
  const material = (d.costoTelaFicha ?? 0) + (d.costoSublimacionFicha ?? 0) + d.costoCorte;
  const avios = d.costoAviosFicha ?? 0;
  const dije = avios >= DIJE ? DIJE : 0;
  const saten = avios - dije;
  const mo = d.tiempoConfeccion * cm;
  const k = (1 + d.margenDesarrollo / 100) * (1 + d.margenFallas / 100);

  const c = (material * pctCor + saten / 2 + mo * fMin + herr * HERRAJES_CORPINO + resto / 2) * k;
  const b = (material * (1 - pctCor) + dije + saten / 2 + prot + mo * (1 - fMin) + herr * (1 - HERRAJES_CORPINO) + resto / 2) * k;
  const tot = calcular(d, cm, d).costoTotal;
  console.log(`${e.nombre}\n  material ${Math.round(pctCor * 100)}/${Math.round((1 - pctCor) * 100)} · minutos corpiño ${(fMin * 100).toFixed(0)}% (tablet, ${rs.length} registros) · herrajes corpiño ${HERRAJES_CORPINO * 100}%`);
  console.log(`  corpiño $${Math.round(c)} · bombacha $${Math.round(b)} · suma $${Math.round(c + b)} · bikini $${Math.round(tot)}`);
  if (Math.abs(c + b - tot) > 1) console.log('  ⚠️ la suma no da la bikini: hay un rubro que la regla no reparte');
}
main().finally(() => p.$disconnect());
