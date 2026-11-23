// Los scripts de libres (libres-claros-22nov, libres-camaras-22nov/23nov) editaron TiemposProduccion directo,
// sin pasar por `sincronizarGastoDelTiempo` ⇒ los libres que pasaron a una orden siguieron con su gasto de
// TALLER (cobrado dos veces: gasto + minutos del lote) y por el bloque ENTERO de antes de partirlo; los tramos
// libres nuevos (limpieza) quedaron sin gasto. Esto llama la misma función de la app sobre cada registro tocado.
//   npx tsx --env-file=.env prisma/gastos-libres-asignados-23nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/gastos-libres-asignados-23nov.ts --aplicar
import { prisma } from '../lib/prisma';
import { gastoDelTiempo, sincronizarGastoDelTiempo } from '../lib/tiempos/registrar';

const aplicar = process.argv.includes('--aplicar');
async function main() {
  const ts = await prisma.tiemposProduccion.findMany({
    where: { OR: [{ detalle: { contains: 'por CÁMARAS' } }, { detalle: { contains: 'asignado 22-nov' } }, { detalle: { contains: 'asignado 23-nov' } }] },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
  });
  let antes = 0;
  for (const t of ts) {
    const g = await prisma.gasto.findFirst({ where: { tiempoId: t.id, proveedorId: null, estadoPago: null } });
    const c = gastoDelTiempo(t);
    antes += g?.monto ? Number(g.monto) : 0;
    const accion = !c ? (g ? `BORRAR gasto ${g.categoria} $${g.monto}` : '—') : g ? `ACTUALIZAR ${g.categoria} $${g.monto} → ${c.categoria} (${Math.round(t.minutosNetos)} min)` : `CREAR ${c.categoria} (${Math.round(t.minutosNetos)} min)`;
    if (accion !== '—') console.log(t.fecha, t.horaInicio, (t.sku ?? '(libre)').padEnd(20), t.actividad.padEnd(18), String(t.minutosNetos).padStart(7), accion);
  }
  console.log(`registros ${ts.length} · gastos automáticos hoy $${antes}`);
  if (!aplicar) { console.log('ENSAYO: nada escrito.'); return; }
  for (const t of ts) await sincronizarGastoDelTiempo(t.id);
  let despues = 0;
  for (const t of ts) { const g = await prisma.gasto.findFirst({ where: { tiempoId: t.id } }); despues += g?.monto ? Number(g.monto) : 0; }
  console.log(`APLICADO · gastos automáticos ahora $${despues}`);
}
main().finally(() => prisma.$disconnect());
