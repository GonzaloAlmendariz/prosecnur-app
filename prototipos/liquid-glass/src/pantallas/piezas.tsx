import { ROTULO_DECISION, type Aula, type Decision, type Hallazgo, type Severidad } from '../datos'
import { M } from '../medidas'

/** Piezas de la tabla que no llevan vidrio: iguales en las dos versiones. */
export function PillSeveridad({ severidad }: { severidad: Severidad }) {
  return (
    <span
      className={
        severidad === 'Error'
          ? 'rounded-full bg-pulso-error-bg px-2 py-0.5 text-xs text-pulso-error'
          : 'rounded-full bg-pulso-aviso-bg px-2 py-0.5 text-xs text-pulso-aviso'
      }
    >
      {severidad}
    </span>
  )
}

export function PillDecision({ decision }: { decision?: Decision }) {
  if (!decision) return <span className="text-xs text-pulso-muted">Sin decidir</span>
  return <span className="text-xs font-medium">{ROTULO_DECISION[decision]}</span>
}

export function TablaAvance({ filas, cerradas, conReemplazos }: { filas: Aula[]; cerradas: string[]; conReemplazos: boolean }) {
  return (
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
            <tr key={f.codigo} className={M.fila_tabla}>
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
  )
}

export function TablaHallazgos({ filas, decisiones, elegido, onElegir }: { filas: Hallazgo[]; decisiones: Record<string, Decision>; elegido: string; onElegir: (id: string) => void }) {
  return (
    <table className="w-full border-collapse text-[13px]">
      <thead className="sticky top-0 z-10 bg-white/90">
        <tr className="text-left text-pulso-muted">
          {['Caso', 'Regla', 'Valor', 'Severidad', 'Decisión'].map((c) => (
            <th key={c} className="border-b border-black/[0.06] px-3 py-2.5 font-semibold">{c}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filas.map((h) => (
          <tr
            key={h.id}
            onClick={() => onElegir(h.id)}
            className={`cursor-pointer transition-colors duration-150 ${h.id === elegido ? M.fila_elegida : M.fila_tabla}`}
          >
            <td className="border-b border-black/[0.05] px-3 py-2 tabular-nums">{h.caso}</td>
            <td className="border-b border-black/[0.05] px-3 py-2">{h.regla.nombre}</td>
            <td className="border-b border-black/[0.05] px-3 py-2">{h.valor}</td>
            <td className="border-b border-black/[0.05] px-3 py-2"><PillSeveridad severidad={h.regla.severidad} /></td>
            <td className="border-b border-black/[0.05] px-3 py-2"><PillDecision decision={decisiones[h.id]} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** La ficha del hallazgo elegido: caso, regla, variable, valor y severidad. */
export function DatosHallazgo({ hallazgo }: { hallazgo: Hallazgo }) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-pulso-muted">Hallazgo en el caso</span>
        <strong className="text-[22px] font-semibold tabular-nums">{hallazgo.caso}</strong>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
        <dt className="text-pulso-muted">Regla</dt>
        <dd>{hallazgo.regla.nombre}</dd>
        <dt className="text-pulso-muted">Variable</dt>
        <dd>{hallazgo.regla.variable}</dd>
        <dt className="text-pulso-muted">Valor</dt>
        <dd>{hallazgo.valor}</dd>
        <dt className="text-pulso-muted">Severidad</dt>
        <dd><PillSeveridad severidad={hallazgo.regla.severidad} /></dd>
      </dl>
    </>
  )
}
