// NYA (30-oct, planilla de Bruno): el remallado de las 4 estampas se cosió JUNTO y la tablet lo
// cargó todo a CUADAM como «Compartido» (11 registros, 26 al 29-oct). Tres cosas:
//
// 1. Se REPARTE entre las 4 OP por lo que se remalló de cada una: las fallas se encontraron ANTES
//    del remallado ⇒ esas piezas no pasaron por la máquina. Corpiño y bombacha pesan 65/35 (la
//    tela de cada pieza en la NYA; en la AYLA la tela 26/74 dio un remallado medido de 29/71).
//    Cada registro se parte en tramos seguidos (uno por OP) proporcionales, así no se pisan
//    horarios y Σ minutos queda igual. Quedan sin lote: el remallado fue de los dos lotes y
//    `loteCorte.ts` reparte lo nulo por unidades.
// 2. CUADRS y CUADRV tienen el Lote 2 PROGRAMADO «después de Remallado», y como la costurera
//    confirmó sólo en CUADAM, la tablet ⛔ les muestra ningún lote ⇒ se activa la separación
//    (lo mismo que el botón de la OP).
// 3. Las fallas de la planilla, con `registrarFalla` (las mismas validaciones que la pantalla):
//    CUADRV 4 bombachas L (Lote 2: el Lote 1 tiene 3 L) · FLOVIO 4 corpiños M (Lote 1, el único).
//
// ⛔ Los corpiños TAYRA de la tizada NYA (ZAT-BIK-TAYNYA-001) no se tocan: 140 cortados, 10 fallas,
// pero esa OP ⛔ tiene talles cargados y va a partirse por estampa.
//
//   npx tsx --env-file=.env prisma/nya-remallado-fallas-30oct.ts            (ensayo)
//   npx tsx --env-file=.env prisma/nya-remallado-fallas-30oct.ts --aplicar
import { PrismaClient, type Prisma } from '@prisma/client';
type Tx = Prisma.TransactionClient;
import { PrismaPg } from '@prisma/adapter-pg';
import { activarSeparacion, registrarFalla } from '../lib/produccion/lotesPlanificados';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const ORIGEN = 'ZAT-BIK-CUADAM-001';
const IDS_ESPERADOS = 11;
const TOTAL_ESPERADO = 1174.23;
const PESO = { corpino: 0.65, bombacha: 0.35 };
// remallado = cortado − fallas de la planilla del 30-oct
const OPS = [
  { sku: 'ZAT-BIK-CUADAM-001', corpinos: 40, bombachas: 40 },
  { sku: 'ZAT-BIK-CUADRS-001', corpinos: 40, bombachas: 40 },
  { sku: 'ZAT-BIK-CUADRV-001', corpinos: 40, bombachas: 36 },
  { sku: 'ZAT-BIK-FLOVIO-001', corpinos: 16, bombachas: 20 },
];
const ACTIVAR = ['ZAT-BIK-CUADRS-001', 'ZAT-BIK-CUADRV-001'];
const FALLAS = [
  { sku: 'ZAT-BIK-CUADRV-001', numero: 2, parte: 'Bombacha', talle: 'L', cantidad: 4 },
  { sku: 'ZAT-BIK-FLOVIO-001', numero: 1, parte: 'Corpiño', talle: 'M', cantidad: 4 },
];
const NOTA = 'Repartido el 30-oct (Bruno): remallado NYA cosido junto, por lo remallado de cada estampa (corpiño 65 / bombacha 35)';
const MOTIVO = 'encontrada antes del remallado (planilla de Bruno, 30-oct)';

