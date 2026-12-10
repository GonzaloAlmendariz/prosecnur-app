import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight01Icon, Cancel01Icon, Delete02Icon, Download04Icon, FilterHorizontalIcon, MoreHorizontalIcon, Search01Icon } from '@hugeicons/core-free-icons'
import { useState } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Checkbox } from '@/components/liquid-glass/controls/Checkbox'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuSeparator, GlassDropdownMenuTrigger } from '@/components/liquid-glass/glass-dropdown-menu'
import { GlassInput } from '@/components/liquid-glass/glass-input'
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'

import { OPTICA_CONTROLES } from '../optica'
import { FONDO, OPTICA_SUAVE, PANEL } from './MonitoreoVidrio'
import { CabeceraCatalogo, Fila, Seccion } from './catalogo'
import { PanelesPlanos } from './panelesPlanos'
import { FilasDeEstado, FilasDeTabla } from './comunes'

const NAVY = '#002457'
const SELECT_40 = '[&_[data-glass-host]]:!h-10 [&_[data-glass-host]]:!pl-4 [&_[data-glass-host]]:!text-[13px]'
const SELECT_32 = '[&_[data-glass-host]]:!h-8 [&_[data-glass-host]]:!pl-3.5 [&_[data-glass-host]]:!pr-3 [&_[data-glass-host]]:!text-[13px]'

