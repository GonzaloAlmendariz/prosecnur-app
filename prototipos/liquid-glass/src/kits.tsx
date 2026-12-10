// Dos juegos de controles con la misma interfaz: el de la librería de vidrio y el del estilo actual.
// Una pantalla escrita contra `Kit` se ve en los dos estilos sin repetir su contenido.

import { HugeiconsIcon } from '@hugeicons/react'
import { useState, type ReactNode } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'

import { Dialogo, Interruptor, Segmentado, useAvisar } from './actual/ui'
import { OPTICA_CONTROLES } from './optica'
import { OPTICA_SUAVE } from './pantallas/MonitoreoVidrio'

type Icono = Parameters<typeof HugeiconsIcon>[0]['icon']
export type Opcion = { value: string; label: string }

export type Kit = {
  nombre: 'vidrio' | 'actual'
  /** Fondo de la pantalla y clase de los paneles planos. */
  fondo: string
  panel: string
  Boton: (p: { children?: ReactNode; tipo?: 'principal' | 'secundario' | 'icono'; icono?: Icono; rotulo?: string; onClick?: () => void; disabled?: boolean }) => ReactNode
  Pestanas: (p: { rotulo: string; valor: string; opciones: Opcion[]; onCambio: (v: string) => void; chico?: boolean }) => ReactNode
  Lista: (p: { rotulo: string; valor: string; opciones: Opcion[]; onCambio: (v: string) => void; ancho?: 'angosto' | 'ancho' }) => ReactNode
  /** Sin `rotulo` visible, el control lleva solo `aria-label` (la columna ya dice qué es). */
  Interruptor: (p: { rotulo: string; activo: boolean; onCambio: (v: boolean) => void; oculto?: boolean }) => ReactNode
  Campo: (p: { placeholder: string; icono?: Icono; valor: string; onCambio: (v: string) => void }) => ReactNode
  Confirmar: (p: { disparador: string; icono?: Icono; principal?: boolean; titulo: string; descripcion: string; accion: string; onAccion: () => void }) => ReactNode
  useAvisar: () => (titulo: string, detalle?: string) => void
}

const ACENTO = '#4f752c' // Material de campo, musgo (ADR 0108)
const ACENTO_BOTON = '#41611f' // el kit oscurece el acento para sostener texto blanco
const ALTO_32 = '[&_[data-glass-host]]:!h-8 [&_[data-glass-host]]:!pl-3.5 [&_[data-glass-host]]:!pr-3 [&_[data-glass-host]]:!text-[13px]'

export const KIT_VIDRIO: Kit = {
  nombre: 'vidrio',
  fondo: '#f3f5f9',
  panel: 'rounded-[14px] border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,36,87,0.04)]',
  Boton: ({ children, tipo = 'secundario', icono, rotulo, onClick, disabled }) =>
    tipo === 'icono' ? (
      <GlassButton size="sm" aria-label={rotulo} onClick={onClick} disabled={disabled} className="!w-8 !px-0" icon={icono ? <HugeiconsIcon icon={icono} /> : undefined} />
    ) : (
      <GlassButton
        size="sm"
        material={tipo === 'principal' ? 'tinted' : 'clear'}
        className={tipo === 'principal' ? 'text-white' : ''}
        style={tipo === 'principal' ? { background: ACENTO_BOTON } : undefined}
        onClick={onClick}
        disabled={disabled}
        icon={icono ? <HugeiconsIcon icon={icono} /> : undefined}
        iconPosition="start"
      >
        {children}
      </GlassButton>
    ),
  Pestanas: ({ rotulo, valor, opciones, onCambio, chico }) => <GlassTabs aria-label={rotulo} size={chico ? 'sm' : 'md'} value={valor} onValueChange={(v) => v && onCambio(v)} options={opciones} />,
  Lista: ({ rotulo, valor, opciones, onCambio, ancho }) => (
    <GlassSelect label={rotulo} value={valor} onValueChange={(v) => v && onCambio(v)} options={opciones} className={`${ancho === 'ancho' ? '!w-72' : '!w-48'} ${ALTO_32} [&>*:first-child]:!text-xs [&>*:first-child]:!text-pulso-muted [&>*:first-child]:!font-medium gap-1.5`} />
  ),
  Interruptor: ({ rotulo, activo, onCambio, oculto }) => (
    <span aria-label={oculto ? rotulo : undefined} className="inline-flex">
      <Switch size="sm" color={ACENTO} label={oculto ? '' : rotulo} checked={activo} onChange={onCambio} />
    </span>
  ),
  Campo: ({ placeholder, icono, valor, onCambio }) => (
    <GlassInput optics={OPTICA_CONTROLES} size="sm" placeholder={placeholder} value={valor} onChange={(e) => onCambio(e.target.value)} className="w-72" clearLabel="Borrar" start={icono ? <HugeiconsIcon icon={icono} className="size-4 opacity-60" /> : undefined} />
  ),
  Confirmar: ({ disparador, icono, principal, titulo, descripcion, accion, onAccion }) => (
    <GlassDialog>
      <GlassDialogTrigger
        size="sm"
        material={principal ? 'tinted' : 'clear'}
        className={principal ? 'text-white' : ''}
        style={principal ? { background: ACENTO_BOTON } : undefined}
        icon={icono ? <HugeiconsIcon icon={icono} /> : undefined}
        iconPosition="start"
      >
        {disparador}
      </GlassDialogTrigger>
      <GlassDialogContent optics={OPTICA_SUAVE}>
        <GlassDialogTitle>{titulo}</GlassDialogTitle>
        <GlassDialogDescription>{descripcion}</GlassDialogDescription>
        <GlassDialogFooter>
          <GlassDialogClose>Cancelar</GlassDialogClose>
          <GlassDialogClose variant="solid" className="text-white" style={{ background: ACENTO_BOTON }} onClick={onAccion}>
            {accion}
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  ),
  useAvisar: () => (titulo, detalle) => (detalle ? toast.success(titulo, { description: detalle }) : toast(titulo)),
}

