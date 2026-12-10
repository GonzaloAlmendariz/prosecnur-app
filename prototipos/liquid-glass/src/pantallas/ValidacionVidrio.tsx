import { useMemo, useState } from 'react'

import { GlassButton, GlassTabs } from '@/components/liquid-glass'
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '@/components/liquid-glass/glass-dialog'
import { GlassSelect } from '@/components/liquid-glass/glass-select'
import { toast } from '@/components/liquid-glass/glass-toast'

import { CASOS_EN_BASE, HALLAZGOS, REGLAS, ROTULO_DECISION, type Decision } from '../datos'
import { Cifra, FONDO, OPTICA_SUAVE, PANEL } from './MonitoreoVidrio'
import { M } from '../medidas'
import { DatosHallazgo, TablaHallazgos } from './piezas'

type FiltroSeveridad = 'todos' | 'Error' | 'Advertencia'

/** Procesamiento > Validación > Hallazgos con los componentes de la librería tal cual. */
export function ValidacionVidrio() {
  const [pestana, setPestana] = useState('hallazgos')
  const [regla, setRegla] = useState<string | null>(null)
  const [severidad, setSeveridad] = useState<FiltroSeveridad>('todos')
  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({})
  const [elegido, setElegido] = useState(HALLAZGOS[0].id)
  const [propuesta, setPropuesta] = useState<Decision>('mantener')

  const filas = useMemo(
    () => HALLAZGOS.filter((h) => (regla ? h.regla.id === regla : true)).filter((h) => (severidad === 'todos' ? true : h.regla.severidad === severidad)),
    [regla, severidad],
  )
  const actual = HALLAZGOS.find((h) => h.id === elegido) ?? HALLAZGOS[0]
  const decididos = Object.keys(decisiones).length
  const excluidos = new Set(HALLAZGOS.filter((h) => decisiones[h.id] === 'excluir').map((h) => h.caso)).size

  const decidir = (d: Decision) => {
    setDecisiones((prev) => ({ ...prev, [actual.id]: d }))
    toast(`${actual.caso}: ${ROTULO_DECISION[d].toLowerCase()}`)
    const siguiente = filas.find((h) => h.id !== actual.id && !decisiones[h.id])
    if (siguiente) {
      setElegido(siguiente.id)
      setPropuesta('mantener')
    }
  }

  return (
    <div className="grid h-full grid-rows-[auto_auto_minmax(0,1fr)]" style={{ background: FONDO }}>
      <header className={M.barra}>
        <div className="flex items-center gap-2 pr-4">
          <span aria-hidden className="size-2.5 rounded-full bg-pulso-procesamiento" />
          <span className={M.modulo}>Procesamiento</span>
          <span className="text-[13px] text-pulso-muted">Validación</span>
        </div>
        <GlassTabs
          aria-label="Pestañas de Validación"
          size="md"
          value={pestana}
          onValueChange={(v) => v && setPestana(v)}
          className="mx-auto"
          options={[
            { value: 'explorar', label: 'Explorar' },
            { value: 'reglas', label: 'Reglas' },
            { value: 'hallazgos', label: 'Hallazgos' },
            { value: 'cierre', label: 'Cierre' },
          ]}
        />
        <GlassButton
          material="tinted"
          className="bg-pulso-navy text-white"
          onClick={() => toast.success('Hallazgos exportados', { description: `${filas.length} filas en XLSX` })}
        >
          Exportar
        </GlassButton>
      </header>

      {/* Fila de filtros: controles de 32 px, rótulo a la izquierda del select. */}
      <div className={M.fila}>
        <GlassSelect
          label="Regla"
          value={regla ?? 'todas'}
          onValueChange={(v) => setRegla(!v || v === 'todas' ? null : v)}
          options={[{ value: 'todas', label: 'Todas' }, ...REGLAS.map((r) => ({ value: r.id, label: r.nombre }))]}
          className={`${M.selectEnLinea} [&_[data-glass-host]]:!w-72`}
        />
        <GlassTabs
          aria-label="Severidad"
          size="sm"
          className={`${M.pestanas32} ml-2`}
          value={severidad}
          onValueChange={(v) => v && setSeveridad(v)}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'Error', label: 'Errores' },
            { value: 'Advertencia', label: 'Advertencias' },
          ]}
        />
        <span className="ml-auto text-[13px] text-pulso-muted">{filas.length === 1 ? '1 hallazgo' : `${filas.length} hallazgos`}</span>
      </div>

      <div className={M.contenidoFijo}>
      <section className="grid shrink-0 grid-cols-4 gap-3">
        <Cifra rotulo="Casos en la base" valor={String(CASOS_EN_BASE)} />
        <Cifra rotulo="Hallazgos" valor={String(HALLAZGOS.length)} />
        <Cifra rotulo="Decididos" valor={`${decididos} de ${HALLAZGOS.length}`} />
        <Cifra rotulo="Casos excluidos" valor={String(excluidos)} />
      </section>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px] gap-3">
        <div className={`min-h-0 overflow-auto ${PANEL} px-2 py-1`}>
          <TablaHallazgos filas={filas} decisiones={decisiones} elegido={actual.id} onElegir={setElegido} />
        </div>

        {/* Ficha del hallazgo: panel plano (la librería pone vidrio en los controles, no en los paneles). */}
        <aside className={`flex min-h-0 flex-col gap-4 overflow-auto ${PANEL} ${M.relleno}`}>
          <DatosHallazgo hallazgo={actual} />
          <div className="mt-auto flex flex-col gap-3">
            <span className={M.titulo}>Decisión</span>
            <GlassTabs
              aria-label="Decisión"
              size="sm"
              className={M.pestanas32}
              value={propuesta}
              onValueChange={(v) => v && setPropuesta(v)}
              options={[
                { value: 'mantener', label: 'Mantener' },
                { value: 'corregir', label: 'Corregir' },
                { value: 'excluir', label: 'Excluir caso' },
              ]}
            />
            {propuesta === 'excluir' ? (
              <GlassDialog>
                <GlassDialogTrigger size="sm" material="tinted" className="bg-pulso-navy text-white">Aplicar decisión</GlassDialogTrigger>
                <GlassDialogContent optics={OPTICA_SUAVE}>
                  <GlassDialogTitle>¿Excluir el caso {actual.caso}?</GlassDialogTitle>
                  <GlassDialogDescription>Sale de la base limpia y de todas las tablas de Analítica.</GlassDialogDescription>
                  <GlassDialogFooter>
                    <GlassDialogClose>Cancelar</GlassDialogClose>
                    <GlassDialogClose variant="solid" className="!bg-pulso-navy text-white" onClick={() => decidir('excluir')}>
                      Excluir caso
                    </GlassDialogClose>
                  </GlassDialogFooter>
                </GlassDialogContent>
              </GlassDialog>
            ) : (
              <GlassButton size="sm" material="tinted" className="bg-pulso-navy text-white" onClick={() => decidir(propuesta)}>
                Aplicar decisión
              </GlassButton>
            )}
          </div>
        </aside>
      </div>
      </div>
    </div>
  )
}
