import type { ReactNode } from 'react'

/** Marco común del catálogo: una sección por tipo de componente y una fila por variante. */
export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h2 className="px-1 pb-2 text-[13px] font-semibold text-pulso-muted">{titulo}</h2>
      <div className="flex flex-col divide-y divide-black/[0.05] rounded-[14px] border border-black/[0.06] bg-white px-5 shadow-[0_1px_2px_rgba(0,36,87,0.04)]">{children}</div>
    </section>
  )
}

export function Fila({ rotulo, nota, children }: { rotulo: string; nota?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-16 grid-cols-[220px_minmax(0,1fr)] items-center gap-6 py-4">
      <div className="flex flex-col">
        <span className="text-[13px] font-medium">{rotulo}</span>
        {nota ? <span className="text-xs text-pulso-muted">{nota}</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

/** Cabecera de la pantalla del catálogo, igual en las dos versiones. */
export function CabeceraCatalogo() {
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-[18px] font-semibold">Componentes estándar</h1>
      <p className="text-[13px] text-pulso-muted">Botones, selectores, campos y paneles de frontend/src/components, cada uno con su nombre en la app.</p>
    </header>
  )
}