function BotonActual({ children, tipo = 'secundario', icono, rotulo, onClick, disabled }: Parameters<Kit['Boton']>[0]) {
  const base = 'inline-flex h-8 items-center gap-1.5 rounded-lg border text-[13px] font-medium disabled:opacity-40 [&_svg]:size-3.5'
  const tono =
    tipo === 'principal'
      ? 'border-transparent px-3.5 text-white'
      : tipo === 'icono'
        ? 'w-8 justify-center border-pulso-border bg-white hover:border-pulso-borde-fuerte'
        : 'border-pulso-border bg-white px-3 hover:border-pulso-borde-fuerte'
  return (
    <button type="button" aria-label={rotulo} onClick={onClick} disabled={disabled} className={`${base} ${tono}`} style={tipo === 'principal' ? { background: ACENTO_BOTON } : undefined}>
      {icono ? <HugeiconsIcon icon={icono} /> : null}
      {children}
    </button>
  )
}

function ConfirmarActual(p: Parameters<Kit['Confirmar']>[0]) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <BotonActual tipo={p.principal ? 'principal' : 'secundario'} icono={p.icono} onClick={() => setAbierto(true)}>{p.disparador}</BotonActual>
      <Dialogo abierto={abierto} titulo={p.titulo} descripcion={p.descripcion} accion={p.accion} onAccion={p.onAccion} onCerrar={() => setAbierto(false)} />
    </>
  )
}

export const KIT_ACTUAL: Kit = {
  nombre: 'actual',
  fondo: '#f3f5f9',
  panel: 'rounded-[14px] border border-pulso-border bg-white',
  Boton: BotonActual,
  Pestanas: ({ rotulo, valor, opciones, onCambio }) => <Segmentado rotulo={rotulo} valor={valor} opciones={opciones} onCambio={onCambio} />,
  Lista: ({ rotulo, valor, opciones, onCambio, ancho }) => (
    <label className={`flex flex-col gap-1.5 ${ancho === 'ancho' ? 'w-72' : 'w-48'}`}>
      <span className="text-xs font-medium text-pulso-muted">{rotulo}</span>
      <select value={valor} onChange={(e) => onCambio(e.target.value)} className="h-8 rounded-lg border border-pulso-border bg-white px-2.5 text-[13px] outline-none focus:border-pulso-navy">
        {opciones.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  ),
  Interruptor: ({ rotulo, activo, onCambio, oculto }) => <Interruptor rotulo={oculto ? '' : rotulo} activo={activo} onCambio={onCambio} />,
  Campo: ({ placeholder, icono, valor, onCambio }) => (
    <span className="relative">
      {icono ? <HugeiconsIcon icon={icono} className="absolute top-2 left-2.5 size-4 opacity-60" /> : null}
      <input placeholder={placeholder} value={valor} onChange={(e) => onCambio(e.target.value)} className={`h-8 w-72 rounded-lg border border-pulso-border bg-white text-[13px] outline-none focus:border-pulso-navy ${icono ? 'pr-2.5 pl-8' : 'px-2.5'}`} />
    </span>
  ),
  Confirmar: ConfirmarActual,
  useAvisar,
}
