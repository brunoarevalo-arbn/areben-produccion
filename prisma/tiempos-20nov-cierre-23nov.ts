// 20-nov 14:37–15:00: Marisol se fue a las 15 (mensaje a Bruno); según Bruno, ordenó ⇒ libre (gasto de taller).
import { prisma as p } from '../lib/prisma';
import { sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';
async function main() {
  const ult = await p.tiemposProduccion.findFirst({ where: { fecha: '2026-11-20' }, orderBy: { horaInicio: 'desc' } });
  if (!ult || ult.horaFin !== '14:37:00') throw new Error('el 20-nov cambió');
  const t = await p.tiemposProduccion.create({ data: { usuario: ult.usuario, fecha: '2026-11-20', estado: ult.estado, cantidad: 0, defectos: 0, lote: null, horaInicio: '14:37:00', horaFin: '15:00:00', minutosNetos: 23, maquina: 'Sin máquina', sku: null, parte: null, actividad: 'Proceso Completado', marca: null, detalle: 'Orden del taller (se fue a las 15; cargado 23-nov por Bruno)' } as never });
  await sincronizarGastoDelTiempo(t.id);
  const g = await p.gasto.findFirst({ where: { tiempoId: t.id } });
  console.log('creado', t.horaInicio, t.horaFin, t.minutosNetos, '→', g ? g.categoria + ' $' + g.monto : 'sin gasto');
}
main().finally(() => p.$disconnect());
