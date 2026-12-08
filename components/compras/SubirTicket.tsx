'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from '@/components/ui/Toaster';
import { openLightbox } from '@/components/ui/Lightbox';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';

// Subir ticket (Bruno, 8-dic-2026): quien compró saca foto al ticket o la factura y
// contesta lo que la foto no dice (si está pagado y para qué es). Proveedor, fecha y
// total se leen de la foto al revisarlo. Abajo, sus tickets con el monto cuando ya
// se revisaron.

interface Ticket {
  id: string;
  fotos: string[];
  estadoPago: 'PAGADA' | 'PENDIENTE' | 'PARCIAL';
  formaPago: string | null;
  paraQue: string;
  proveedorNombre: string | null;
  total: number | null;
  revisado: boolean;
  creadoPorNombre: string;
  creadoAt: string;
}

const fmt$ = (n: number) => `$${Math.round(n).toLocaleString('es-AR')}`;
const fmtFecha = (s: string) => new Date(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });

// Achica la foto antes de subirla: la del celular pesa más de lo que deja subir el servidor.
async function achicar(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const escala = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

export function SubirTicket({ veTodos }: { veTodos: boolean }) {
  const [fotos, setFotos] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const [estadoPago, setEstadoPago] = useState<'PAGADA' | 'PENDIENTE' | null>(null);
  const [formaPago, setFormaPago] = useState('Efectivo');
  const [paraQue, setParaQue] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const cargarLista = () => fetch('/api/tickets').then((r) => (r.ok ? r.json() : [])).then(setTickets);
  useEffect(() => { cargarLista(); }, []);

  const subir = async (files: FileList | null) => {
    if (!files?.length) return;
    setSubiendo(true);
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) { toast.error(`${file.name}: elegí una foto`); continue; }
      const fd = new FormData();
      fd.append('archivo', await achicar(file), file.name.replace(/\.\w+$/, '') + '.jpg');
      fd.append('carpeta', 'tickets');
      const r = await fetch('/api/upload-imagen', { method: 'POST', body: fd });
      const d = await r.json().catch(() => ({}));
      if (r.ok) setFotos((f) => [...f, d.url]);
      else toast.error(d.error || 'No se pudo subir la foto');
    }
    setSubiendo(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  const guardar = async () => {
    if (!fotos.length) { toast.error('Falta la foto del ticket'); return; }
    if (!estadoPago) { toast.error('Falta decir si está pagado'); return; }
    if (!paraQue.trim()) { toast.error('Falta para qué es'); return; }
    setGuardando(true);
    const r = await fetch('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fotos, estadoPago, formaPago: estadoPago === 'PAGADA' ? formaPago : null, paraQue }),
    });
    setGuardando(false);
    if (!r.ok) { const d = await r.json().catch(() => ({})); toast.error(d.error || 'No se pudo guardar'); return; }
    toast.success('Ticket guardado');
    setFotos([]); setEstadoPago(null); setParaQue(''); setFormaPago('Efectivo');
    cargarLista();
  };

  const opcion = (activo: boolean) =>
    `h-11 rounded-xl text-sm font-semibold border transition ${activo ? 'bg-stone-900 border-stone-900 text-white' : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'}`;

  return (
    <div className="space-y-8">
      <div className="max-w-md space-y-4">
        <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => subir(e.target.files)} />
        {fotos.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {fotos.map((url) => (
              <div key={url} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="Foto del ticket" onClick={() => openLightbox([url])} className="w-20 h-28 object-cover rounded-lg border border-stone-200 cursor-zoom-in" />
                <button type="button" aria-label="Quitar foto" onClick={() => setFotos((f) => f.filter((x) => x !== url))}
                  className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-white border border-stone-300 text-stone-600 text-sm leading-none">×</button>
              </div>
            ))}
          </div>
        )}
        <button type="button" onClick={() => inputRef.current?.click()} disabled={subiendo}
          className={`w-full ${fotos.length ? 'h-12' : 'h-36'} rounded-2xl border-2 border-dashed border-stone-300 hover:border-amber-400 bg-white flex flex-col items-center justify-center gap-1 text-sm font-semibold text-stone-600 transition disabled:opacity-60`}>
          {subiendo ? 'Subiendo…' : fotos.length ? '+ Otra foto del mismo ticket' : 'Sacar foto o elegir archivo'}
          {!fotos.length && !subiendo && <span className="text-xs font-normal text-stone-500">Podés subir más de una</span>}
        </button>

        <p className="text-sm text-stone-600">Proveedor, fecha y total los leemos de la foto. Contanos lo que el ticket no dice:</p>

        <div>
          <span className="text-xs font-semibold text-stone-600 mb-1.5 block">¿Ya está pagado?</span>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={opcion(estadoPago === 'PAGADA')} onClick={() => setEstadoPago('PAGADA')}>Sí, pagado</button>
            <button type="button" className={opcion(estadoPago === 'PENDIENTE')} onClick={() => setEstadoPago('PENDIENTE')}>Pendiente de pago</button>
          </div>
        </div>
        {estadoPago === 'PAGADA' && (
          <Select label="Cómo se pagó" fullWidth value={formaPago} onChange={(e) => setFormaPago(e.target.value)}>
            <option>Efectivo</option>
            <option>Transferencia</option>
            <option>Tarjeta</option>
          </Select>
        )}
        <Textarea label="Para qué es (marca y producto)" fullWidth rows={2} value={paraQue} onChange={(e) => setParaQue(e.target.value)}
          placeholder="Ej: cordón verde y punteras para las bermudas de Stunned" className="resize-none" />

        <Button className="w-full" size="lg" onClick={guardar} disabled={guardando || subiendo}>
          {guardando ? 'Guardando…' : 'Guardar ticket'}
        </Button>
      </div>

      <div>
        <h2 className="text-base font-bold text-stone-900 mb-3">{veTodos ? 'Tickets' : 'Mis tickets'}</h2>
        {tickets === null ? (
          <p className="text-sm text-stone-500">Cargando…</p>
        ) : tickets.length === 0 ? (
          <p className="text-sm text-stone-500">Todavía no hay tickets.</p>
        ) : (
          <ul className="space-y-2 max-w-2xl">
            {tickets.map((t) => (
              <li key={t.id} className="flex items-center gap-3 bg-white border border-stone-200 rounded-xl p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={t.fotos[0]} alt="Foto del ticket" onClick={() => openLightbox(t.fotos)} className="w-11 h-14 object-cover rounded-md border border-stone-200 cursor-zoom-in shrink-0" />
                <div className="flex-1 min-w-0 text-sm">
                  <div className="font-semibold text-stone-900 truncate">{t.proveedorNombre ?? t.paraQue}</div>
                  <div className="text-stone-500 truncate">
                    {fmtFecha(t.creadoAt)}{veTodos ? ` · ${t.creadoPorNombre}` : ''} · {t.estadoPago === 'PAGADA' ? `Pagado${t.formaPago ? ` (${t.formaPago.toLowerCase()})` : ''}` : 'Pendiente de pago'}
                    {t.proveedorNombre ? ` · ${t.paraQue}` : ''}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-semibold tabular-nums text-stone-900">{t.total != null ? fmt$(t.total) : '—'}</div>
                  <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-semibold ${t.revisado ? 'bg-stone-100 text-stone-600' : 'bg-amber-100 text-amber-800'}`}>
                    {t.revisado ? 'Revisado' : 'Sin revisar'}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
