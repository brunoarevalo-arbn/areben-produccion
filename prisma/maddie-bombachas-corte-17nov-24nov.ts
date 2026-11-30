// MADDIE Blossom (FLOVIT) y Watermelon (CUARVT): carga del corte de las BOMBACHAS (24-nov-2026).
// Ficha de corte (foto de Bruno 24-nov): «solo bombachas, no se cortan corpiños», bombacha NYA regulable,
// lycra + muselina, tizada 0,47 × 10, cortador fer, 17-11-2026:
//   flores violetas S8·M8·L4 = 20 · cuadrillé rosa y verde S16·M16·L8 = 40.
// Las OP ya tenían esas cantidades (eran los corpiños, cortados en la tizada NYA del 20-oct) ⇒ ⛔ cambia cantidad.
// Bruno 24-nov: «sin costo, porque no nos cobró al haber sido un error» ⇒ corte $0, validado (no entra a la cuenta de Fer).
// Lotes (lo que mandó el taller 24-nov): CUARVT Lote 2 = 10·10·6 («Todo cortado», oculto como el resto de los Lote 2)
//   ⇒ Lote 1 = 6·6·2 · FLOVIT: las 20 en el Lote 1 (no hay Lote 2) ⇒ no se separa.
// ⛔ toca la ficha de tela (fichaCorteData) ni el costo de tela: eso es aparte.
//
//   npx tsx --env-file=.env prisma/maddie-bombachas-corte-17nov-24nov.ts            (ensayo: escribe y deshace)
//   npx tsx --env-file=.env prisma/maddie-bombachas-corte-17nov-24nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { separarLote, estadoDeLotes } from '../lib/produccion/lotesPlanificados';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const FECHA = new Date('2026-11-17T12:00:00Z');
const VIEJA = 'Falta: bombacha y tiras.';
const NOTA = 'Bombachas (bombacha NYA regulable) cortadas el 17-11-2026 por Fernando, ficha «solo bombachas», tizada 0,47 × 10. ' +
  'Corte SIN COSTO: fue un error y no lo cobró (Bruno 24-nov). Falta: tiras.';
const OPS: { sku: string; talles: Record<string, number>; lote2: Record<string, number> | null }[] = [
  { sku: 'ZAT-BIK-FLOVIT-001', talles: { S: 8, M: 8, L: 4 }, lote2: null },
  { sku: 'ZAT-BIK-CUARVT-001', talles: { S: 16, M: 16, L: 8 }, lote2: { S: 10, M: 10, L: 6 } },
];

async function main() {
  const fer = await p.cortador.findFirst({ where: { nombre: 'Fernando', activo: true } });
  const bruno = await p.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!fer || !bruno) throw new Error('Falta Fernando o Bruno');
  const session = { id: bruno.id, nombre: bruno.nombre, rol: 'admin', username: '' } as never;
  await p.$transaction(async (tx) => {
    for (const o of OPS) {
      const op = await tx.ordenProduccion.findUnique({ where: { sku: o.sku }, include: { cortesPorTalle: true, lotesPlanificados: true } });
      if (!op) throw new Error(`No está ${o.sku}`);
      if (op.corteEstado) throw new Error(`${o.sku} ya tiene corte «${op.corteEstado}»: ¿ya se corrió?`);
      if (op.lotesPlanificados.length) throw new Error(`${o.sku} ya tiene lotes`);
      if (!op.notas?.includes(VIEJA)) throw new Error(`${o.sku}: la nota no dice «${VIEJA}»`);
      for (const [t, n] of Object.entries(o.talles)) {
        const c = op.cortesPorTalle.find((x) => x.talle === t)?.cantidad;
        if (c !== n) throw new Error(`${o.sku} talle ${t}: la OP tiene ${c}, la ficha dice ${n}`);
      }
      await tx.ordenProduccion.update({ where: { id: op.id }, data: {
        cortadorId: fer.id, cortador: fer.nombre, costoCorte: 0, corteEstado: 'validado', fechaCorte: FECHA,
        notas: op.notas.replace(VIEJA, NOTA) } });
      await tx.edicionCorte.create({ data: { ordenId: op.id, usuario: bruno.nombre,
        detalle: 'corte de bombachas 17-11 (Fernando, tizada 0,47 × 10) · costoCorte $0 · sin costo: error, no lo cobró (Bruno 24-nov)' } });
      if (o.lote2) {
        await separarLote(tx, op.id, Object.entries(o.lote2).map(([talle, cantidad]) => ({ talle, cantidad })), 'Todo cortado', session);
        const l2 = await tx.lotePlanificado.findFirst({ where: { ordenId: op.id, numero: 2 } });
        await tx.lotePlanificado.update({ where: { id: l2!.id }, data: { enTaller: false } });
      }
      const r = await tx.ordenProduccion.findUnique({ where: { id: op.id } });
      const lotes = await tx.lotePlanificado.findMany({ where: { ordenId: op.id }, include: { talles: true, fallas: true }, orderBy: { numero: 'asc' } });
      console.log(`${o.sku}: corte ${r!.corteEstado} $${r!.costoCorte} ${r!.cortador} ${r!.fechaCorte?.toISOString().slice(0, 10)} · ` +
        (lotes.length ? lotes.map((l) => `Lote ${l.numero}${l.enTaller ? '' : ' (oculto)'} ${l.talles.map((t) => t.talle + t.cantidad).join(' ')} fallas ${l.fallas.map((f) => `${f.parte} ${f.talle}×${f.cantidad}`).join(',') || '-'}`).join(' | ') : 'sin separar (un solo lote)'));
    }
    if (!aplicar) throw new Error('ENSAYO_OK');
  }, { timeout: 60000, maxWait: 10000 }).catch((e) => { if (e.message === 'ENSAYO_OK') console.log('\nENSAYO OK: nada escrito. Repetir con --aplicar.'); else throw e; });
}
main().finally(() => p.$disconnect());
