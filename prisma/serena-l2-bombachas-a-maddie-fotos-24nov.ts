// SERENA Lote 2 (NYA, corte del 9-nov / 20-oct): bombachas que se usaron para las MADDIE de las FOTOS del 12-nov
// y NO se repusieron (Bruno 24-nov, por Stefania: «le cumplimos a la tayra pero no reincorporamos a la nya»;
// lista del taller «saqué para fotos 12/11»: bombacha blossom 1S/1M/1L, bombacha watermelon 1S/1M).
// Stefania: lo que pasó (Blossom 5·3·1, Watermelon 8·9·3) es lo que QUEDÓ para el Lote 2.
// Con `registrarFalla` (las validaciones de la pantalla): el lote deja de esperarlas.
//
//   npx tsx --env-file=.env prisma/serena-l2-bombachas-a-maddie-fotos-24nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/serena-l2-bombachas-a-maddie-fotos-24nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { registrarFalla } from '../lib/produccion/lotesPlanificados';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const MOTIVO = 'se usó para la MADDIE de las fotos del 12-nov y no se repuso a la SERENA (Stefania, 24-nov)';
const F = [
  { sku: 'ZAT-BIK-FLOVIO-001', talle: 'S' }, { sku: 'ZAT-BIK-FLOVIO-001', talle: 'M' }, { sku: 'ZAT-BIK-FLOVIO-001', talle: 'L' },
  { sku: 'ZAT-BIK-CUADRV-001', talle: 'S' }, { sku: 'ZAT-BIK-CUADRV-001', talle: 'M' },
];

async function main() {
  const ops = await p.ordenProduccion.findMany({ where: { sku: { in: ['ZAT-BIK-FLOVIO-001', 'ZAT-BIK-CUADRV-001'] } } });
  const id = (sku: string) => ops.find((o) => o.sku === sku)!.id;
  const ya = await p.fallaLote.count({ where: { motivo: MOTIVO } });
  if (ya) throw new Error(`ya hay ${ya} con este motivo: ¿ya se corrió?`);
  const bruno = await p.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!bruno) throw new Error('No encuentro a Bruno');
  const session = { id: bruno.id, nombre: bruno.nombre, rol: 'admin', username: '' } as never;
  await p.$transaction(async (tx) => {
    for (const f of F) await registrarFalla(tx, id(f.sku), { numero: 2, parte: 'Bombacha', talle: f.talle, cantidad: 1, proceso: 'Fotos', motivo: MOTIVO }, session);
    for (const o of ops) {
      const l2 = await tx.lotePlanificado.findFirst({ where: { ordenId: o.id, numero: 2 }, include: { talles: true, fallas: true } });
      const quedan = ['S', 'M', 'L'].map((t) => (l2!.talles.find((x) => x.talle === t)?.cantidad ?? 0) -
        l2!.fallas.filter((x) => x.parte === 'Bombacha' && x.talle === t).reduce((s, x) => s + x.cantidad, 0));
      console.log(`${o.sku} Lote 2: bombachas que espera ahora S·M·L = ${quedan.join('·')}`);
    }
    if (!aplicar) throw new Error('ENSAYO_OK');
  }, { timeout: 60000, maxWait: 10000 }).catch((e) => { if (e.message === 'ENSAYO_OK') console.log('\nENSAYO OK: nada escrito.'); else throw e; });
}
main().finally(() => p.$disconnect());
