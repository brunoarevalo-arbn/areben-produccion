// Libres de la tablet asignados por lo que Bruno ve en las CÁMARAS (22-nov). Se va sumando un tramo por vez
// y se aplica UNA vez al final. Reloj cámara = reloj tablet (calibrado 22-nov: vuelta del almuerzo 11-nov,
// cámara 13:34 · tablet 13:34:15).
//  · ASIGNAR: sólo SKU + pieza (horarios y minutos ⛔ se tocan).
//  · PARTIR: un registro que tapa varias cosas se corta en tramos por las horas de la cámara. El primer tramo
//    queda en el registro original; los demás son registros nuevos con los mismos datos. La suma de minutos
//    ⛔ cambia (se valida). Un tramo con varios SKU (atraque de «uno de cada») va en partes iguales.
//   npx tsx --env-file=.env prisma/libres-camaras-22nov.ts            (ensayo)
//   npx tsx --env-file=.env prisma/libres-camaras-22nov.ts --aplicar
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const p = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }) });
const aplicar = process.argv.includes('--aplicar');
const NOTA = ' · [asignado 22-nov por CÁMARAS (Bruno)]';
const B = 'ZAT-BIK-';

const ASIGNAR: { id: string; sku: string; parte: string | null; total: number; nota: string }[] = [
  // 11-nov 12:50:10–13:03:51 Collareta «Costura de bikinis varias»: CUARVT corpiños Y bombachas (bombachas
  // sacadas del corte de la NYA CUADRV para las fotos del 12-nov)
  { id: 'cmwcb6tjl000108l5dr2lmy8j', sku: B + 'CUARVT-001', parte: 'Compartido', total: 13.68, nota: '' },
];