const seg = (h: string) => h.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
const hora = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const rem = await p.tiemposProduccion.findMany({
    where: { sku: { in: OPS.map((o) => o.sku) }, maquina: 'Remalladora', estado: 'guardado' },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
  });
  if (rem.some((r) => r.sku !== ORIGEN)) throw new Error('ya hay remallado en otra estampa: ¿ya se repartió?');
  if (rem.length !== IDS_ESPERADOS) throw new Error(`esperaba ${IDS_ESPERADOS} registros, hay ${rem.length}`);
  const total = r2(rem.reduce((s, r) => s + r.minutosNetos, 0));
  if (Math.abs(total - TOTAL_ESPERADO) > 0.05) throw new Error(`el total cambió: ${total}`);
  if (rem.some((r) => r.parte !== 'Compartido' || r.lote !== null)) throw new Error('hay remallado con pieza o lote');

  const pesos = OPS.map((o) => o.corpinos * PESO.corpino + o.bombachas * PESO.bombacha);
  const suma = pesos.reduce((a, b) => a + b, 0);
  const frac = pesos.map((w) => w / suma);
  OPS.forEach((o, i) => console.log(`${o.sku}  ${o.corpinos} corp + ${o.bombachas} bomb ⇒ ${(frac[i] * 100).toFixed(1)}% ≈ ${r2(total * frac[i])} min`));

  const ops: ((tx: Tx) => Promise<unknown>)[] = [];
  for (const r of rem) {
    const ini = seg(r.horaInicio!), fin = seg(r.horaFin!);
    let acum = 0, minAcum = 0;
    console.log(`\n${r.fecha} ${r.horaInicio}-${r.horaFin} ${r.minutosNetos} min`);
    OPS.forEach((o, i) => {
      const ultimo = i === OPS.length - 1;
      const hi = hora(Math.round(ini + (fin - ini) * acum));
      acum += frac[i];
      const hf = ultimo ? r.horaFin! : hora(Math.round(ini + (fin - ini) * acum));
      // el último tramo absorbe el redondeo para que la suma sea exacta
      const m = ultimo ? r2(r.minutosNetos - minAcum) : r2(r.minutosNetos * frac[i]);
      minAcum = r2(minAcum + m);
      console.log(`   ${o.sku} ${hi}-${hf} ${m}`);
      if (o.sku === ORIGEN) ops.push((tx) => tx.tiemposProduccion.update({ where: { id: r.id, sku: ORIGEN }, data: { horaFin: hf, minutosNetos: m, detalle: NOTA } }));
      else ops.push((tx) => tx.tiemposProduccion.create({ data: {
        usuario: r.usuario, actividad: r.actividad, fecha: r.fecha, marca: r.marca, maquina: r.maquina, sku: o.sku, lote: null,
        parte: r.parte, cantidad: 0, defectos: 0, horaInicio: hi, horaFin: hf, minutosNetos: m, estado: 'guardado', detalle: NOTA,
      } }));
    });
    if (OPS[0].sku !== ORIGEN) throw new Error('el origen tiene que ser el primer tramo');
  }

  const ordenes = await p.ordenProduccion.findMany({ where: { sku: { in: OPS.map((o) => o.sku) } }, include: { lotesPlanificados: true } });
  const id = (sku: string) => ordenes.find((o) => o.sku === sku)!.id;
  for (const sku of ACTIVAR) {
    const l = ordenes.find((o) => o.sku === sku)!.lotesPlanificados;
    if (!l.some((x) => x.numero === 2 && !x.activadoAt && x.despuesDe === 'Remallado')) throw new Error(`${sku}: el Lote 2 ya no está programado`);
    console.log(`\nactivar separación de ${sku} (Lote 1 y 2 a la tablet)`);
  }
  const fallasYa = await p.fallaLote.count({ where: { ordenId: { in: FALLAS.map((f) => id(f.sku)) } } });
  if (fallasYa > 0) throw new Error(`ya hay ${fallasYa} fallas en esas OP: ¿ya se cargaron?`);
  for (const f of FALLAS) console.log(`falla ${f.sku} Lote ${f.numero}: ${f.cantidad} ${f.parte} ${f.talle}`);

  if (!aplicar) { console.log('\nENSAYO: nada escrito. Repetir con --aplicar.'); return; }

  const bruno = await p.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');
  const session = { id: bruno.id, nombre: bruno.nombre, rol: 'admin', username: '' } as never;
  await p.$transaction(async (tx) => {
    for (const op of ops) await op(tx);
    for (const sku of ACTIVAR) await activarSeparacion(tx, id(sku), session, 'op');
    for (const f of FALLAS) {
      await registrarFalla(tx, id(f.sku), { numero: f.numero, parte: f.parte, talle: f.talle, cantidad: f.cantidad, proceso: 'Remallado', motivo: MOTIVO }, session);
    }
  }, { timeout: 60_000 });

  const t = await p.tiemposProduccion.groupBy({ by: ['sku'], where: { sku: { in: OPS.map((o) => o.sku) }, maquina: 'Remalladora', estado: 'guardado' }, _sum: { minutosNetos: true } });
  console.log('\nAPLICADO. Releído:');
  for (const x of t.sort((a, b) => a.sku!.localeCompare(b.sku!))) console.log(`  ${x.sku} ${r2(x._sum.minutosNetos ?? 0)}`);
  console.log('  total', r2(t.reduce((s, x) => s + (x._sum.minutosNetos ?? 0), 0)));
  const lotes = await p.lotePlanificado.findMany({ where: { ordenId: { in: ACTIVAR.map(id) } }, select: { numero: true, activadoAt: true, orden: { select: { sku: true } } } });
  for (const l of lotes) console.log(`  ${l.orden.sku} Lote ${l.numero} activado ${l.activadoAt?.toISOString() ?? '⛔ NO'}`);
  for (const f of await p.fallaLote.findMany({ where: { ordenId: { in: FALLAS.map((f) => id(f.sku)) } }, include: { orden: { select: { sku: true } }, lote: { select: { numero: true } } } })) {
    console.log(`  falla ${f.orden.sku} Lote ${f.lote?.numero ?? '—'} ${f.cantidad} ${f.parte} ${f.talle}`);
  }
}
main().finally(() => p.$disconnect());
