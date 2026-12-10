import { useMemo, useState } from 'react'

import { Boton, BarraModulo, CifraActual, Desplegable, Dialogo, Interruptor, Segmentado, Selector, Tarjeta, useAvisar } from '../actual/ui'
import { AULAS, FACULTADES, armarCsv, pct, resumirAvance } from '../datos'
import { TablaAvance } from './piezas'

/** La misma pantalla de Monitoreo con el estilo actual de la app. */
export function MonitoreoActual() {
  const avisar = useAvisar()
  const [seccion, setSeccion] = useState('avance')
  const [facultad, setFacultad] = useState<string | null>(null)
  const [soloPendientes, setSoloPendientes] = useState(false)
  const [conReemplazos, setConReemplazos] = useState(true)
  const [cerradas, setCerradas] = useState<string[]>([])
  const [filtros, setFiltros] = useState(false)
  const [dialogo, setDialogo] = useState(false)

  const filas = useMemo(
    () => AULAS.filter((a) => (facultad ? a.facultad === facultad : true)).filter((a) => (soloPendientes ? a.logradas < a.meta : true)),
    [facultad, soloPendientes],
  )
  const { logradas, meta, completas } = resumirAvance(filas, conReemplazos)

  return (
    <div className="grid h-full grid-rows-[auto_auto_auto_minmax(0,1fr)] gap-4 bg-pulso-bg">
      <BarraModulo
        color="#a0464e"
        modulo="Monitoreo"
        contexto="Acreditación"
        centro={
          <Segmentado
            rotulo="Secciones de Monitoreo"
            valor={seccion}
            onCambio={setSeccion}
            opciones={[
              { value: 'avance', label: 'Avance' },
              { value: 'cobertura', label: 'Cobertura' },
              { value: 'rechazos', label: 'Rechazos' },
              { value: 'equipo', label: 'Equipo' },
            ]}
          />
        }
        acciones={
          <>
            <Desplegable abierto={filtros} onAbierto={setFiltros} boton={<Boton>Filtros</Boton>}>
              <strong className="text-[14px] font-semibold">Filtros</strong>
              <p className="-mt-2 text-[13px] text-pulso-muted">Se aplican a las cifras y a la tabla.</p>
              <Interruptor rotulo="Solo aulas pendientes" activo={soloPendientes} onCambio={setSoloPendientes} />
              <Interruptor rotulo="Contar reemplazos" activo={conReemplazos} onCambio={setConReemplazos} />
            </Desplegable>
            <Boton
              primario
              onClick={async () => {
                const bytes = (await new Blob([armarCsv(filas)], { type: 'text/csv' }).arrayBuffer()).byteLength
                avisar('Avance exportado', `${filas.length} aulas, ${(bytes / 1024).toFixed(1)} KB`)
              }}
            >
              Exportar
            </Boton>
          </>
        }
      />

      <section className="grid grid-cols-4 gap-3 px-5">
        <CifraActual rotulo="Encuestas logradas" valor={`${logradas} (${pct(logradas, meta)} %)`} />
        <CifraActual rotulo="Meta" valor={String(meta)} />
        <CifraActual rotulo="Aulas completas" valor={`${completas} de ${filas.length}`} />
        <CifraActual rotulo="Aulas cerradas" valor={String(cerradas.length)} />
      </section>

      <div className="flex items-end gap-2 px-5">
        <Selector
          rotulo="Facultad"
          valor={facultad ?? 'todas'}
          onCambio={(v) => setFacultad(v === 'todas' ? null : v)}
          opciones={[{ value: 'todas', label: 'Todas' }, ...FACULTADES.map((f) => ({ value: f, label: f }))]}
        />
        {facultad ? <Boton onClick={() => setDialogo(true)}>Cerrar campo</Boton> : null}
        <span className="ml-auto pb-1.5 text-[13px] text-pulso-muted">{filas.length === 1 ? '1 aula' : `${filas.length} aulas`}</span>
      </div>

      <div className="min-h-0 px-5 pb-5">
        <Tarjeta className="h-full overflow-auto px-2 py-1">
          <TablaAvance filas={filas} cerradas={cerradas} conReemplazos={conReemplazos} />
        </Tarjeta>
      </div>

      <Dialogo
        abierto={dialogo}
        titulo={`¿Cerrar el campo de ${facultad ?? ''}?`}
        descripcion="Sus aulas pendientes dejan de recibir encuestas."
        accion="Cerrar campo"
        onCerrar={() => setDialogo(false)}
        onAccion={() => {
          setCerradas((c) => [...new Set([...c, ...AULAS.filter((a) => a.facultad === facultad).map((a) => a.codigo)])])
          avisar(`Campo de ${facultad} cerrado`)
        }}
      />
    </div>
  )
}