type Tramo = { hasta: string; maquina: string; skus: string[]; parte: string | null; nota: string };
const PARTIR: { id: string; desde: string; hasta: string; total: number; tramos: Tramo[] }[] = [
  // 11-nov «Muchas cosas a» (tablet: un solo Recta): muestras para las FOTOS del 12-nov, uno de cada talle
  { id: 'cmwchhyum000008l8fqflke3h', desde: '13:34:15', hasta: '16:00:29', total: 146.24, tramos: [
    { hasta: '14:02:00', maquina: 'Collareta', skus: ['CUARVT'], parte: 'Compartido', nota: 'CUARVT collareta (fotos)' },
    { hasta: '14:15:00', maquina: 'Recta', skus: ['CUARVT'], parte: 'Compartido', nota: 'CUARVT recta (fotos)' },
    { hasta: '14:22:00', maquina: 'Remalladora', skus: ['FLOVIT'], parte: 'Compartido', nota: 'FLOVIT remalladora (fotos)' },
    { hasta: '14:48:00', maquina: 'Collareta', skus: ['FLOVIT'], parte: 'Compartido', nota: 'FLOVIT collareta corpiños y bombachas (fotos)' },
    { hasta: '14:58:00', maquina: 'Recta', skus: ['FLOVIT'], parte: 'Compartido', nota: 'FLOVIT recta (fotos)' },
    { hasta: '15:25:00', maquina: 'Recta', skus: ['CUARST'], parte: 'Corpiño', nota: 'CUARST recta corpiño (fotos)' },
    { hasta: '15:37:00', maquina: 'Recta', skus: ['CUARVT', 'FLOVIT', 'CUARST', 'CUADRS'], parte: 'Compartido', nota: 'atraque uno de cada (fotos)' },
    { hasta: '15:55:00', maquina: 'Recta', skus: ['FLONAR', 'CUADAM', 'CUADRD', 'LUNRCH'], parte: 'Compartido', nota: 'atraque uno de cada (fotos)' },
    { hasta: '16:00:29', maquina: 'Recta', skus: [], parte: null, nota: 'Limpieza (gasto general)' },
  ] },
  // 12-nov «Bikinis varias.» (tablet: un solo Recta 07:04:48–10:41:51). Cámaras, Bruno 23-nov.
  // Supuestos confirmados por Bruno 23-nov («sí, está bien; termina 10:41, repartilo»).
  { id: 'cmwdlk24r000008jm9cnf8ml7', desde: '07:04:48', hasta: '10:41:51', total: 217.04, tramos: [
    { hasta: '07:32:00', maquina: 'Recta', skus: ['CUADRV', 'FLOVIT'], parte: 'Compartido', nota: 'atraque NYA cuadrillé rosa y verde + TAYRA flores violetas' }, // ❓ FLOVIT
    { hasta: '07:52:00', maquina: 'Collareta', skus: ['FLOVIT'], parte: 'Compartido', nota: 'ribetes, descose y rehace' }, // ❓ FLOVIT o FLOVIO
    { hasta: '08:11:00', maquina: 'Collareta', skus: ['CAMROS'], parte: 'Compartido', nota: 'TAYRA camuflada collareta' }, // ❓ hora del pase a recta
    { hasta: '08:30:00', maquina: 'Recta', skus: ['CAMROS'], parte: 'Compartido', nota: 'TAYRA camuflada recta' },
    { hasta: '08:46:00', maquina: 'Cortacollareta', skus: ['FLOVIO'], parte: 'Compartido', nota: 'cortacollareta paño flores violetas' },
    { hasta: '09:00:00', maquina: 'Collareta', skus: ['CUAAMT'], parte: 'Corpiño', nota: 'TAYRA cuadrillé amarillo corpiños collareta' },
    { hasta: '09:07:00', maquina: 'Recta', skus: ['CUAAMT'], parte: 'Corpiño', nota: 'TAYRA cuadrillé amarillo atraque' },
    { hasta: '09:18:00', maquina: 'Collareta', skus: ['MAR'], parte: 'Corpiño', nota: 'MADDIE Choco, parte superior del tubo' },
    { hasta: '09:27:00', maquina: 'Cortacollareta', skus: ['VER'], parte: 'Corpiño', nota: 'MADDIE Olive cortacollareta' },
    { hasta: '09:36:00', maquina: 'Collareta', skus: ['VER'], parte: 'Corpiño', nota: 'MADDIE Olive, parte superior del tubo' },
    { hasta: '09:45:00', maquina: 'Recta', skus: ['VER'], parte: 'Corpiño', nota: 'MADDIE Olive atraque' }, // ❓ cuánto de atraque es VER
    { hasta: '10:36:00', maquina: 'Collareta', skus: ['CUARVT'], parte: 'Compartido', nota: 'TAYRA cuadrillé rosa y verde: descose y collareta' },
    { hasta: '10:41:51', maquina: 'Recta', skus: ['CUARVT'], parte: 'Compartido', nota: 'TAYRA cuadrillé rosa y verde: recta hasta el final' },
  ] },
];

