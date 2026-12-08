import { requirePaginaAlguno } from '@/lib/page-guard';
import { getPermisos } from '@/lib/auth';
import { PageHeader } from '@/components/ui/PageHeader';
import { SubirTicket } from '@/components/compras/SubirTicket';

export const dynamic = 'force-dynamic';

// Fuera de /compras a propósito: ese layout pide `insumos` o `gastos`, y quien sube
// tickets (Stefania) sólo tiene `tickets`.
export default async function TicketsPage() {
  const session = await requirePaginaAlguno(['tickets', 'insumos', 'gastos']);
  const permisos = await getPermisos(session);
  const veTodos = permisos.includes('insumos') || permisos.includes('gastos');
  return (
    <div className="p-4 sm:p-8 max-w-4xl">
      <PageHeader eyebrow="Compras" title="Subir ticket" subtitle="Sacale foto al ticket o la factura de lo que compraste. Con eso alcanza." />
      <SubirTicket veTodos={veTodos} />
    </div>
  );
}
