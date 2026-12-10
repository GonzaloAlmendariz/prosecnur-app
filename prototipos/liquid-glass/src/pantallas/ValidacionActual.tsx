import { useMemo, useState } from 'react'

import { Boton, BarraModulo, CifraActual, Dialogo, Segmentado, Selector, Tarjeta, useAvisar } from '../actual/ui'
import { CASOS_EN_BASE, HALLAZGOS, REGLAS, ROTULO_DECISION, type Decision } from '../datos'
import { DatosHallazgo, TablaHallazgos } from './piezas'

type FiltroSeveridad = 'todos' | 'Error' | 'Advertencia'

/** La misma pantalla de Validación con el estilo actual de la app. */
export function ValidacionActual() {
  const avisar = useAvisar()
  const [pestana, setPestana] = useState('hallazgos')
  const [regla, setRegla] = useState<string | null>(null)
  const [severidad, setSeveridad] = useState<FiltroSeveridad>('todos')
  const [decisiones, setDecisiones] = useState<Record<string, Decision>>({})
  const [elegido, setElegido] = useState(HALLAZGOS[0].id)
  const [propuesta, setPropuesta] = useState<Decision>('mantener')
  const [dialogo, setDialogo] = useState(false)

  const filas = useMemo(
    () => HALLAZGOS.filter((h) => (regla ? h.regla.id === regla : true)).filter((h) => (severidad === 'todos' ? true : h.regla.severidad === severidad)),
    [regla, severidad],
  )
  const actual = HALLAZGOS.find((h) => h.id === elegido) ?? HALLAZGOS[0]
  const decididos = Object.keys(decisiones).length
  const excluidos = new Set(HALLAZGOS.filter((h) => decisiones[h.id] === 'excluir').map((h) => h.caso)).size

  const decidir = (d: Decision) => {
    setDecisiones((prev) => ({ ...prev, [actual.id]: d }))
    avisar(`${actual.caso}: ${ROTULO_DECISION[d].toLowerCase()}`)
    const siguiente = filas.find((h) => h.id !== actual.id && !decisiones[h.id])
    if (siguiente) {
      setElegido(siguiente.id)
      setPropuesta('mantener')
    }
  }

  return (
    <div className="grid h-full grid-rows-[auto_auto_auto_minmax(0,1fr)] gap-4 bg-pulso-bg">
      <BarraModulo
        color="#0f766e"
        modulo="Procesamiento"
        contexto="Validación"
        centro={
          <Segmentado
            rotulo="Pestañas de Validación"
            valor={pestana}
            onCambio={setPestana}
            opciones={[
              { value: 'explorar', label: 'Explorar' },
              { value: 'reglas', label: 'Reglas' },
              { value: 'hallazgos', label: 'Hallazgos' },
              { value: 'cierre', label: 'Cierre' },
            ]}
          />
        }
        acciones={<Boton primario onClick={() => avisar('Hallazgos exportados', `${filas.length} filas en XLSX`)}>Exportar</Boton>}
      />

      <section className="grid grid-cols-4 gap-3 px-5">
        <CifraActual rotulo="Casos en la base" valor={String(CASOS_EN_BASE)} />
        <CifraActual rotulo="Hallazgos" valor={String(HALLAZGOS.length)} />
        <CifraActual rotulo="Decididos" valor={`${decididos} de ${HALLAZGOS.length}`} />
        <CifraActual rotulo="Casos excluidos" valor={String(excluidos)} />
      </section>

      <div className="flex items-end gap-3 px-5">
        <Selector
          rotulo="Regla"
          ancho="w-80"
          valor={regla ?? 'todas'}
          onCambio={(v) => setRegla(v === 'todas' ? null : v)}
          opciones={[{ value: 'todas', label: 'Todas' }, ...REGLAS.map((r) => ({ value: r.id, label: r.nombre }))]}
        />
        <Segmentado
          rotulo="Severidad"
          valor={severidad}
          onCambio={setSeveridad}
          opciones={[
            { value: 'todos', label: 'Todos' },
            { value: 'Error', label: 'Errores' },
            { value: 'Advertencia', label: 'Advertencias' },
          ]}
        />
        <span className="ml-auto pb-1.5 text-[13px] text-pulso-muted">{filas.length === 1 ? '1 hallazgo' : `${filas.length} hallazgos`}</span>
      </div>

      <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_340px] gap-3 px-5 pb-5">
        <Tarjeta className="min-h-0 overflow-auto px-2 py-1">
          <TablaHallazgos filas={filas} decisiones={decisiones} elegido={actual.id} onElegir={setElegido} />
        </Tarjeta>
        <Tarjeta className="flex min-h-0 flex-col gap-4 overflow-auto p-5">
          <DatosHallazgo hallazgo={actual} />
          <div className="mt-auto flex flex-col gap-3">
            <span className="text-[13px] font-semibold">Decisión</span>
            <Segmentado
              rotulo="Decisión"
              valor={propuesta}
              onCambio={setPropuesta}
              opciones={[
                { value: 'mantener', label: 'Mantener' },
                { value: 'corregir', label: 'Corregir' },
                { value: 'excluir', label: 'Excluir caso' },
              ]}
            />
            <Boton primario onClick={() => (propuesta === 'excluir' ? setDialogo(true) : decidir(propuesta))}>Aplicar decisión</Boton>
          </div>
        </Tarjeta>
      </div>

      <Dialogo
        abierto={dialogo}
        titulo={`¿Excluir el caso ${actual.caso}?`}
        descripcion="Sale de la base limpia y de todas las tablas de Analítica."
        accion="Excluir caso"
        onCerrar={() => setDialogo(false)}
        onAccion={() => decidir('excluir')}
      />
    </div>
  )
}
