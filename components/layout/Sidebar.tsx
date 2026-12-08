'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { NuestrasApps } from './NuestrasApps';
import { NavIcon, type NavIconName } from './NavIcon';

interface SidebarProps {
  permisos: string[];
  nombre:   string;
  rol:      string;
}

interface SubItem {
  label: string; href: string; nuevoHref?: string; seccion?: string | string[];
  /** Otras rutas que marcan este ítem (las pestañas que agrupa). Un prefijo con `/` final abarca lo de abajo. */
  incluye?: string[];
  /** Sólo lo ve un admin (plata de una persona: el permiso `costos` no alcanza). */
  soloAdmin?: boolean;
}

// seccion puede ser una key o varias (OR) para módulos de unión (ej. Compras).
const tienePermiso = (permisos: string[], seccion?: string | string[]) =>
  seccion == null ? true : Array.isArray(seccion) ? seccion.some((s) => permisos.includes(s)) : permisos.includes(seccion);

const NAV: { label: string; href: string; icon: NavIconName; seccion: string | string[]; sub: SubItem[] }[] = [
  {
    label: 'Inicio',
    href: '/dashboard',
    icon: 'inicio',
    seccion: 'dashboard',
    sub: [],
  },
  {
    label: 'Diseño',
    href: '/diseno',
    icon: 'diseno',
    seccion: 'diseno',
    sub: [
      { label: 'Proyectos', href: '/diseno', nuevoHref: '/diseno/nuevo' },
      { label: 'Moodboard', href: '/diseno/moodboard' },
      { label: 'Lanzamientos', href: '/diseno/lanzamientos' },
      { label: 'Molderías', href: '/diseno/molderias' },
    ],
  },
  {
    label: 'Inventario',
    href: '/inventario',
    icon: 'inventario',
    seccion: 'insumos',
    sub: [
      { label: 'Telas',              href: '/inventario' },
      { label: 'Avíos',              href: '/inventario/catalogo/avios' },
      { label: 'Rollos',             href: '/inventario/rollos' },
      { label: 'Movimientos',        href: '/inventario/movimientos' },
      { label: 'Ajustes',            href: '/inventario/ajustes' },
      { label: 'Producto terminado', href: '/inventario/terminado', seccion: 'produccion' },
      { label: 'Nuevo insumo',       href: '/inventario/catalogo', nuevoHref: '/inventario/catalogo/avios' },
    ],
  },
  {
    // Sección propia (y no un ítem de Producción) para que se pueda dar sola:
    // quien retira tela para muestras no necesita ver órdenes ni cortes.
    label: 'Retiro de tela',
    href: '/muestras',
    icon: 'tijera',
    seccion: ['muestras', 'produccion'],
    sub: [],
  },
  {
    label: 'Compras',
    href: '/compras',
    icon: 'compras',
    seccion: ['insumos', 'gastos'],
    sub: [
      { label: 'Todas',            href: '/compras', nuevoHref: '/compras/nueva', seccion: ['insumos', 'gastos'] },
      { label: 'Cuentas por pagar', href: '/compras/cuentas-por-pagar', seccion: ['insumos', 'gastos'] },
    ],
  },
  {
    label: 'Subir ticket',
    href: '/tickets',
    icon: 'compras',
    seccion: 'tickets',
    sub: [],
  },
  {
    label: 'Producción',
    href: '/produccion',
    icon: 'produccion',
    seccion: 'produccion',
    sub: [
      // 8 → 4 (oct-2026): Cortadores y Reportes agrupan sus pantallas con pestañas
      // (components/produccion/PestanasProduccion.tsx). Órdenes se queda con el resto de /produccion.
      { label: 'Órdenes',          href: '/produccion', seccion: 'produccion', incluye: ['/produccion/'] },
      { label: 'Cortadores',       href: '/produccion/cortadores', seccion: 'produccion', incluye: ['/produccion/cortadores/', '/produccion/cuenta-cortadores', '/produccion/pagos-cortes', '/produccion/fichas'] },
      { label: 'Tiempos',          href: '/tiempos', seccion: 'produccion' },
      { label: 'Pago de horas',    href: '/produccion/pago-horas', seccion: 'costos', soloAdmin: true },
      { label: 'Reportes',         href: '/produccion/reportes', seccion: 'produccion', incluye: ['/produccion/reportes/', '/produccion/solicitudes-cambio'] },
    ],
  },
  {
    label: 'Estampería',
    href: '/estamperia',
    icon: 'estamperia',
    seccion: 'estamperia',
    sub: [
      { label: 'Catálogo',            href: '/estamperia', seccion: 'estamperia' },
      { label: 'Tiempos de estampado', href: '/estamperia/tiempos', seccion: 'estamperia' },
      { label: 'Tablet estampado',    href: '/estampado', seccion: 'estamperia' },
    ],
  },
  {
    label: 'Reposición',
    href: '/reposicion',
    icon: 'reposicion',
    seccion: 'reposicion',
    sub: [
      { label: 'Qué estampar',        href: '/reposicion' },
      { label: 'Órdenes de estampa',  href: '/reposicion/ordenes' },
      { label: 'Vincular productos',  href: '/reposicion/vincular' },
    ],
  },
  {
    label: 'Calculadora',
    href: '/calculadora',
    icon: 'calculadora',
    seccion: ['calculadora', 'costos'],
    sub: [
      { label: 'Corridas de muestra', href: '/calculadora' },
      { label: 'Procesos por prenda', href: '/calculadora/procesos' },
    ],
  },
  {
    label: 'Costos',
    href: '/costos',
    icon: 'costos',
    seccion: 'costos',
    sub: [
      { label: 'Escandallos',           href: '/costos' },
      { label: 'Productos con estampa', href: '/costos/estampados' },
      { label: 'Pasajes a la marca',    href: '/costos/pasajes' },
      { label: 'Parámetros de costo',   href: '/costos/parametros' },
      { label: 'Catálogos',             href: '/costos/catalogos' },
    ],
  },
  {
    label: 'Precios',
    href: '/precios',
    icon: 'precios',
    seccion: 'precios',
    sub: [
      { label: 'Resumen',                    href: '/precios' },
      { label: 'Lista de precios',           href: '/precios/lista' },
      { label: 'Comisiones y medios de pago', href: '/precios/comisiones' },
      { label: 'Descuentos / Sale',           href: '/precios/sale' },
    ],
  },
  {
    label: 'Gastos',
    href: '/gastos',
    icon: 'gastos',
    seccion: 'gastos',
    sub: [],
  },
  {
    label: 'Mis cortes',
    href: '/cortador',
    icon: 'tijera',
    seccion: 'cortador',
    sub: [],
  },
  {
    label: 'Configuración',
    href: '/configuracion',
    icon: 'configuracion',
    seccion: ['configuracion', 'usuarios', 'cortadores', 'motivos', 'proveedores'],
    sub: [
      { label: 'Usuarios',            href: '/configuracion/usuarios', seccion: 'usuarios' },
      { label: 'Cortadores',          href: '/configuracion/cortadores', seccion: 'cortadores' },
      { label: 'Proveedores',         href: '/configuracion/proveedores', seccion: 'proveedores' },
      { label: 'Motivos de descarte', href: '/configuracion/motivos-descarte', seccion: 'motivos' },
    ],
  },
];

