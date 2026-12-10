// Controles con el estilo actual de Prosecnur (tokens de frontend/src/app/tokens.css): controles de
// 28 a 32 px, radio de 8 px, borde fino, sin sombra en los controles. Sirven solo para comparar.

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

export function Boton({ children, primario = false, onClick }: { children: ReactNode; primario?: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        primario
          ? 'inline-flex h-8 items-center gap-2 rounded-lg border border-pulso-navy bg-pulso-navy px-4 text-[13px] font-semibold text-white hover:bg-[#001b42]'
          : 'inline-flex h-8 items-center gap-2 rounded-lg border border-pulso-border bg-white px-3 text-[13px] font-medium text-pulso-text hover:border-pulso-borde-fuerte'
      }
    >
      {children}
    </button>
  )
}

export function Segmentado<T extends string>({ opciones, valor, onCambio, rotulo }: { opciones: { value: T; label: string }[]; valor: T; onCambio: (v: T) => void; rotulo: string }) {
  return (
    <div role="tablist" aria-label={rotulo} className="inline-flex h-8 items-center gap-0.5 rounded-lg bg-[#e9edf3] p-0.5">
      {opciones.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === valor}
          onClick={() => onCambio(o.value)}
          className={`h-7 rounded-md px-3 text-[13px] transition-colors duration-150 ${o.value === valor ? 'bg-white font-semibold text-pulso-text shadow-[0_1px_2px_rgba(0,36,87,0.08)]' : 'text-pulso-muted hover:text-pulso-text'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[14px] border border-pulso-border bg-white ${className}`}>{children}</div>
}

export function Selector({ rotulo, valor, opciones, onCambio, ancho = 'w-56' }: { rotulo: string; valor: string; opciones: { value: string; label: string }[]; onCambio: (v: string) => void; ancho?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${ancho}`}>
      <span className="text-xs font-medium text-pulso-muted">{rotulo}</span>
      <select
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        className="h-8 rounded-lg border border-pulso-border bg-white px-2.5 text-[13px] text-pulso-text outline-none focus:border-pulso-navy"
      >
        {opciones.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  )
}

export function Interruptor({ rotulo, activo, onCambio }: { rotulo: string; activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[13px]">
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        onClick={() => onCambio(!activo)}
        className={`relative h-[18px] w-8 rounded-full transition-colors duration-150 ${activo ? 'bg-pulso-navy' : 'bg-[#cbd5e4]'}`}
      >
        <span className={`absolute top-0.5 left-0 size-[14px] rounded-full bg-white transition-transform duration-150 ${activo ? 'translate-x-[16px]' : 'translate-x-0.5'}`} />
      </button>
      {rotulo}
    </label>
  )
}

/** Panel que se abre bajo su botón, como los popovers de Radix de la app. */
export function Desplegable({ boton, children, abierto, onAbierto }: { boton: ReactNode; children: ReactNode; abierto: boolean; onAbierto: (v: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && onAbierto(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onAbierto(false)
    document.addEventListener('pointerdown', fuera)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', fuera)
      document.removeEventListener('keydown', esc)
    }
  }, [abierto, onAbierto])
  return (
    <div ref={ref} className="relative">
      <div onClick={() => onAbierto(!abierto)}>{boton}</div>
      {abierto ? (
        <div className="absolute top-10 right-0 z-30 flex w-72 origin-top-right animate-[aparecer_150ms_ease-out] flex-col gap-3 rounded-xl border border-pulso-border bg-white p-4 shadow-[0_14px_30px_rgba(0,36,87,0.12)]">
          {children}
        </div>
      ) : null}
    </div>
  )
}

export function Dialogo({ abierto, titulo, descripcion, accion, onAccion, onCerrar }: { abierto: boolean; titulo: string; descripcion: string; accion: string; onAccion: () => void; onCerrar: () => void }) {
  if (!abierto) return null
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-[rgba(15,23,42,0.32)]" onClick={onCerrar}>
      <div role="dialog" aria-modal className="flex w-[400px] animate-[aparecer_150ms_ease-out] flex-col gap-2 rounded-2xl bg-white p-5 shadow-[0_24px_60px_rgba(0,36,87,0.14)]" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-[15px] font-semibold">{titulo}</h2>
        <p className="text-[13px] text-pulso-muted">{descripcion}</p>
        <div className="mt-3 flex justify-end gap-2">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton primario onClick={() => { onAccion(); onCerrar() }}>{accion}</Boton>
        </div>
      </div>
    </div>
  )
}

type Aviso = { id: number; titulo: string; detalle?: string }
const AvisosCtx = createContext<(titulo: string, detalle?: string) => void>(() => {})

/** Avisos abajo a la derecha que se van solos a los 4 s. */
export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const avisar = (titulo: string, detalle?: string) => {
    const id = Date.now()
    setAvisos((a) => [...a, { id, titulo, detalle }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 4000)
  }
  return (
    <AvisosCtx.Provider value={avisar}>
      {children}
      <div className="pointer-events-none fixed right-5 bottom-14 z-50 flex flex-col gap-2">
        {avisos.map((a) => (
          <div key={a.id} className="w-72 animate-[aparecer_150ms_ease-out] rounded-xl border border-pulso-border bg-white px-4 py-3 text-[13px] shadow-[0_6px_18px_rgba(0,36,87,0.08)]">
            <strong className="font-semibold">{a.titulo}</strong>
            {a.detalle ? <p className="text-pulso-muted">{a.detalle}</p> : null}
          </div>
        ))}
      </div>
    </AvisosCtx.Provider>
  )
}

export const useAvisar = () => useContext(AvisosCtx)

/** Barra del módulo: fondo blanco y una línea abajo, como el top bar actual (ADR 0042). */
export function BarraModulo({ color, modulo, contexto, centro, acciones }: { color: string; modulo: string; contexto: string; centro: ReactNode; acciones: ReactNode }) {
  return (
    <header className="flex h-12 items-center gap-3 border-b border-pulso-border bg-white px-5">
      <div className="flex items-center gap-2 pr-4">
        <span aria-hidden className="size-2.5 rounded-full" style={{ background: color }} />
        <span className="text-[15px] font-semibold">{modulo}</span>
        <span className="text-[13px] text-pulso-muted">{contexto}</span>
      </div>
      <div className="mx-auto">{centro}</div>
      <div className="flex items-center gap-2">{acciones}</div>
    </header>
  )
}

export function CifraActual({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <Tarjeta className="flex flex-col gap-1 px-4 py-3">
      <span className="text-xs text-pulso-muted">{rotulo}</span>
      <strong className="text-[20px] font-semibold tabular-nums">{valor}</strong>
    </Tarjeta>
  )
}
