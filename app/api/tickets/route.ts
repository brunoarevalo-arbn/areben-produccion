import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAlguno, getPermisos } from '@/lib/auth';

// Tickets de compra subidos en foto. Sube quien tenga `tickets` (o `insumos`/`gastos`).
// Quien sólo tiene `tickets` ve los suyos; con `insumos` o `gastos` se ven todos.
const PERMISOS_TICKET = ['tickets', 'insumos', 'gastos'] as const;
const URL_BLOB = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/tickets\//i;

export async function GET(req: NextRequest) {
  const session = await requireAlguno(req, [...PERMISOS_TICKET]);
  if (!session) return NextResponse.json({ error: 'Sin acceso' }, { status: 403 });
  const permisos = await getPermisos(session);
  const veTodos = permisos.includes('insumos') || permisos.includes('gastos');
  const sinRevisar = req.nextUrl.searchParams.get('sinRevisar') === '1';

  const tickets = await prisma.ticketCompra.findMany({
    where: { ...(veTodos ? {} : { creadoPor: session.id }), ...(sinRevisar ? { revisado: false } : {}) },
    orderBy: { creadoAt: 'desc' },
    take: 100,
  });
  return NextResponse.json(tickets.map((t) => ({ ...t, total: t.total == null ? null : Number(t.total) })));
}

export async function POST(req: NextRequest) {
  const session = await requireAlguno(req, [...PERMISOS_TICKET]);
  if (!session) return NextResponse.json({ error: 'Sin acceso' }, { status: 403 });
  const body = await req.json().catch(() => null);

  const fotos: unknown = body?.fotos;
  if (!Array.isArray(fotos) || fotos.length === 0) return NextResponse.json({ error: 'Falta la foto del ticket' }, { status: 400 });
  if (fotos.length > 10 || !fotos.every((f) => typeof f === 'string' && URL_BLOB.test(f))) {
    return NextResponse.json({ error: 'Fotos no válidas' }, { status: 400 });
  }
  const estadoPago = body?.estadoPago;
  if (estadoPago !== 'PAGADA' && estadoPago !== 'PENDIENTE') return NextResponse.json({ error: 'Falta decir si está pagado' }, { status: 400 });
  const paraQue = typeof body?.paraQue === 'string' ? body.paraQue.trim() : '';
  if (!paraQue) return NextResponse.json({ error: 'Falta para qué es' }, { status: 400 });
  const formaPago = estadoPago === 'PAGADA' && typeof body?.formaPago === 'string' && body.formaPago.trim() ? body.formaPago.trim() : null;

  const ticket = await prisma.ticketCompra.create({
    data: { fotos: fotos as string[], estadoPago, formaPago, paraQue: paraQue.slice(0, 500), creadoPor: session.id, creadoPorNombre: session.nombre },
  });
  return NextResponse.json({ id: ticket.id }, { status: 201 });
}