export function Sidebar({ permisos, nombre, rol }: SidebarProps) {
  const pathname = usePathname();
  const router   = useRouter();
  const [open, setOpen] = useState(false);

  const visible = NAV.filter((item) => tienePermiso(permisos, item.seccion));

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);

  // Qué sub-ítem marcar: el que coincide con la ruta MÁS LARGA (su `href` o algo de `incluye`).
  // Así /produccion/fichas es de Cortadores aunque Órdenes abarque todo '/produccion/'.
  const largoCoincidencia = (s: SubItem) => Math.max(0, ...[s.href, ...(s.incluye ?? [])]
    .filter((p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : p + '/'))
    .map((p) => p.length));
  const subActivo = (subs: SubItem[], s: SubItem) => {
    const mejor = Math.max(...subs.map(largoCoincidencia));
    return mejor > 0 && largoCoincidencia(s) === mejor;
  };

  // Acordeón: qué secciones están desplegadas. La sección activa arranca (y se mantiene) abierta.
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (href: string) => setExpanded((prev) => {
    const n = new Set(prev);
    n.has(href) ? n.delete(href) : n.add(href);
    return n;
  });
  useEffect(() => {
    const act = visible.find((i) => i.sub.length > 0 && isActive(i.href));
    if (act) setExpanded((prev) => prev.has(act.href) ? prev : new Set(prev).add(act.href));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  const close = () => setOpen(false);

  // Contenido compartido por el sidebar fijo (desktop) y el drawer (mobile).
  const content = (
    <>
      <div className="px-6 py-5 border-b border-stone-800">
        <p className="text-amber-400 text-xs font-bold uppercase tracking-widest">Areben</p>
        <p className="text-stone-400 text-xs mt-2 truncate">{nombre}</p>
      </div>

      <nav className="flex-1 px-2 py-2.5 space-y-px overflow-y-auto">
        {visible.map((item) => {
          const active = isActive(item.href);
          const tieneSub = item.sub.length > 0;
          const abierto = expanded.has(item.href);
          const headerClass = `group/nav flex items-center gap-2.5 px-2.5 h-[34px] rounded-lg text-[13.5px] font-medium transition-colors ${
            active
              ? 'bg-amber-400/[.12] text-amber-400'
              : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/60'
          }`;
          const iconClass = `w-[17px] h-[17px] ${active ? 'text-amber-400' : 'text-stone-500 group-hover/nav:text-stone-300'}`;
          return (
            <div key={item.href}>
              {tieneSub ? (
                <button
                  type="button"
                  onClick={() => toggle(item.href)}
                  aria-expanded={abierto}
                  className={`w-full text-left ${headerClass}`}
                >
                  <NavIcon name={item.icon} className={iconClass} />
                  <span className="flex-1">{item.label}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden
                    className={`w-3.5 h-3.5 flex-shrink-0 text-stone-600 transition-transform ${abierto ? 'rotate-90' : ''}`}><path d="m9 6 6 6-6 6" /></svg>
                </button>
              ) : (
                <Link
                  href={item.href}
                  onClick={close}
                  aria-current={active ? 'page' : undefined}
                  className={headerClass}
                >
                  <NavIcon name={item.icon} className={iconClass} />
                  <span className="flex-1">{item.label}</span>
                </Link>
              )}

              {tieneSub && abierto && (
                <div className="ml-[18px] mt-0.5 mb-1.5 pl-3 border-l border-stone-800 space-y-px">
                  {item.sub.filter((s) => tienePermiso(permisos, s.seccion ?? item.seccion) && (!s.soloAdmin || rol === 'admin')).map((s, _i, subs) => ({ ...s, activo: subActivo(subs, s) })).map((s) => (
                    <div key={s.href} className="flex items-center gap-2 group">
                      <Link
                        href={s.href}
                        onClick={close}
                        aria-current={s.activo ? 'page' : undefined}
                        className={`relative flex-1 flex items-center px-2.5 h-[30px] rounded-md text-[12.5px] transition-colors ${
                          s.activo
                            ? 'text-amber-400 font-semibold before:absolute before:-left-[13px] before:top-[7px] before:bottom-[7px] before:w-0.5 before:rounded before:bg-amber-400'
                            : 'text-stone-400 font-medium group-hover:text-stone-200'
                        }`}
                      >
                        {s.label}
                      </Link>
                      {s.nuevoHref && (
                        <Link
                          href={s.nuevoHref}
                          onClick={close}
                          title="Nuevo ítem"
                          className="px-2 py-1 rounded-md text-stone-600 hover:text-amber-400 hover:bg-stone-800 transition text-xs font-bold"
                        >
                          +
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-stone-800 space-y-1">
        <NuestrasApps onNavegar={close} />
        <button
          onClick={handleLogout}
          className="w-full px-3 py-2 rounded-lg text-xs font-medium text-stone-400 hover:text-stone-200 hover:bg-stone-800/60 transition text-left"
        >
          Cerrar sesión
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Topbar mobile (solo < md) */}
      <header className="md:hidden fixed top-0 inset-x-0 z-40 h-14 bg-stone-900 flex items-center gap-3 px-4 print:hidden">
        <button
          onClick={() => setOpen(true)}
          aria-label="Abrir menú"
          aria-expanded={open}
          className="text-stone-300 hover:text-white text-2xl leading-none p-1 -ml-1"
        >
          ☰
        </button>
        <p className="text-amber-400 text-sm font-bold uppercase tracking-widest">Areben</p>
      </header>

      {/* Overlay del drawer */}
      {open && (
        <div
          onClick={close}
          aria-hidden
          className="md:hidden fixed inset-0 z-40 bg-black/50 print:hidden"
        />
      )}

      {/* Drawer mobile */}
      <aside
        className={`md:hidden fixed inset-y-0 left-0 z-50 w-64 bg-stone-900 flex flex-col transition-transform duration-200 print:hidden ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {content}
      </aside>

      {/* Sidebar fijo (md+) */}
      <aside className="hidden md:flex w-56 bg-stone-900 flex-col h-full shrink-0 print:hidden">
        {content}
      </aside>
    </>
  );
}
