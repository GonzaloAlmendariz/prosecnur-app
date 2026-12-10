import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight01Icon, Cancel01Icon, Delete02Icon, Download04Icon, FilterHorizontalIcon, MoreHorizontalIcon, Search01Icon } from '@hugeicons/core-free-icons'
import { useState, type ReactNode } from 'react'

import { Desplegable, Dialogo, Interruptor, Segmentado, Selector, useAvisar } from '../actual/ui'
import { CabeceraCatalogo, Fila, Seccion } from './catalogo'
import { FilasDeEstado, FilasDeTabla } from './comunes'
import { PanelesPlanos } from './panelesPlanos'

const PANEL = 'rounded-[14px] border border-pulso-border bg-white'

/** Botón con las clases del kit actual (kit-buttons.css): 28 o 32 px, radio 8, sin sombra. */
function B({ v = 'secondary', s = 'md', children, onClick, disabled, label }: { v?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-confirm' | 'icon' | 'icon-quiet'; s?: 'sm' | 'md' | 'accion' | 'lg'; children?: ReactNode; onClick?: () => void; disabled?: boolean; label?: string }) {
  const alto = { sm: 'h-7 px-2.5 text-xs', md: 'h-7 px-3 text-[13px]', accion: 'h-8 px-4 text-[13px]', lg: 'h-9 px-4 text-[14px]' }[s]
  const tono = {
    primary: 'border-pulso-navy bg-pulso-navy text-white hover:bg-[#001b42]',
    secondary: 'border-pulso-border bg-white text-pulso-text hover:border-pulso-borde-fuerte',
    ghost: 'border-transparent text-pulso-text hover:bg-black/[0.05]',
    danger: 'border-[#fecaca] bg-white text-[#991b1b] hover:bg-[#fef2f2]',
    'danger-confirm': 'border-[#991b1b] bg-[#991b1b] text-white',
    icon: 'border-pulso-border bg-white text-pulso-text hover:border-pulso-borde-fuerte !w-7 !px-0 justify-center',
    'icon-quiet': 'border-transparent text-pulso-text hover:bg-black/[0.05] !w-7 !px-0 justify-center',
  }[v]
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg border font-medium disabled:opacity-40 [&_svg]:size-3.5 ${alto} ${tono}`}>
      {children}
    </button>
  )
}

const Icono = ({ i }: { i: Parameters<typeof HugeiconsIcon>[0]['icon'] }) => <HugeiconsIcon icon={i} />

function Casilla({ rotulo, activo, onCambio }: { rotulo: string; activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[13px]">
      <input type="checkbox" checked={activo} onChange={(e) => onCambio(e.target.checked)} className="size-4 accent-pulso-navy" />
      {rotulo}
    </label>
  )
}

const CAMPO = 'h-8 rounded-lg border border-pulso-border bg-white px-2.5 text-[13px] outline-none focus:border-pulso-navy'

/** Los mismos componentes con el estilo actual de la app. */
export function CatalogoActual() {
  const avisar = useAvisar()
  const [tab, setTab] = useState('avance')
  const [seg, setSeg] = useState('tabla')
  const [lado, setLado] = useState('reglas')
  const [chips, setChips] = useState<string[]>(['Ingeniería'])
  const [sw, setSw] = useState(true)
  const [sw2, setSw2] = useState(false)
  const [chipSw, setChipSw] = useState(true)
  const [cb, setCb] = useState(true)
  const [cb2, setCb2] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [menu, setMenu] = useState(false)
  const [cols, setCols] = useState(false)
  const [dialogo, setDialogo] = useState(false)
  const [base, setBase] = useState('principal')

  return (
    <div className="h-full overflow-auto bg-pulso-bg">
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-6 py-6">
        <CabeceraCatalogo />

        <Seccion titulo="Botones (PulsoButton)">
          <Fila rotulo="Principal" nota="variant primary">
            <B v="primary">Guardar</B>
            <B v="primary" s="accion">Exportar</B>
            <B v="primary" disabled>Desactivado</B>
          </Fila>
          <Fila rotulo="Secundario" nota="variant secondary">
            <B>Cancelar</B>
            <B s="accion">Ver detalle</B>
            <B><Icono i={Download04Icon} />Descargar</B>
          </Fila>
          <Fila rotulo="Discreto y enlace" nota="variant ghost y link: sin vidrio, son texto">
            <B v="ghost">Limpiar filtros</B>
            <button className="text-[13px] font-medium text-pulso-navy underline-offset-2 hover:underline">Abrir en Analítica</button>
          </Fila>
          <Fila rotulo="Peligro" nota="variant danger">
            <B v="danger"><Icono i={Delete02Icon} />Eliminar base</B>
          </Fila>
          <Fila rotulo="Peligro con confirmación" nota="danger confirm: pide un segundo clic">
            <B v={confirmar ? 'danger-confirm' : 'danger'} onClick={() => (confirmar ? (setConfirmar(false), avisar('Base eliminada')) : setConfirmar(true))}>
              {confirmar ? '¿Eliminar? Confirma' : 'Eliminar base'}
            </B>
          </Fila>
          <Fila rotulo="Navegación" nota="nav: lleva a otro módulo">
            <B>Ir a Validación<Icono i={ArrowRight01Icon} /></B>
          </Fila>
          <Fila rotulo="Cargando" nota="mientras corre la acción">
            <B v="primary" disabled={cargando} onClick={() => { setCargando(true); setTimeout(() => setCargando(false), 2000) }}>
              {cargando ? <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : null}
              {cargando ? 'Guardando' : 'Guardar'}
            </B>
          </Fila>
          <Fila rotulo="Ícono" nota="variant icon, enmarcado (framed)">
            <B v="icon" label="Filtros"><Icono i={FilterHorizontalIcon} /></B>
            <B v="icon" label="Buscar"><Icono i={Search01Icon} /></B>
            <Desplegable abierto={menu} onAbierto={setMenu} boton={<B v="icon" label="Más acciones"><Icono i={MoreHorizontalIcon} /></B>}>
              {['Duplicar', 'Renombrar', 'Eliminar'].map((x) => (
                <button key={x} className="-mx-2 rounded-md px-2 py-1 text-left text-[13px] hover:bg-black/[0.04]" onClick={() => setMenu(false)}>{x}</button>
              ))}
            </Desplegable>
          </Fila>
          <Fila rotulo="Ícono discreto y quitar" nota="icon quiet (sin caja hasta el hover) e intent remove">
            <B v="icon-quiet" label="Más acciones"><Icono i={MoreHorizontalIcon} /></B>
            <span className="inline-flex h-6 items-center gap-1 rounded-md border border-pulso-border bg-white pr-0.5 pl-2 text-xs">
              Ingeniería
              <button aria-label="Quitar Ingeniería" className="grid size-5 place-items-center rounded hover:bg-black/[0.06] [&_svg]:size-3"><Icono i={Cancel01Icon} /></button>
            </span>
          </Fila>
          <Fila rotulo="Tamaños" nota="sm y md 28 px, acción 32 px, lg 36 px">
            <B s="sm">Pequeño</B>
            <B>Mediano</B>
            <B s="accion">Acción</B>
            <B s="lg">Grande</B>
          </Fila>
        </Seccion>

        <Seccion titulo="Selectores">
          <Fila rotulo="Pestañas" nota="GlidingTabList">
            <Segmentado rotulo="Secciones" valor={tab} onCambio={setTab} opciones={[{ value: 'avance', label: 'Avance' }, { value: 'cobertura', label: 'Cobertura' }, { value: 'rechazos', label: 'Rechazos' }]} />
          </Fila>
          <Fila rotulo="Pestañas verticales" nota="GlidingTabList vertical">
            <div role="tablist" className="flex w-40 flex-col gap-0.5 rounded-lg bg-[#e9edf3] p-0.5">
              {['reglas', 'hallazgos', 'cierre'].map((v) => (
                <button key={v} role="tab" aria-selected={lado === v} onClick={() => setLado(v)} className={`h-7 rounded-md px-3 text-left text-[13px] capitalize ${lado === v ? 'bg-white font-semibold shadow-[0_1px_2px_rgba(0,36,87,0.08)]' : 'text-pulso-muted'}`}>{v}</button>
              ))}
            </div>
          </Fila>
          <Fila rotulo="Segmentado" nota="GlidingRadioGroup">
            <Segmentado rotulo="Vista" valor={seg} onCambio={setSeg} opciones={[{ value: 'tabla', label: 'Tabla' }, { value: 'grafico', label: 'Gráfico' }, { value: 'mapa', label: 'Mapa' }]} />
          </Fila>
          <Fila rotulo="Lista desplegable" nota="PulsoSelect md y sm">
            <Selector rotulo="Facultad" valor="todas" onCambio={() => {}} opciones={[{ value: 'todas', label: 'Todas' }, { value: 'ing', label: 'Ingeniería' }]} />
            <Selector rotulo="Base" ancho="w-48" valor={base} onCambio={setBase} opciones={[{ value: 'principal', label: 'Principal' }, { value: 'reemplazos', label: 'Reemplazos' }]} />
          </Fila>
          <Fila rotulo="Interruptor" nota="PulsoSwitch">
            <Interruptor rotulo="Contar reemplazos" activo={sw} onCambio={setSw} />
            <Interruptor rotulo="Solo pendientes" activo={sw2} onCambio={setSw2} />
          </Fila>
          <Fila rotulo="Interruptor en chip" nota="PulsoSwitch variant chip">
            <span className="inline-flex h-8 items-center rounded-lg border border-pulso-border bg-white px-2.5">
              <Interruptor rotulo="Mostrar reemplazos" activo={chipSw} onCambio={setChipSw} />
            </span>
          </Fila>
          <Fila rotulo="Casilla" nota="checkbox de las tablas y listas">
            <Casilla rotulo="Incluir abiertas" activo={cb} onCambio={setCb} />
            <Casilla rotulo="Mostrar vacíos" activo={cb2} onCambio={setCb2} />
          </Fila>
          <Fila rotulo="Chips de selección" nota="ChipSeleccion y FilterChip">
            {['Ingeniería', 'Medicina', 'Derecho'].map((c) => {
              const activo = chips.includes(c)
              return (
                <button key={c} aria-pressed={activo} onClick={() => setChips((x) => (activo ? x.filter((y) => y !== c) : [...x, c]))} className={`h-7 rounded-full border px-3 text-[13px] ${activo ? 'border-pulso-navy bg-[#e8effa] font-medium text-pulso-navy' : 'border-pulso-border bg-white'}`}>
                  {c}
                </button>
              )
            })}
          </Fila>
        </Seccion>

        <Seccion titulo="Campos (PulsoInput, búsqueda, fecha)">
          <Fila rotulo="Texto" nota="PulsoInput">
            <input placeholder="Nombre del estudio" className={`${CAMPO} w-72`} />
          </Fila>
          <Fila rotulo="Búsqueda" nota="campo con ícono">
            <span className="relative">
              <HugeiconsIcon icon={Search01Icon} className="absolute top-2 left-2.5 size-4 opacity-60" />
              <input placeholder="Buscar variable" className={`${CAMPO} w-72 pl-8`} />
            </span>
          </Fila>
          <Fila rotulo="Fecha y hora" nota="CampoFecha y CampoFechaHora">
            <input type="date" defaultValue="2026-12-10" className={`${CAMPO} w-48`} />
            <input type="datetime-local" defaultValue="2026-12-10T09:30" className={`${CAMPO} w-60`} />
          </Fila>
          <Fila rotulo="Texto largo" nota="PulsoTextarea">
            <textarea rows={3} placeholder="Notas para el equipo de campo" className="w-96 rounded-lg border border-pulso-border bg-white px-2.5 py-2 text-[13px] outline-none focus:border-pulso-navy" />
          </Fila>
          <Fila rotulo="Con error" nota="PulsoField con mensaje">
            <div className="flex flex-col gap-1">
              <input defaultValue="AU-999" aria-invalid className={`${CAMPO} w-72 border-[#fecaca]`} />
              <span className="text-xs text-pulso-error">El código no está en el marco de muestra.</span>
            </div>
          </Fila>
        </Seccion>

        <Seccion titulo="Superposiciones">
          <Fila rotulo="Panel emergente" nota="Popover">
            <Desplegable abierto={cols} onAbierto={setCols} boton={<B>Columnas</B>}>
              <strong className="text-[14px] font-semibold">Columnas</strong>
              <p className="-mt-2 text-[13px] text-pulso-muted">Elige qué columnas ves en la tabla.</p>
              <Casilla rotulo="Meta" activo onCambio={() => {}} />
              <Casilla rotulo="Reemplazos" activo={false} onCambio={() => {}} />
            </Desplegable>
          </Fila>
          <Fila rotulo="Diálogo de confirmación" nota="Dialog y ConfirmarAccion">
            <B onClick={() => setDialogo(true)}>Archivar estudio</B>
          </Fila>
          <Fila rotulo="Aviso" nota="Toaster">
            <B onClick={() => avisar('Proyecto guardado', 'estudio.pulso, 2.4 MB')}>Mostrar aviso</B>
          </Fila>
        </Seccion>

        <FilasDeEstado lateral={(abrir) => <B onClick={abrir}>Ver detalle del aula</B>} />
        <PanelesPlanos panel={PANEL} />
        <FilasDeTabla panel={PANEL} />
      </div>
      <Dialogo abierto={dialogo} titulo="¿Archivar el estudio?" descripcion="Deja de aparecer en Recientes. Puedes abrirlo desde su carpeta." accion="Archivar" onCerrar={() => setDialogo(false)} onAccion={() => avisar('Estudio archivado')} />
    </div>
  )
}
