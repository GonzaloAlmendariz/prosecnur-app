import { HugeiconsIcon } from '@hugeicons/react'
import { FilterHorizontalIcon, SquareLock02Icon } from '@hugeicons/core-free-icons'
import { useMemo, useState } from 'react'

import { GlassButton, GlassCard, GlassTabs } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'

/** Menos bisel, borde y sombra en las superficies que lo admiten (diálogo y avisos). */
const OPTICA_SUAVE = { bevel: 0.7, rim: 0.8, shadow: 0.6 }

/**
 * Fondo de la pantalla: un solo degradado vertical, ordenado, del tono de Monitoreo arriba al gris
 * claro de la app. Es lo que el vidrio refracta en sus bordes, sin manchas sueltas.
 */
const FONDO = 'linear-gradient(180deg, rgba(160,70,78,0.13) 0px, rgba(160,70,78,0.05) 180px, #f3f5f9 380px)'

const FACULTADES = ['Ingeniería', 'Ciencias Sociales', 'Medicina', 'Derecho', 'Educación']

type Aula = { codigo: string; facultad: string; aula: string; meta: number; logradas: number; reemplazos: number }

const AULAS: Aula[] = Array.from({ length: 40 }, (_, i) => ({
  codigo: `AU-${String(i + 101).padStart(3, '0')}`,
  facultad: FACULTADES[i % FACULTADES.length],
  aula: `Aula ${(i % 12) + 1}`,
  meta: 25,
  logradas: Math.min(25, (i * 7) % 27),
  reemplazos: i % 4 === 0 ? 2 : 0,
}))

const pct = (a: number, b: number) => (b > 0 ? ((a / b) * 100).toFixed(1) : '0.0')

/** Arma el CSV del avance que se exporta. */
function armarCsv(filas: Aula[]) {
  const cabecera = 'codigo,facultad,aula,meta,logradas'
  return [cabecera, ...filas.map((f) => [f.codigo, f.facultad, f.aula, f.meta, f.logradas].join(','))].join('\n')
}