/** Cada componente estándar de la app hecho con la librería, con el vidrio moderado de la prueba. */
export function CatalogoVidrio() {
  const [tab, setTab] = useState('avance')
  const [seg, setSeg] = useState('tabla')
  const [chips, setChips] = useState<string[]>(['Ingeniería'])
  const [sw, setSw] = useState(true)
  const [sw2, setSw2] = useState(false)
  const [cb, setCb] = useState(true)
  const [cb2, setCb2] = useState(false)
  const [base, setBase] = useState<string | null>('principal')
  const [confirmar, setConfirmar] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [lado, setLado] = useState('reglas')
  const [chipSw, setChipSw] = useState(true)

  return (
    <div className="h-full overflow-auto" style={{ background: FONDO }}>
      <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-6 py-6">
        <CabeceraCatalogo />

        <Seccion titulo="Botones (PulsoButton)">
          <Fila rotulo="Principal" nota="variant primary">
            <GlassButton size="sm" material="tinted" className="bg-pulso-navy text-white">Guardar</GlassButton>
            <GlassButton material="tinted" className="bg-pulso-navy text-white">Exportar</GlassButton>
            <GlassButton size="sm" material="tinted" className="bg-pulso-navy text-white" disabled>Desactivado</GlassButton>
          </Fila>
          <Fila rotulo="Secundario" nota="variant secondary">
            <GlassButton size="sm">Cancelar</GlassButton>
            <GlassButton>Ver detalle</GlassButton>
            <GlassButton size="sm" icon={<HugeiconsIcon icon={Download04Icon} />} iconPosition="start">Descargar</GlassButton>
          </Fila>
          <Fila rotulo="Discreto y enlace" nota="variant ghost y link: sin vidrio, son texto">
            <button className="h-8 rounded-full px-3 text-[13px] font-medium text-pulso-text hover:bg-black/[0.05]">Limpiar filtros</button>
            <button className="text-[13px] font-medium text-pulso-navy underline-offset-2 hover:underline">Abrir en Analítica</button>
          </Fila>
          <Fila rotulo="Peligro" nota="variant danger">
            <GlassButton size="sm" material="tinted" className="bg-[#991b1b] text-white" icon={<HugeiconsIcon icon={Delete02Icon} />} iconPosition="start">Eliminar base</GlassButton>
          </Fila>
          <Fila rotulo="Peligro con confirmación" nota="danger confirm: pide un segundo clic">
            <GlassButton
              size="sm"
              material={confirmar ? 'tinted' : 'clear'}
              className={confirmar ? 'bg-[#991b1b] text-white' : 'text-[#991b1b]'}
              onClick={() => (confirmar ? (setConfirmar(false), toast('Base eliminada')) : setConfirmar(true))}
            >
              {confirmar ? '¿Eliminar? Confirma' : 'Eliminar base'}
            </GlassButton>
          </Fila>
          <Fila rotulo="Navegación" nota="nav: lleva a otro módulo">
            <GlassButton size="sm" icon={<HugeiconsIcon icon={ArrowRight01Icon} />}>Ir a Validación</GlassButton>
          </Fila>
          <Fila rotulo="Cargando" nota="mientras corre la acción">
            <GlassButton
              size="sm"
              material="tinted"
              className="bg-pulso-navy text-white"
              disabled={cargando}
              onClick={() => {
                setCargando(true)
                setTimeout(() => setCargando(false), 2000)
              }}
              icon={cargando ? <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : undefined}
              iconPosition="start"
            >
              {cargando ? 'Guardando' : 'Guardar'}
            </GlassButton>
          </Fila>
          <Fila rotulo="Ícono" nota="variant icon, enmarcado (framed)">
            <GlassButton size="sm" aria-label="Filtros" className="!w-8 !px-0" icon={<HugeiconsIcon icon={FilterHorizontalIcon} />} />
            <GlassButton size="sm" aria-label="Buscar" className="!w-8 !px-0" icon={<HugeiconsIcon icon={Search01Icon} />} />
            <GlassDropdownMenu>
              <GlassDropdownMenuTrigger aria-label="Más acciones" className="!h-8 !w-8 !px-0">
                <HugeiconsIcon icon={MoreHorizontalIcon} />
              </GlassDropdownMenuTrigger>
              <GlassDropdownMenuContent>
                <GlassDropdownMenuItem>Duplicar</GlassDropdownMenuItem>
                <GlassDropdownMenuItem>Renombrar</GlassDropdownMenuItem>
                <GlassDropdownMenuSeparator />
                <GlassDropdownMenuItem>Eliminar</GlassDropdownMenuItem>
              </GlassDropdownMenuContent>
            </GlassDropdownMenu>
          </Fila>
          <Fila rotulo="Ícono discreto y quitar" nota="icon quiet (sin caja hasta el hover) e intent remove">
            <button aria-label="Más acciones" className="grid size-8 place-items-center rounded-full text-pulso-text hover:bg-black/[0.05]"><HugeiconsIcon icon={MoreHorizontalIcon} className="size-4" /></button>
            <span className="inline-flex h-7 items-center gap-1 rounded-full bg-black/[0.05] pr-1 pl-3 text-[13px]">
              Ingeniería
              <button aria-label="Quitar Ingeniería" className="grid size-5 place-items-center rounded-full hover:bg-black/[0.08]"><HugeiconsIcon icon={Cancel01Icon} className="size-3" /></button>
            </span>
          </Fila>
          <Fila rotulo="Tamaños" nota="sm 32 px y md 40 px (el vidrio no baja de 32)">
            <GlassButton size="sm">Pequeño</GlassButton>
            <GlassButton>Mediano</GlassButton>
          </Fila>
        </Seccion>

        <Seccion titulo="Selectores">
          <Fila rotulo="Pestañas" nota="GlidingTabList">
            <GlassTabs aria-label="Secciones" size="md" value={tab} onValueChange={(v) => v && setTab(v)} options={[{ value: 'avance', label: 'Avance' }, { value: 'cobertura', label: 'Cobertura' }, { value: 'rechazos', label: 'Rechazos' }]} />
          </Fila>
          <Fila rotulo="Pestañas verticales" nota="GlidingTabList vertical">
            <GlassTabs aria-label="Pestañas laterales" size="md" orientation="vertical" value={lado} onValueChange={(v) => v && setLado(v)} options={[{ value: 'reglas', label: 'Reglas' }, { value: 'hallazgos', label: 'Hallazgos' }, { value: 'cierre', label: 'Cierre' }]} />
          </Fila>
          <Fila rotulo="Segmentado" nota="GlidingRadioGroup">
            <GlassTabs aria-label="Vista" size="sm" value={seg} onValueChange={(v) => v && setSeg(v)} options={[{ value: 'tabla', label: 'Tabla' }, { value: 'grafico', label: 'Gráfico' }, { value: 'mapa', label: 'Mapa' }]} />
          </Fila>
          <Fila rotulo="Lista desplegable" nota="PulsoSelect md y sm">
            <GlassSelect label="Facultad" className={`!w-56 ${SELECT_40}`} defaultValue="todas" options={[{ value: 'todas', label: 'Todas' }, { value: 'ing', label: 'Ingeniería' }, { value: 'med', label: 'Medicina' }]} />
            <GlassSelect label="Base" className={`!w-48 ${SELECT_32}`} value={base} onValueChange={setBase} options={[{ value: 'principal', label: 'Principal' }, { value: 'reemplazos', label: 'Reemplazos' }]} />
          </Fila>
          <Fila rotulo="Interruptor" nota="PulsoSwitch">
            <Switch size="sm" color={NAVY} label="Contar reemplazos" checked={sw} onChange={setSw} />
            <Switch size="sm" color={NAVY} label="Solo pendientes" checked={sw2} onChange={setSw2} />
          </Fila>
          <Fila rotulo="Interruptor en chip" nota="PulsoSwitch variant chip">
            <span className="inline-flex h-10 items-center rounded-full bg-black/[0.04] pr-4 pl-2">
              <Switch size="sm" color={NAVY} label="Mostrar reemplazos" checked={chipSw} onChange={setChipSw} />
            </span>
          </Fila>
          <Fila rotulo="Casilla" nota="checkbox de las tablas y listas">
            <Checkbox size="sm" color={NAVY} label="Incluir abiertas" checked={cb} onChange={setCb} />
            <Checkbox size="sm" color={NAVY} label="Mostrar vacíos" checked={cb2} onChange={setCb2} />
          </Fila>
          <Fila rotulo="Chips de selección" nota="ChipSeleccion y FilterChip">
            {['Ingeniería', 'Medicina', 'Derecho'].map((c) => {
              const activo = chips.includes(c)
              return (
                <GlassButton
                  key={c}
                  size="sm"
                  material={activo ? 'tinted' : 'clear'}
                  className={activo ? 'bg-pulso-navy text-white' : ''}
                  aria-pressed={activo}
                  onClick={() => setChips((x) => (activo ? x.filter((y) => y !== c) : [...x, c]))}
                >
                  {c}
                </GlassButton>
              )
            })}
          </Fila>
        </Seccion>

        <Seccion titulo="Campos (PulsoInput, búsqueda, fecha)">
          <Fila rotulo="Texto" nota="PulsoInput">
            <GlassInput optics={OPTICA_CONTROLES} size="sm" placeholder="Nombre del estudio" className="w-72" clearLabel="Borrar" />
          </Fila>
          <Fila rotulo="Búsqueda" nota="campo con ícono">
            <GlassInput optics={OPTICA_CONTROLES} size="sm" placeholder="Buscar variable" className="w-72" clearLabel="Borrar" start={<HugeiconsIcon icon={Search01Icon} className="size-4 opacity-60" />} />
          </Fila>
          <Fila rotulo="Fecha y hora" nota="CampoFecha y CampoFechaHora">
            <GlassInput optics={OPTICA_CONTROLES} size="sm" type="date" defaultValue="2026-12-10" className="w-48" clearable={false} />
            <GlassInput optics={OPTICA_CONTROLES} size="sm" type="datetime-local" defaultValue="2026-12-10T09:30" className="w-60" clearable={false} />
          </Fila>
          <Fila rotulo="Texto largo" nota="PulsoTextarea: sin vidrio en la librería">
            <textarea rows={3} placeholder="Notas para el equipo de campo" className="w-96 rounded-2xl border border-black/[0.08] bg-white/80 px-4 py-2.5 text-[13px] outline-none focus:border-pulso-navy" />
          </Fila>
          <Fila rotulo="Con error" nota="PulsoField con mensaje">
            <div className="flex flex-col gap-1">
              <GlassInput optics={OPTICA_CONTROLES} size="sm" defaultValue="AU-999" className="w-72" clearLabel="Borrar" aria-invalid />
              <span className="pl-3 text-xs text-pulso-error">El código no está en el marco de muestra.</span>
            </div>
          </Fila>
        </Seccion>

        <Seccion titulo="Superposiciones">
          <Fila rotulo="Panel emergente" nota="Popover">
            <GlassPopover>
              <GlassPopoverTrigger className="!h-8 !px-3.5 !text-[13px]">Columnas</GlassPopoverTrigger>
              <GlassPopoverContent over="edge" align="start">
                <GlassPopoverTitle>Columnas</GlassPopoverTitle>
                <GlassPopoverDescription>Elige qué columnas ves en la tabla.</GlassPopoverDescription>
                <div className="flex flex-col gap-3 rounded-2xl bg-black/[0.05] p-3">
                  <Checkbox size="sm" color={NAVY} label="Meta" checked />
                  <Checkbox size="sm" color={NAVY} label="Reemplazos" />
                </div>
                <GlassPopoverClose variant="solid" className="!bg-pulso-navy text-white">Listo</GlassPopoverClose>
              </GlassPopoverContent>
            </GlassPopover>
          </Fila>
          <Fila rotulo="Diálogo de confirmación" nota="Dialog y ConfirmarAccion">
            <GlassDialog>
              <GlassDialogTrigger size="sm">Archivar estudio</GlassDialogTrigger>
              <GlassDialogContent optics={OPTICA_SUAVE}>
                <GlassDialogTitle>¿Archivar el estudio?</GlassDialogTitle>
                <GlassDialogDescription>Deja de aparecer en Recientes. Puedes abrirlo desde su carpeta.</GlassDialogDescription>
                <GlassDialogFooter>
                  <GlassDialogClose>Cancelar</GlassDialogClose>
                  <GlassDialogClose variant="solid" className="!bg-pulso-navy text-white">Archivar</GlassDialogClose>
                </GlassDialogFooter>
              </GlassDialogContent>
            </GlassDialog>
          </Fila>
          <Fila rotulo="Aviso" nota="Toaster">
            <GlassButton size="sm" onClick={() => toast.success('Proyecto guardado', { description: 'estudio.pulso, 2.4 MB' })}>Mostrar aviso</GlassButton>
          </Fila>
        </Seccion>

        <FilasDeEstado lateral={(abrir) => <GlassButton size="sm" onClick={abrir}>Ver detalle del aula</GlassButton>} />
        <PanelesPlanos panel={PANEL} />
        <FilasDeTabla panel={PANEL} />
      </div>
    </div>
  )
}
