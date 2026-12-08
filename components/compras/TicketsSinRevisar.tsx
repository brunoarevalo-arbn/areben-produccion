'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { openLightbox } from '@/components/ui/Lightbox';

// Arriba de Compras: los tickets subidos en foto que todavía no se revisaron. Los lee
// una sesión de Claude desde la foto, propone si es compra de insumos, gasto de
// producción o gasto de desarrollo, y con el OK de Bruno se guardan.
interface Ticket {
  id: string; fotos: string[]; estadoPago: string; formaPago: string | null;
  paraQue: string; creadoPorNombre: string; creadoAt: string;
}

export function TicketsSinRevisar() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  useEffect(() => { fetch('/api/tickets?sinRevisar=1').then((r) => (r.ok ? r.json() : [])).then(setTickets); }, []);
  if (!tickets.length) return null;

  return (
    <div className="mb-6 bg-white border border-amber-200 rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-sm font-semibold">Sin revisar · {tickets.length}</span>
        <Link href="/tickets" className="text-sm text-amber-700 hover:text-amber-800">Ver todos los tickets</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[560px]">
          <thead>
            <tr className="text-left text-xs text-stone-500">
              <th className="py-1.5 pr-3 font-semibold">Ticket</th>
              <th className="py-1.5 pr-3 font-semibold">Fecha</th>
              <th className="py-1.5 pr-3 font-semibold">Para qué es</th>
              <th className="py-1.5 pr-3 font-semibold">Responsable</th>
              <th className="py-1.5 font-semibold">Pago</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t.id} className="border-t border-stone-100">
                <td className="py-2 pr-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.fotos[0]} alt="Foto del ticket" onClick={() => openLightbox(t.fotos)} className="w-9 h-12 object-cover rounded-md border border-stone-200 cursor-zoom-in" />
                </td>
                <td className="py-2 pr-3 text-stone-600">{new Date(t.creadoAt).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })}</td>
                <td className="py-2 pr-3 text-stone-800">{t.paraQue}</td>
                <td className="py-2 pr-3 text-stone-600">{t.creadoPorNombre}</td>
                <td className="py-2 text-stone-600">{t.estadoPago === 'PAGADA' ? `Pagado${t.formaPago ? ` (${t.formaPago.toLowerCase()})` : ''}` : 'Pendiente de pago'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-stone-500">Los revisa Claude desde una sesión: lee la foto, propone si es compra de insumos, gasto de producción o gasto de desarrollo, y con tu OK se guardan.</p>
    </div>
  );
}