export default function App() {
  const [seccion, setSeccion] = useState('avance')
  const [facultad, setFacultad] = useState<string | null>(null)
  const [soloPendientes, setSoloPendientes] = useState(false)
  const [conReemplazos, setConReemplazos] = useState(true)
  const [cerradas, setCerradas] = useState<string[]>([])

  const filas = useMemo(
    () =>
      AULAS.filter((a) => (facultad ? a.facultad === facultad : true))
        .filter((a) => (soloPendientes ? a.logradas < a.meta : true)),
    [facultad, soloPendientes],
  )
  const logradas = filas.reduce((s, f) => s + Math.min(f.meta, f.logradas + (conReemplazos ? f.reemplazos : 0)), 0)
  const meta = filas.reduce((s, f) => s + f.meta, 0)
  const completas = filas.filter((f) => f.logradas >= f.meta).length

  return (
    <div className="grid h-dvh grid-rows-[auto_auto_auto_minmax(0,1fr)] gap-3 px-5 pb-5" style={{ background: FONDO }}>
      <GlassToaster optics={OPTICA_SUAVE} side="bottom" align="end" title="Avisos" labels={{ less: 'Mostrar menos', clear: 'Limpiar' }} />

      {/* Barra del módulo: sin fondo propio, el vidrio de sus controles refracta el fondo de la pantalla. */}
      <header className="flex h-14 items-center gap-2">
        <div className="flex items-center gap-2 pr-4">
          <span aria-hidden className="size-2.5 rounded-full bg-pulso-monitoreo" />
          <span className="text-[15px] font-semibold">Monitoreo</span>
          <span className="text-[13px] text-pulso-muted">Acreditación</span>
        </div>
        <GlassTabs
          aria-label="Secciones de Monitoreo"
          size="md"
          value={seccion}
          onValueChange={(v) => v && setSeccion(v)}
          className="mx-auto"
          options={[
            { value: 'avance', label: 'Avance' },
            { value: 'cobertura', label: 'Cobertura' },
            { value: 'rechazos', label: 'Rechazos' },
            { value: 'equipo', label: 'Equipo' },
          ]}
        />
        <GlassPopover>
          <GlassPopoverTrigger className="!h-10 !px-4 !text-sm">
            <HugeiconsIcon icon={FilterHorizontalIcon} />
            Filtros
          </GlassPopoverTrigger>
          <GlassPopoverContent over="edge" align="end">
            <GlassPopoverTitle>Filtros</GlassPopoverTitle>
            <GlassPopoverDescription>Se aplican a las cifras y a la tabla.</GlassPopoverDescription>
            <div className="flex flex-col gap-3 rounded-2xl bg-black/[0.05] p-3">
              <Switch color="#002457" label="Solo aulas pendientes" checked={soloPendientes} onChange={setSoloPendientes} />
              <Switch color="#002457" label="Contar reemplazos" checked={conReemplazos} onChange={setConReemplazos} />
            </div>
            <GlassPopoverClose variant="solid" className="!bg-pulso-navy text-white">Listo</GlassPopoverClose>
          </GlassPopoverContent>
        </GlassPopover>
        <GlassButton
          material="tinted"
          className="bg-pulso-navy text-white"
          onClick={async () => {
            const csv = armarCsv(filas)
            const bytes = (await new Blob([csv], { type: 'text/csv' }).arrayBuffer()).byteLength
            toast.success('Avance exportado', { description: `${filas.length} aulas, ${(bytes / 1024).toFixed(1)} KB` })
          }}
        >
          Exportar
        </GlassButton>
      </header>

      <section className="grid grid-cols-4 gap-3">
        <Cifra rotulo="Encuestas logradas" valor={`${logradas} (${pct(logradas, meta)} %)`} />
        <Cifra rotulo="Meta" valor={String(meta)} />
        <Cifra rotulo="Aulas completas" valor={`${completas} de ${filas.length}`} />
        <Cifra rotulo="Aulas cerradas" valor={String(cerradas.length)} />
      </section>

      {/* Fila de 48 px: un select va con botones lg. */}
      <div className="mt-2 flex items-end gap-2">
        <GlassSelect
          label="Facultad"
          value={facultad ?? 'todas'}
          onValueChange={(v) => setFacultad(!v || v === 'todas' ? null : v)}
          options={[{ value: 'todas', label: 'Todas' }, ...FACULTADES.map((f) => ({ value: f, label: f }))]}
        />
        {facultad ? (
          <GlassDialog>
            <GlassDialogTrigger size="lg" icon={<HugeiconsIcon icon={SquareLock02Icon} />} iconPosition="start">
              Cerrar campo
            </GlassDialogTrigger>
            <GlassDialogContent optics={OPTICA_SUAVE}>
              <GlassDialogTitle>¿Cerrar el campo de {facultad}?</GlassDialogTitle>
              <GlassDialogDescription>Sus aulas pendientes dejan de recibir encuestas.</GlassDialogDescription>
              <GlassDialogFooter>
                <GlassDialogClose>Cancelar</GlassDialogClose>
                <GlassDialogClose
                  variant="solid"
                  className="!bg-pulso-navy text-white"
                  onClick={() => {
                    setCerradas((c) => [...new Set([...c, ...AULAS.filter((a) => a.facultad === facultad).map((a) => a.codigo)])])
                    toast(`Campo de ${facultad} cerrado`)
                  }}
                >
                  Cerrar campo
                </GlassDialogClose>
              </GlassDialogFooter>
            </GlassDialogContent>
          </GlassDialog>
        ) : null}
        <span className="ml-auto pb-3 text-[13px] text-pulso-muted">{filas.length === 1 ? '1 aula' : `${filas.length} aulas`}</span>
      </div>

      {/* La tabla en su propia tarjeta de vidrio; desplaza por dentro. */}
      <GlassCard className="flex min-h-0 flex-col rounded-[20px]">
        <div className="min-h-0 overflow-auto px-2 py-1">
          <table className="w-full border-collapse text-[13px]">
            <thead className="sticky top-0 z-10 bg-white/90">
              <tr className="text-left text-pulso-muted">
                {['Código', 'Facultad', 'Aula', 'Meta', 'Logradas', 'Avance', 'Estado'].map((c) => (
                  <th key={c} className="border-b border-black/[0.06] px-3 py-2.5 font-semibold">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => {
                const cerrada = cerradas.includes(f.codigo)
                const total = Math.min(f.meta, f.logradas + (conReemplazos ? f.reemplazos : 0))
                const completa = total >= f.meta
                return (
                  <tr key={f.codigo}>
                    <td className="border-b border-black/[0.05] px-3 py-2">{f.codigo}</td>
                    <td className="border-b border-black/[0.05] px-3 py-2">{f.facultad}</td>
                    <td className="border-b border-black/[0.05] px-3 py-2">{f.aula}</td>
                    <td className="border-b border-black/[0.05] px-3 py-2 tabular-nums">{f.meta}</td>
                    <td className="border-b border-black/[0.05] px-3 py-2 tabular-nums">{total}</td>
                    <td className="border-b border-black/[0.05] px-3 py-2">
                      <div className="h-1.5 w-40 rounded-full bg-black/[0.06]">
                        <div className="h-1.5 rounded-full bg-pulso-monitoreo" style={{ width: `${(total / f.meta) * 100}%` }} />
                      </div>
                    </td>
                    <td className="border-b border-black/[0.05] px-3 py-2">
                      <span
                        className={
                          completa
                            ? 'rounded-full bg-pulso-exito-bg px-2 py-0.5 text-xs text-pulso-exito'
                            : 'rounded-full bg-[rgba(160,70,78,0.12)] px-2 py-0.5 text-xs text-pulso-monitoreo'
                        }
                      >
                        {completa ? 'Completa' : cerrada ? 'Cerrada' : 'Pendiente'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  )
}

function Cifra({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <GlassCard className="flex flex-col gap-1 rounded-[20px] px-5 py-4">
      <span className="text-xs text-pulso-muted">{rotulo}</span>
      <strong className="text-[22px] font-semibold tabular-nums">{valor}</strong>
    </GlassCard>
  )
}
