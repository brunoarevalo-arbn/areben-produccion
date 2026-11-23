// 16-nov 13:44 Recta 161 min sin SKU, cargado por Marisol como «Muestra Stunned» = las 5 BERMUDAS para fotos (Bruno 23-nov): 2 XL negras lisas + 1 XL camuflada
// SACADAS DEL CORTE de producción (corte 14-nov; la OP ya las descuenta: NG cortadas 32 → cantidad 30, CAMO 30 → 29)
// + 2 grises con recortes camuflados (XL y S) = MUESTRA sin OP. Se parte POR UNIDAD (2/1/2): lo de producción va
// «Proceso Completado» con SKU y marca Stunned; lo de muestra, «Muestra Stunned» (gasto desarrollo). Gastos
// re-sincronizados con la función de la app (el registro entero tenía gasto de desarrollo).
//   npx tsx --env-file=.env prisma/bermudas-muestra-16nov-23nov.ts [--aplicar]
import { prisma as p } from '../lib/prisma';
import { sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';

const aplicar = process.argv.includes('--aplicar');
const NOTA = ' · [asignado 23-nov (Bruno)]';
const REPARTO: [string | null, number, string][] = [
  ['STU-BER-NG-001', 2, 'bermudas negras XL para fotos, sacadas del corte'],
  ['STU-BER-CAMO-001', 1, 'bermuda camuflada XL para fotos, sacada del corte'],
  [null, 2, 'bermudas grises con recortes camuflados XL y S, muestra'],
];
const seg = (h: string) => { const [a, b, c] = h.split(':').map(Number); return a * 3600 + b * 60 + (c || 0); };
const hms = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.round(s % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const r = await p.tiemposProduccion.findFirst({ where: { fecha: '2026-11-16', horaInicio: '13:44:13', sku: null } });
  if (!r || Math.abs(r.minutosNetos - 160.82) > 0.05 || r.actividad !== 'Muestra Stunned') throw new Error('el registro cambió');
  const g0 = await p.gasto.findFirst({ where: { tiempoId: r.id } });
  console.log(`PARTIR ${r.fecha} ${r.horaInicio}–${r.horaFin} ${r.maquina} ${r.minutosNetos} «${r.detalle}» (gasto hoy: ${g0 ? g0.categoria + ' $' + g0.monto : 'ninguno'})`);
  const u = REPARTO.reduce((s, x) => s + x[1], 0);
  const ini0 = seg(r.horaInicio!);
  const fin0 = seg(r.horaFin!);
  let ini = ini0;
  let usados = 0;
  const piezas = REPARTO.map(([sku, n, nota], i) => {
    const last = i === REPARTO.length - 1;
    const fin = last ? fin0 : ini + ((fin0 - ini0) * n) / u;
    const min = last ? r2(r.minutosNetos - usados) : r2((r.minutosNetos * n) / u);
    usados += min;
    const d = {
      horaInicio: hms(ini), horaFin: hms(fin), minutosNetos: min, sku, parte: null,
      actividad: sku ? 'Proceso Completado' : 'Muestra Stunned', marca: sku ? 'Stunned' : null, detalle: nota + NOTA,
    };
    console.log(`   ${d.horaInicio}–${d.horaFin} ${String(min).padStart(7)}  ${sku ?? 'Muestra Stunned'}`);
    ini = fin;
    return d;
  });
  console.log('   suma', r2(usados));
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }

  const ids = [r.id];
  await p.$transaction(async (tx) => {
    await tx.tiemposProduccion.update({ where: { id: r.id, sku: null }, data: piezas[0] });
    for (const d of piezas.slice(1)) {
      const c = await tx.tiemposProduccion.create({ data: { usuario: r.usuario, fecha: r.fecha, estado: r.estado, maquina: r.maquina, cantidad: 0, defectos: 0, lote: null, ...d } as never });
      ids.push(c.id);
    }
  }, { timeout: 60000, maxWait: 20000 });
  for (const id of ids) await sincronizarGastoDelTiempo(id);
  for (const id of ids) {
    const t = await p.tiemposProduccion.findUnique({ where: { id } });
    const g = await p.gasto.findFirst({ where: { tiempoId: id } });
    console.log(t!.horaInicio, t!.horaFin, t!.minutosNetos, t!.sku ?? '(libre)', t!.actividad, '→', g ? `${g.categoria} ${g.marca ?? ''} $${g.monto}` : 'sin gasto');
  }
}
main().finally(() => p.$disconnect());
