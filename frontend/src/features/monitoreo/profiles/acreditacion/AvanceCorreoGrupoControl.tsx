import { useId } from "react";

import { Termino } from "../../../../components/Termino";
import type { MonitoreoMailchimpPublico } from "../../../../api/monitoreoMailchimp";
import { cifra, porcentaje } from "./avanceCorreoModelo";
import { clasePublico, type PaletaDePublicos } from "./paletaPublicos";
import { CabezaBloqueCorreo } from "./CabezaBloqueCorreo";

// Avance › Correo › Grupo de control. El grupo lo sortea Material de campo (Correo › Origen › Reglas) y no recibe
// ningún envío. Decisión de Gonzalo (06.12): sigue dentro del universo y del denominador del avance de su público;
// aquí sólo se compara su tasa de respuesta con la del resto, cada una sobre su propio universo. Sin grupo en ningún
// público, el bloque no aparece.

export function AvanceCorreoGrupoControl({ publicos, paleta }: { publicos: MonitoreoMailchimpPublico[]; paleta: PaletaDePublicos }) {
  const ids = useId();
  const conGrupo = publicos.filter((p) => p.control);
  if (!conGrupo.length) return null;
  return (
    <section className="mon-correo-bloque" aria-labelledby={`${ids}-t`}>
      <CabezaBloqueCorreo
        id={`${ids}-t`}
        titulo="Grupo de control"
        meta="Respuesta de quienes no recibieron correos frente al resto del público; los dos cuentan en el avance"
      />
      <div className="mon-correo-tabla-marco">
        <table className="mon-correo-tabla">
          <thead>
            <tr>
              <th scope="col" className="es-publico"><Termino>Público</Termino></th>
              <th scope="col" className="is-num">Grupo de control</th>
              <th scope="col" className="is-num">Respuesta del grupo</th>
              <th scope="col" className="is-num">Resto del público</th>
              <th scope="col" className="is-num">Respuesta del resto</th>
              <th scope="col" className="is-num">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {conGrupo.map((p) => {
              const c = p.control!;
              const dif = c.tasa != null && c.resto_tasa != null ? c.resto_tasa - c.tasa : null;
              return (
                <tr key={p.actor} className={clasePublico(paleta, p.actor)}>
                  <th scope="row" className="es-publico">
                    <span className="mon-correo-publico-cab"><i className="mon-publico-punto" aria-hidden />{p.actor}</span>
                  </th>
                  <td className="is-num">{cifra(c.universo)}</td>
                  <td className="is-num">{cifra(c.efectivas)} ({porcentaje(c.tasa)})</td>
                  <td className="is-num">{cifra(c.resto_universo)}</td>
                  <td className="is-num">{cifra(c.resto_efectivas)} ({porcentaje(c.resto_tasa)})</td>
                  <td className="is-num es-fuerte">{dif == null ? cifra(null) : `${dif >= 0 ? "+" : ""}${(100 * dif).toFixed(1)} puntos`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
