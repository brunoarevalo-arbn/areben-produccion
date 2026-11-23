// Corrige `bermudas-muestra-16nov-23nov.ts` (Bruno 23-nov, 2ª): la gris S con recortes se hizo al día siguiente
// (17-nov 11:20 Remalladora 43,77 «Muestra Stunned», ya cargado así) ⇒ el 16-nov fueron 4 bermudas, no 5:
// 2 NG + 1 CAMO (sacadas del corte) + 1 gris XL (muestra). Re-parte el bloque 13:44:13–16:25:02 por unidad 2/1/1.
//   npx tsx --env-file=.env prisma/bermudas-16nov-4u-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';

const aplicar = process.argv.includes('--aplicar');
const NOTA = ' · [asignado 23-nov (Bruno)]';
const TOTAL = 160.82;
const hms = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.round(s % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const seg = (h: string) => { const [a, b, c] = h.split(':').map(Number); return a * 3600 + b * 60 + (c || 0); };
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const rs = await p.tiemposProduccion.findMany({ where: { fecha: '2026-11-16', detalle: { contains: 'asignado 23-nov (Bruno)' } }, orderBy: { horaInicio: 'asc' } });
  const ng = rs.find((r) => r.sku === 'STU-BER-NG-001');
  const camo = rs.find((r) => r.sku === 'STU-BER-CAMO-001');
  const mu = rs.find((r) => !r.sku && r.actividad === 'Muestra Stunned');
  if (rs.length !== 3 || !ng || !camo || !mu) throw new Error('el estado no es el esperado');
  if (Math.abs(rs.reduce((s, r) => s + r.minutosNetos, 0) - TOTAL) > 0.05) throw new Error('la suma cambió');
  const ini0 = seg('13:44:13');
  const fin0 = seg('16:25:02');
  const dur = fin0 - ini0;
  const plan = [
    { r: ng, desde: ini0, hasta: ini0 + dur / 2, min: r2(TOTAL / 2), detalle: 'bermudas negras XL para fotos, sacadas del corte' },
    { r: camo, desde: ini0 + dur / 2, hasta: ini0 + (dur * 3) / 4, min: r2(TOTAL / 4), detalle: 'bermuda camuflada XL para fotos, sacada del corte' },
    { r: mu, desde: ini0 + (dur * 3) / 4, hasta: fin0, min: r2(TOTAL - r2(TOTAL / 2) - r2(TOTAL / 4)), detalle: 'bermuda gris con recortes camuflados XL, muestra (la S se hizo el 17-nov)' },
  ];
  for (const x of plan) console.log(`${x.r.sku ?? 'Muestra Stunned'}: ${x.r.minutosNetos} → ${x.min}  (${hms(x.desde)}–${hms(x.hasta)})`);
  console.log('suma', r2(plan.reduce((s, x) => s + x.min, 0)));
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }
  await p.$transaction(async (tx) => {
    for (const x of plan) await tx.tiemposProduccion.update({ where: { id: x.r.id }, data: { horaInicio: hms(x.desde), horaFin: hms(x.hasta), minutosNetos: x.min, detalle: x.detalle + NOTA } });
  }, { timeout: 60000, maxWait: 20000 });
  for (const x of plan) await sincronizarGastoDelTiempo(x.r.id);
  for (const x of plan) {
    const t = await p.tiemposProduccion.findUnique({ where: { id: x.r.id } });
    const g = await p.gasto.findFirst({ where: { tiempoId: x.r.id } });
    console.log(t!.horaInicio, t!.horaFin, t!.minutosNetos, t!.sku ?? '(libre)', t!.actividad, '→', g ? `${g.categoria} $${g.monto}` : 'sin gasto');
  }
}
main().finally(() => p.$disconnect());
