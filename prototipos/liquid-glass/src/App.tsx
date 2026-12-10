import { HugeiconsIcon } from '@hugeicons/react'
import { FilterHorizontalIcon, SquareLock02Icon } from '@hugeicons/core-free-icons'
import { useMemo, useState } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger } from '@/components/liquid-glass/glass-popover'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'

/** Menos bisel, borde y sombra en las superficies que lo admiten (Dialog y avisos). */
const OPTICA_SUAVE = { bevel: 0.7, rim: 0.8, shadow: 0.6 }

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
  const logradas = filas.reduce((s, f) => s + f.logradas, 0)
  const meta = filas.reduce((s, f) => s + f.meta, 0)
  const completas = filas.filter((f) => f.logradas >= f.meta).length

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)]">
      <GlassToaster optics={OPTICA_SUAVE} side="bottom" align="end" title="Avisos" labels={{ less: 'Mostrar menos', clear: 'Limpiar' }} />

      {/* Barra del módulo a la altura de los controles de Prosecnur (32 px, radio 8 px): el nombre a un lado, las acciones al otro y el control principal entre ellos.
          El degradado en el tono del módulo es lo que el vidrio refracta; abajo se funde con la página, sin línea. */}
      <header className="flex h-12 items-center gap-2 bg-[linear-gradient(to_bottom,transparent_45%,var(--color-pulso-bg)),linear-gradient(100deg,rgba(160,70,78,0.14),rgba(255,255,255,0.7)_38%,rgba(0,36,87,0.08))] px-5">
        <div className="flex items-center gap-2 pr-4">
          <span aria-hidden className="size-2.5 rounded-full bg-pulso-monitoreo" />
          <span className="text-base font-semibold">Monitoreo</span>
          <span className="text-sm text-pulso-muted">Acreditación</span>
        </div>
        <GlassTabs
          aria-label="Secciones de Monitoreo"
          size="sm"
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
          <GlassPopoverTrigger className="!h-8 !gap-1.5 !rounded-lg !border-pulso-border !bg-white/80 !px-3 !text-[13px]">
            <HugeiconsIcon icon={FilterHorizontalIcon} />
            Filtros
          </GlassPopoverTrigger>
          <GlassPopoverContent over="edge" align="end">
            <GlassPopoverTitle>Filtros</GlassPopoverTitle>
            <GlassPopoverDescription>Se aplican a las cifras y a la tabla.</GlassPopoverDescription>
            <div className="flex flex-col gap-4 py-1">
              <Switch color="#002457" label="Solo aulas pendientes" checked={soloPendientes} onChange={setSoloPendientes} />
              <Switch color="#002457" label="Contar reemplazos" checked={conReemplazos} onChange={setConReemplazos} />
            </div>
            <GlassPopoverClose variant="solid" className="bg-pulso-navy text-white">Listo</GlassPopoverClose>
          </GlassPopoverContent>
        </GlassPopover>
        <GlassButton
          size="sm"
          material="tinted"
          className="rounded-lg bg-pulso-navy px-3 text-[13px] text-white"
          onClick={async () => {
            const csv = armarCsv(filas)
            const blob = new Blob([csv], { type: 'text/csv' })
            const bytes = (await blob.arrayBuffer()).byteLength
            toast.success('Avance exportado', { description: `${filas.length} aulas, ${(bytes / 1024).toFixed(1)} KB` })
          }}
        >
          Exportar
        </GlassButton>
      </header>

      <main className="min-h-0 overflow-auto">
        <div className="flex flex-col gap-3 p-5">
          <section className="grid grid-cols-4 gap-3">
            <Cifra rotulo="Encuestas logradas" valor={`${logradas} (${pct(logradas, meta)} %)`} />
            <Cifra rotulo="Meta" valor={String(meta)} />
            <Cifra rotulo="Aulas completas" valor={`${completas} de ${filas.length}`} />
            <Cifra rotulo="Aulas cerradas" valor={String(cerradas.length)} />
          </section>

          {/* Fila de 48 px: un select va con botones lg. El tono se desvanece hacia la página, sin caja. */}
          <div className="flex items-end gap-2 bg-[radial-gradient(ellipse_22%_46%_at_16%_55%,rgba(160,70,78,0.14),transparent_100%),radial-gradient(ellipse_22%_46%_at_82%_50%,rgba(0,36,87,0.07),transparent_100%)] -mx-5 px-9 py-7">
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
                      className="bg-pulso-navy text-white"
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
            <span className="ml-auto pb-3 text-sm text-pulso-muted">
              {filas.length === 1 ? '1 aula' : `${filas.length} aulas`}
            </span>
          </div>

          <table className="w-full border-collapse overflow-hidden rounded-2xl border border-pulso-border bg-pulso-surface text-[13px]">
            <thead>
              <tr className="text-left text-pulso-muted">
                {['Código', 'Facultad', 'Aula', 'Meta', 'Logradas', 'Avance', 'Estado'].map((c) => (
                  <th key={c} className="border-b border-pulso-border px-3 py-2 font-semibold">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => {
                const cerrada = cerradas.includes(f.codigo)
                const completa = f.logradas >= f.meta
                const total = f.logradas + (conReemplazos ? f.reemplazos : 0)
                return (
                  <tr key={f.codigo}>
                    <td className="border-b border-pulso-border px-3 py-2">{f.codigo}</td>
                    <td className="border-b border-pulso-border px-3 py-2">{f.facultad}</td>
                    <td className="border-b border-pulso-border px-3 py-2">{f.aula}</td>
                    <td className="border-b border-pulso-border px-3 py-2 tabular-nums">{f.meta}</td>
                    <td className="border-b border-pulso-border px-3 py-2 tabular-nums">{Math.min(total, f.meta)}</td>
                    <td className="border-b border-pulso-border px-3 py-2">
                      <div className="h-1.5 w-40 rounded-full bg-pulso-bg">
                        <div className="h-1.5 rounded-full bg-pulso-monitoreo" style={{ width: `${Math.min(100, (total / f.meta) * 100)}%` }} />
                      </div>
                    </td>
                    <td className="border-b border-pulso-border px-3 py-2">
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
      </main>
    </div>
  )
}

function Cifra({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-pulso-border bg-pulso-surface px-4 py-3.5">
      <span className="text-xs text-pulso-muted">{rotulo}</span>
      <strong className="text-[22px] font-semibold tabular-nums">{valor}</strong>
    </div>
  )
}
