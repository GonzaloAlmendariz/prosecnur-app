import { useState, type ReactNode } from 'react'

import { Fila, Seccion } from './catalogo'

// Elementos sin vidrio en las dos versiones: estados, progreso, tabla y textos. La librería no tiene
// equivalente o su regla es dejarlos planos (el vidrio va en los controles).

const TONOS = [
  ['neutral', 'Borrador', 'bg-black/[0.05] text-pulso-muted'],
  ['info', 'En campo', 'bg-[#e8effa] text-[#1d4f91]'],
  ['success', 'Completo', 'bg-pulso-exito-bg text-pulso-exito'],
  ['warn', 'Con avisos', 'bg-pulso-aviso-bg text-pulso-aviso'],
  ['danger', 'Con errores', 'bg-pulso-error-bg text-pulso-error'],
] as const

export function FilasDeEstado({ lateral }: { lateral: (abrir: () => void) => ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <Seccion titulo="Estado y progreso (EstadoChip, BarraDeAvance, StageStepper, JobProgress, Skeleton, Tooltip)">
        <Fila rotulo="Chip de estado" nota="cinco tonos: neutral, info, success, warn, danger">
          {TONOS.map(([t, l, c]) => (
            <span key={t} className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ${c}`}>
              <span aria-hidden className="size-1.5 rounded-full bg-current" />
              {l}
            </span>
          ))}
        </Fila>
        <Fila rotulo="Barra de avance" nota="BarraDeAvance">
          <div className="flex w-80 flex-col gap-1.5">
            <div className="flex justify-between text-xs"><span>Encuestas logradas</span><span className="tabular-nums text-pulso-muted">511 de 1000</span></div>
            <div className="h-1.5 rounded-full bg-black/[0.06]"><div className="h-1.5 w-[51%] rounded-full bg-pulso-navy" /></div>
          </div>
        </Fila>
        <Fila rotulo="Pasos" nota="StageStepper y PasosDeDialogo">
          {['Carga', 'Validación', 'Codificación', 'Analítica'].map((p, i) => (
            <div key={p} className="flex items-center gap-2">
              <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${i < 2 ? 'bg-pulso-navy text-white' : i === 2 ? 'border-2 border-pulso-navy text-pulso-navy' : 'bg-black/[0.06] text-pulso-muted'}`}>{i + 1}</span>
              <span className={`text-[13px] ${i === 2 ? 'font-semibold' : 'text-pulso-muted'}`}>{p}</span>
              {i < 3 ? <span aria-hidden className="h-px w-6 bg-black/[0.12]" /> : null}
            </div>
          ))}
        </Fila>
        <Fila rotulo="Trabajo en curso" nota="JobProgress">
          <div className="flex w-80 items-center gap-3 text-[13px]">
            <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-black/[0.1] border-t-pulso-navy" />
            <span>Generando PPT, lámina 12 de 40</span>
          </div>
        </Fila>
        <Fila rotulo="Carga" nota="Skeleton">
          <div className="flex w-80 flex-col gap-2">
            <span className="h-3 w-3/4 animate-pulse rounded bg-black/[0.07]" />
            <span className="h-3 w-1/2 animate-pulse rounded bg-black/[0.07]" />
          </div>
        </Fila>
        <Fila rotulo="Ayuda al pasar" nota="Tooltip">
          <span className="group relative inline-flex">
            <span className="cursor-help border-b border-dashed border-pulso-muted text-[13px]">Tasa de rechazo</span>
            <span className="pointer-events-none absolute top-7 left-0 z-20 w-56 rounded-lg bg-pulso-text px-3 py-2 text-xs text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100">Rechazos sobre contactos efectivos.</span>
          </span>
        </Fila>
        <Fila rotulo="Panel lateral" nota="Sideover">{lateral(() => setAbierto(true))}</Fila>
      </Seccion>
      {abierto ? (
        <div className="fixed inset-0 z-40 bg-[rgba(15,23,42,0.18)]" onClick={() => setAbierto(false)}>
          <aside className="absolute top-0 right-0 flex h-full w-[380px] animate-[entrar_200ms_ease-out] flex-col gap-3 border-l border-pulso-border bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <strong className="text-[15px] font-semibold">Detalle del aula AU-104</strong>
            <span className="text-[13px] text-pulso-muted">Panel lateral para ver o editar un registro sin dejar la vista.</span>
            <button className="mt-auto h-8 self-end rounded-lg border border-pulso-border px-3 text-[13px]" onClick={() => setAbierto(false)}>Cerrar</button>
          </aside>
        </div>
      ) : null}
    </>
  )
}

export function FilasDeTabla({ panel }: { panel: string }) {
  const [elegida, setElegida] = useState(1)
  const filas = [['AU-101', 'Ingeniería', 2], ['AU-104', 'Derecho', 21], ['AU-108', 'Medicina', 22]] as const
  return (
    <Seccion titulo="Tabla (PulsoTable)">
      <Fila rotulo="Tabla con orden y selección" nota="cabecera fija, fila elegida, orden por columna">
        <div className={`w-full overflow-hidden ${panel}`}>
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-pulso-muted">
                <th className="border-b border-black/[0.06] px-3 py-2 font-semibold">Código</th>
                <th className="border-b border-black/[0.06] px-3 py-2 font-semibold">Facultad</th>
                <th className="border-b border-black/[0.06] px-3 py-2 text-right font-semibold">Logradas ↓</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(([c, f, n], i) => (
                <tr key={c} onClick={() => setElegida(i)} className={`cursor-pointer ${i === elegida ? 'bg-black/[0.04]' : 'hover:bg-black/[0.02]'}`}>
                  <td className="border-b border-black/[0.05] px-3 py-2">{c}</td>
                  <td className="border-b border-black/[0.05] px-3 py-2">{f}</td>
                  <td className="border-b border-black/[0.05] px-3 py-2 text-right tabular-nums">{n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Fila>
    </Seccion>
  )
}