const seg = (h: string) => { const [a, b, c] = h.split(':').map(Number); return a * 3600 + b * 60 + (c || 0); };
const hms = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.round(s % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const r2 = (n: number) => Math.round(n * 100) / 100;

async function main() {
  const skus = new Set([...ASIGNAR.map((a) => a.sku), ...PARTIR.flatMap((x) => x.tramos.flatMap((t) => t.skus.map((s) => B + s + '-001')))]);
  for (const sku of skus) {
    const o = await p.ordenProduccion.findFirst({ where: { sku } });
    if (!o || o.estado !== 'COSTURA') throw new Error(`${sku}: no está en costura`);
  }

  const updates: { id: string; data: object }[] = [];
  const creates: object[] = [];

  for (const a of ASIGNAR) {
    const r = await p.tiemposProduccion.findUnique({ where: { id: a.id } });
    if (!r || r.sku) throw new Error(`${a.id}: no está o ya tiene SKU`);
    if (Math.abs(r.minutosNetos - a.total) > 0.05) throw new Error(`${a.id}: los minutos cambiaron (${r.minutosNetos})`);
    console.log(`ASIGNAR ${r.fecha} ${r.horaInicio}–${r.horaFin} ${r.maquina} ${r.minutosNetos} → ${a.sku.slice(8, -4)} (${a.parte})`);
    updates.push({ id: a.id, data: { sku: a.sku, parte: a.parte, detalle: (r.detalle ?? '') + NOTA } });
  }

  for (const x of PARTIR) {
    const r = await p.tiemposProduccion.findUnique({ where: { id: x.id } });
    if (!r || r.sku) throw new Error(`${x.id}: no está o ya tiene SKU`);
    if (r.horaInicio !== x.desde || r.horaFin !== x.hasta) throw new Error(`${x.id}: horario cambió (${r.horaInicio}–${r.horaFin})`);
    if (Math.abs(r.minutosNetos - x.total) > 0.05) throw new Error(`${x.id}: los minutos cambiaron (${r.minutosNetos})`);
    if (x.tramos.at(-1)!.hasta !== x.hasta) throw new Error(`${x.id}: el último tramo no cierra en ${x.hasta}`);
    console.log(`PARTIR ${r.fecha} ${r.horaInicio}–${r.horaFin} ${r.maquina} ${r.minutosNetos} «${r.detalle}»`);
    const piezas: { ini: number; fin: number; maquina: string; sku: string | null; parte: string | null; nota: string }[] = [];
    let ini = seg(x.desde);
    for (const t of x.tramos) {
      const fin = seg(t.hasta);
      if (fin <= ini) throw new Error(`tramo ${t.nota}: hasta ${t.hasta} no avanza`);
      const lista = t.skus.length ? t.skus : [null];
      const paso = (fin - ini) / lista.length;
      lista.forEach((s, i) => piezas.push({ ini: ini + paso * i, fin: ini + paso * (i + 1), maquina: t.maquina, sku: s ? B + s + '-001' : null, parte: s ? t.parte : null, nota: t.nota }));
      ini = fin;
    }
    const suma = r2(piezas.reduce((s, q) => s + (q.fin - q.ini) / 60, 0));
    if (Math.abs(suma - r.minutosNetos) > 0.05) throw new Error(`${x.id}: los tramos suman ${suma}, no ${r.minutosNetos}`);
    const porSku: Record<string, number> = {};
    piezas.forEach((q, i) => {
      const min = r2((q.fin - q.ini) / 60);
      porSku[q.sku?.slice(8, -4) ?? '(libre)'] = r2((porSku[q.sku?.slice(8, -4) ?? '(libre)'] ?? 0) + min);
      console.log(`   ${hms(q.ini)}–${hms(q.fin)} ${q.maquina.padEnd(11)} ${String(min).padStart(6)}  ${q.sku?.slice(8, -4) ?? '(libre)'}${q.parte ? ' ' + q.parte : ''} · ${q.nota}`);
      const data = {
        horaInicio: hms(q.ini), horaFin: hms(q.fin), minutosNetos: min, maquina: q.maquina, sku: q.sku, parte: q.parte,
        detalle: `${r.detalle ?? ''} · ${q.nota}${NOTA}`,
      };
      if (i === 0) updates.push({ id: r.id, data });
      else creates.push({ usuario: r.usuario, actividad: r.actividad, fecha: r.fecha, marca: r.marca, estado: r.estado, cantidad: 0, defectos: 0, lote: null, ...data });
    });
    console.log('   por SKU:', JSON.stringify(porSku), '· suma', suma);
  }

  if (!aplicar) { console.log(`ENSAYO: nada escrito (${updates.length} a modificar, ${creates.length} a crear). Repetir con --aplicar.`); return; }
  await p.$transaction(async (tx) => {
    for (const u of updates) await tx.tiemposProduccion.update({ where: { id: u.id, sku: null }, data: u.data });
    await tx.tiemposProduccion.createMany({ data: creates as never });
  }, { timeout: 60000, maxWait: 20000 });
  console.log(`APLICADO: ${updates.length} modificados, ${creates.length} creados. Releer.`);
}
main().finally(() => p.$disconnect());
