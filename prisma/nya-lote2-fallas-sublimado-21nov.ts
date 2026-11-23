// NYA Lote 2 (corte del 9-nov): fallas que vio Stefi DESPUÉS del corte (planilla 21-nov). Bruno: «serían fallas de
// corte, pero es algo de sublimado, aparece post corte» ⇒ proceso 'Corte', el motivo dice sublimado. Con
// `registrarFalla` (las mismas validaciones que la pantalla).
//
//   npx tsx --env-file=.env prisma/nya-lote2-fallas-sublimado-21nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/nya-lote2-fallas-sublimado-21nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { registrarFalla } from '../lib/produccion/lotesPlanificados';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const MOTIVO = 'falla de SUBLIMADO vista después del corte (planilla de Stefi, 21-nov)';
type F = { sku: string; parte: 'Corpiño' | 'Bombacha'; talle: string; cantidad: number };
const FALLAS: F[] = [
  { sku: 'ZAT-BIK-FLOVIO-001', parte: 'Bombacha', talle: 'S', cantidad: 2 },
  { sku: 'ZAT-BIK-FLOVIO-001', parte: 'Bombacha', talle: 'M', cantidad: 4 },
  { sku: 'ZAT-BIK-FLOVIO-001', parte: 'Corpiño', talle: 'L', cantidad: 2 },
  { sku: 'ZAT-BIK-FLOVIO-001', parte: 'Bombacha', talle: 'L', cantidad: 2 },
  { sku: 'ZAT-BIK-FLONAR-001', parte: 'Corpiño', talle: 'S', cantidad: 2 },
  { sku: 'ZAT-BIK-FLONAR-001', parte: 'Bombacha', talle: 'S', cantidad: 4 },
  { sku: 'ZAT-BIK-FLONAR-001', parte: 'Bombacha', talle: 'M', cantidad: 4 },
  { sku: 'ZAT-BIK-FLONAR-001', parte: 'Corpiño', talle: 'L', cantidad: 2 },
  { sku: 'ZAT-BIK-FLONAR-001', parte: 'Bombacha', talle: 'L', cantidad: 2 },
];

async function main() {
  const ops = await p.ordenProduccion.findMany({ where: { sku: { in: [...new Set(FALLAS.map((f) => f.sku))] } } });
  const id = (sku: string) => ops.find((o) => o.sku === sku)!.id;
  const ya = await p.fallaLote.count({ where: { motivo: MOTIVO } });
  if (ya) throw new Error(`ya hay ${ya} fallas con este motivo: ¿ya se cargaron?`);
  for (const f of FALLAS) console.log(`falla ${f.sku} Lote 2: ${f.cantidad} ${f.parte} ${f.talle}`);
  const bruno = await p.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');
  const session = { id: bruno.id, nombre: bruno.nombre, rol: 'admin', username: '' } as never;
  // el ensayo corre las mismas validaciones dentro de una transacción que se deshace
  await p.$transaction(async (tx) => {
    for (const f of FALLAS) await registrarFalla(tx, id(f.sku), { numero: 2, parte: f.parte, talle: f.talle, cantidad: f.cantidad, proceso: 'Corte', motivo: MOTIVO }, session);
    if (!aplicar) throw new Error('ENSAYO_OK');
  }, { timeout: 60000, maxWait: 10000 }).catch((e) => { if (e.message === 'ENSAYO_OK') console.log('\nENSAYO: validaciones OK, nada escrito. Repetir con --aplicar.'); else throw e; });
  if (!aplicar) return;
  const r = await p.fallaLote.findMany({ where: { motivo: MOTIVO }, include: { lote: true } });
  console.log(`\nAPLICADO. Releído: ${r.length} fallas, ${r.reduce((s, x) => s + x.cantidad, 0)} piezas, lotes ${[...new Set(r.map((x) => x.lote?.numero))]}`);
}
main().finally(() => p.$disconnect());
