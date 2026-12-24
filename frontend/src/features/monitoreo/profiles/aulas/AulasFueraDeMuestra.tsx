// Las aulas que Material agregó fuera de la muestra (por ejemplo, la lista de un ciclo que
// entrega el cliente). Tienen enlace y respuestas, pero no entran al avance ni a las metas del
// diseño: se cuentan aquí, aparte (api/R/monitoreo_aulas_fuera_muestra.R).

import { Termino } from "../../../../components/Termino";
import type { MonitoreoAulasFueraDeMuestra } from "../../../../api/monitoreo";
import { BloqueDeMonitoreo } from "../../core/BloqueDeMonitoreo";
import { fmt } from "./kpisDeAulas";
import "./aulasFueraDeMuestra.css";

type Props = { fuera: MonitoreoAulasFueraDeMuestra | null | undefined };

export function AulasFueraDeMuestra({ fuera }: Props) {
  if (!fuera || !fuera.total) return null;
  const conDocente = fuera.aulas.some((a) => a.docente);
  return (
    <BloqueDeMonitoreo
      data-qa-geometry-group="monitoring-aulas-fuera-de-muestra"
      data-qa-geometry-contract="intrinsic"
      className="mon-fm-bloque"
      titulo="Fuera de la muestra"
      bajada={`${fmt(fuera.total)} ${fuera.total === 1 ? "agregada" : "agregadas"} en Material, ${fmt(fuera.respuestas_validas)} ${fuera.respuestas_validas === 1 ? "efectiva" : "efectivas"}`}
      lectura="Se agregaron en Material de campo sin pasar por la selección. No suman al avance, a las metas ni a las cuotas del diseño."
    >
      <div className="mon-profile-table-wrap" data-qa-geometry-capacity="owned" data-qa-geometry-member>
        <table className="mon-profile-table">
          <thead>
            <tr>
              <th>Código</th>
              <th>Curso</th>
              {conDocente ? <th>Docente</th> : null}
              <th className="es-cifra"><Termino>Efectivas</Termino></th>
            </tr>
          </thead>
          <tbody>
            {fuera.aulas.map((a) => (
              <tr key={a.codigo}>
                <td><strong>{a.codigo}</strong></td>
                <td>{a.curso || "—"}{a.facultad ? <><br /><small>{a.facultad}</small></> : null}</td>
                {conDocente ? <td>{a.docente || "—"}</td> : null}
                <td className="es-cifra">{fmt(a.respuestas_validas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}
