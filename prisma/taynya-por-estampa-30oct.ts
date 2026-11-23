// Corpiños TAYRA de la tizada NYA, CONTADOS (planilla de Bruno, 30-oct): 140 cortados, 10 fallas
// ⇒ 130 remallados. Bruno: las estampas son las MISMAS 4 de la NYA (la flores naranjas no se cortó),
// y las fallas se vieron ANTES del remallado: se perdieron en la tela / el corte, nada más.
//
// 1. Las 2 fallas de la NYA que cargó `nya-remallado-fallas-30oct.ts` pasan de proceso
//    «Remallado» a «Corte» (el reparto de minutos ya las dejaba afuera: no cambia).
// 2. La OP de conteo `ZAT-BIK-TAYNYA-001` se parte por estampa. Bruno: son TAYRA, no NYA ⇒ color
//    PROPIO como la vichy (CUADRJ TAYRA / CUADRD DUA): el de la NYA + T, «… (TAYRA)» en el catálogo.
//    TAYNYA-001 se RENOMBRA a CUAAMT-001 (conserva su historia) y se crean CUARVT/CUARST/FLOVIT-001
//    en el mismo lote. Cantidad =
//    cortadas = lo de la planilla, por talle en `cortes_por_talle`.
// 3. Las fallas de la planilla, en Corte, con `registrarFalla`.
// 4. Los 3 registros de remallado (Corpiño, 22 y 23-oct) se reparten por corpiños REMALLADOS
//    (40/36/36/18), en tramos seguidos; Σ minutos queda igual.
//
// Sin tela ni corte ni avíos: siguen dentro de las 4 OP de la NYA (la tizada de 1,72 los incluye).
//
//   npx tsx --env-file=.env prisma/taynya-por-estampa-30oct.ts            (ensayo)
//   npx tsx --env-file=.env prisma/taynya-por-estampa-30oct.ts --aplicar
import { PrismaClient, type Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { registrarFalla } from '../lib/produccion/lotesPlanificados';

type Tx = Prisma.TransactionClient;
const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const ORIGEN = 'ZAT-BIK-TAYNYA-001';
const TOTAL_ESPERADO = 339.16;
const MODELO = 'Corpiños TAYRA triangulito con ruedo';
const ESTAMPAS = [
  { sku: 'ZAT-BIK-CUAAMT-001', abrev: 'CUAAMT', nombre: 'Cuadrillé amarillo', cortado: { S: 16, M: 16, L: 8 }, fallas: {} },
  { sku: 'ZAT-BIK-CUARVT-001', abrev: 'CUARVT', nombre: 'Cuadrillé rosa y verde', cortado: { S: 16, M: 16, L: 8 }, fallas: { S: 4 } },
  { sku: 'ZAT-BIK-CUARST-001', abrev: 'CUARST', nombre: 'Cuadrillé rosa', cortado: { S: 16, M: 16, L: 8 }, fallas: { S: 4 } },
  { sku: 'ZAT-BIK-FLOVIT-001', abrev: 'FLOVIT', nombre: 'Flores violetas', cortado: { S: 8, M: 8, L: 4 }, fallas: { S: 1, M: 1 } },
] as { sku: string; abrev: string; nombre: string; cortado: Record<string, number>; fallas: Record<string, number> }[];
const NOTA = 'Repartido el 30-oct (Bruno): remallado de los corpiños TAYRA de la tizada NYA, por corpiños remallados de cada estampa';
const MOTIVO = 'perdida en la tela / el corte, vista antes del remallado (planilla de Bruno, 30-oct)';
const MOTIVO_NYA_VIEJO = 'encontrada antes del remallado (planilla de Bruno, 30-oct)';

const seg = (h: string) => h.split(':').map(Number).reduce((a, n) => a * 60 + n, 0);
const hora = (s: number) => [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;
const suma = (t: Record<string, number>) => Object.values(t).reduce((a, b) => a + b, 0);

async function main() {
  const total = ESTAMPAS.reduce((s, e) => s + suma(e.cortado), 0);
  const fallas = ESTAMPAS.reduce((s, e) => s + suma(e.fallas), 0);
  if (total !== 140 || fallas !== 10) throw new Error(`la planilla dice 140 y 10; acá ${total} y ${fallas}`);

  // 1. fallas NYA a «Corte»
  const nya = await p.fallaLote.findMany({ where: { motivo: MOTIVO_NYA_VIEJO, proceso: 'Remallado' }, include: { orden: { select: { sku: true } } } });
  if (nya.length !== 2) throw new Error(`esperaba las 2 fallas NYA en Remallado, hay ${nya.length}`);
  for (const f of nya) console.log(`falla NYA ${f.orden.sku} ${f.cantidad} ${f.parte} ${f.talle}: Remallado → Corte`);

  // 2. la OP de conteo
  const op = await p.ordenProduccion.findUnique({ where: { sku: ORIGEN } });
  if (!op) throw new Error(`no está ${ORIGEN}: ¿ya se partió?`);
  if (op.cantidadCortada !== null) throw new Error(`${ORIGEN} ya tiene cortadas cargadas`);
  const ya = await p.ordenProduccion.findMany({ where: { sku: { in: ESTAMPAS.map((e) => e.sku) } } });
  if (ya.length) throw new Error(`ya existen: ${ya.map((o) => o.sku).join(', ')}`);
  if (await p.fallaLote.count({ where: { ordenId: op.id } })) throw new Error(`${ORIGEN} ya tiene fallas`);
  const colores = await p.skuCatalogo.findMany({ where: { categoria: 'color', abreviatura: { in: ESTAMPAS.map((e) => e.abrev) } } });
  if (colores.length) throw new Error(`ya están en el catálogo: ${colores.map((c) => `${c.abreviatura} «${c.nombre}»`).join(', ')}`);
  for (const e of ESTAMPAS) {
    console.log(`${e.sku} [color ${e.abrev} «${e.nombre} (TAYRA)»]${e.sku === ESTAMPAS[0].sku ? ` (= ${ORIGEN} renombrada)` : ''}  ${e.nombre}  ` +
      `S${e.cortado.S}·M${e.cortado.M}·L${e.cortado.L} = ${suma(e.cortado)} · fallas ${JSON.stringify(e.fallas)} ⇒ remallados ${suma(e.cortado) - suma(e.fallas)}`);
  }

  // 4. remallado
  const rem = await p.tiemposProduccion.findMany({ where: { sku: ORIGEN }, orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }] });
  if (rem.length !== 3 || rem.some((r) => r.maquina !== 'Remalladora' || r.parte !== 'Corpiño' || r.estado !== 'guardado')) {
    throw new Error(`esperaba 3 registros de remallado de corpiño en ${ORIGEN}, hay ${rem.length}`);
  }
  const tot = r2(rem.reduce((s, r) => s + r.minutosNetos, 0));
  if (Math.abs(tot - TOTAL_ESPERADO) > 0.05) throw new Error(`el total cambió: ${tot}`);
  const rema = ESTAMPAS.map((e) => suma(e.cortado) - suma(e.fallas));
  const frac = rema.map((n) => n / rema.reduce((a, b) => a + b, 0));
  ESTAMPAS.forEach((e, i) => console.log(`  remallado ${e.sku} ${rema[i]} corpiños ⇒ ${(frac[i] * 100).toFixed(1)}% ≈ ${r2(tot * frac[i])} min`));

  const tramos: ((tx: Tx) => Promise<unknown>)[] = [];
  for (const r of rem) {
    const ini = seg(r.horaInicio!), fin = seg(r.horaFin!);
    let acum = 0, minAcum = 0;
    console.log(`${r.fecha} ${r.horaInicio}-${r.horaFin} ${r.minutosNetos} min`);
    ESTAMPAS.forEach((e, i) => {
      const ultimo = i === ESTAMPAS.length - 1;
      const hi = hora(Math.round(ini + (fin - ini) * acum));
      acum += frac[i];
      const hf = ultimo ? r.horaFin! : hora(Math.round(ini + (fin - ini) * acum));
      // el último tramo absorbe el redondeo para que la suma sea exacta
      const m = ultimo ? r2(r.minutosNetos - minAcum) : r2(r.minutosNetos * frac[i]);
      minAcum = r2(minAcum + m);
      console.log(`   ${e.sku} ${hi}-${hf} ${m}`);
      if (i === 0) tramos.push((tx) => tx.tiemposProduccion.update({ where: { id: r.id, sku: ORIGEN }, data: { sku: e.sku, horaFin: hf, minutosNetos: m, detalle: NOTA } }));
      else tramos.push((tx) => tx.tiemposProduccion.create({ data: {
        usuario: r.usuario, actividad: r.actividad, fecha: r.fecha, marca: r.marca, maquina: r.maquina, sku: e.sku, lote: null,
        parte: r.parte, cantidad: 0, defectos: 0, horaInicio: hi, horaFin: hf, minutosNetos: m, estado: 'guardado', detalle: NOTA,
      } }));
    });
  }

  if (!aplicar) { console.log('\nENSAYO: nada escrito. Repetir con --aplicar.'); return; }

  const bruno = await p.usuario.findFirst({ where: { email: 'brunoarevalo@arebensrl.com' } });
  if (!bruno) throw new Error('No encuentro el usuario de Bruno');
  const session = { id: bruno.id, nombre: bruno.nombre, rol: 'admin', username: '' } as never;
  await p.$transaction(async (tx) => {
    let orden = ((await tx.skuCatalogo.aggregate({ where: { categoria: 'color' }, _max: { orden: true } }))._max.orden ?? 0) + 1;
    for (const e of ESTAMPAS) await tx.skuCatalogo.create({ data: { categoria: 'color', nombre: `${e.nombre} (TAYRA)`, abreviatura: e.abrev, orden: orden++ } });
    await tx.fallaLote.updateMany({ where: { id: { in: nya.map((f) => f.id) } }, data: { proceso: 'Corte', motivo: MOTIVO } });

    for (const [i, e] of ESTAMPAS.entries()) {
      const datos = {
        sku: e.sku, descripcion: `${MODELO} · ${e.nombre}`, cantidad: suma(e.cortado), cantidadCortada: suma(e.cortado),
        notas: `Corpiños TAYRA cortados dentro de la tizada de la NYA (20-oct), contados el 30-oct. Sin tela ni corte: están en la OP NYA de la misma estampa. Falta: bombacha y tiras.`,
      };
      const o = i === 0
        ? await tx.ordenProduccion.update({ where: { id: op.id }, data: datos })
        : await tx.ordenProduccion.create({ data: { ...datos, marca: op.marca, creadoPor: bruno.nombre, loteId: op.loteId, estado: 'COSTURA' } });
      await tx.cortePorTalle.createMany({ data: Object.entries(e.cortado).map(([talle, cantidad]) => ({ ordenId: o.id, talle, cantidad })) });
      await tx.estadoTransicion.createMany({ data: i === 0
        ? [{ ordenId: o.id, estadoAnterior: 'COSTURA', estadoNuevo: 'COSTURA', usuarioId: bruno.id, notas: `Contado (30-oct): ${ORIGEN} se parte por estampa y esta queda como ${e.sku}` }]
        : [{ ordenId: o.id, estadoAnterior: null, estadoNuevo: 'PENDIENTE', usuarioId: bruno.id, notas: `OP creada al partir ${ORIGEN} por estampa (30-oct)` },
           { ordenId: o.id, estadoAnterior: 'PENDIENTE', estadoNuevo: 'COSTURA', usuarioId: bruno.id, notas: 'Ya cortados en la tizada de la NYA y remallados' }] });
      for (const [talle, cantidad] of Object.entries(e.fallas)) {
        await registrarFalla(tx, o.id, { numero: null, parte: 'Corpiño', talle, cantidad, proceso: 'Corte', motivo: MOTIVO }, session);
      }
    }
    for (const t of tramos) await t(tx);
  }, { timeout: 60_000 });

  console.log('\nAPLICADO. Releído:');
  const ops = await p.ordenProduccion.findMany({ where: { sku: { in: ESTAMPAS.map((e) => e.sku) } }, include: { cortesPorTalle: true, fallas: true } });
  const min = await p.tiemposProduccion.groupBy({ by: ['sku'], where: { sku: { in: [...ESTAMPAS.map((e) => e.sku), ORIGEN] } }, _sum: { minutosNetos: true } });
  for (const o of ops.sort((a, b) => a.sku!.localeCompare(b.sku!))) {
    console.log(`  ${o.sku} ${o.estado} cant ${o.cantidad}/${o.cantidadCortada} · ${o.cortesPorTalle.map((t) => t.talle + t.cantidad).join(' ')} · ` +
      `fallas ${o.fallas.map((f) => `${f.cantidad}${f.talle} ${f.proceso}`).join(', ') || '—'} · remallado ${r2(min.find((m) => m.sku === o.sku)?._sum.minutosNetos ?? 0)}`);
  }
  console.log(`  total remallado ${r2(min.reduce((s, m) => s + (m._sum.minutosNetos ?? 0), 0))} · quedó en ${ORIGEN}: ${min.find((m) => m.sku === ORIGEN)?._sum.minutosNetos ?? 0}`);
  for (const f of await p.fallaLote.findMany({ where: { id: { in: nya.map((f) => f.id) } }, include: { orden: { select: { sku: true } } } })) console.log(`  falla NYA ${f.orden.sku} ${f.cantidad}${f.talle} ${f.proceso}`);
}
main().finally(() => p.$disconnect());
