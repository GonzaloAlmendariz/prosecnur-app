/**
 * Las pautas de revisión del hallazgo abierto (ítem 27): qué mirar en los
 * casos antes de decidir. Van bajo la cifra del hallazgo, como un botón con
 * su cuenta que abre la lista (V-02 de la segunda
 * pasada): abiertas debajo de la frase ocupaban unos 90 px y empujaban la
 * tabla de casos fuera de la vista. Los textos salen de `pautasDelHallazgo.ts`;
 * la situación de cada decisión va en su opción, en la columna Decisión.
 */
import { useId } from "react";
import { ClipboardCheck } from "../../../vendor/lucide-react";
import { Popover } from "../../../components/Popover";
import { formatoConteo } from "../../../lib/formatoNumero";

export function PautasDeRevision({ pautas }: { pautas: readonly string[] }) {
  const idTitulo = useId();
  if (!pautas.length) return null;
  return (
    <Popover
      align="end"
      maxWidth={380}
      ariaLabel="Pautas de revisión"
      className="pulso-hz-pautas-popover"
      trigger={(
        <button type="button" className="pulso-hz-pautas-boton">
          <ClipboardCheck size={13} aria-hidden="true" />
          Pautas de revisión
          <span className="pulso-hz-pautas-n" aria-label={`${formatoConteo(pautas.length)} ${pautas.length === 1 ? "pauta" : "pautas"}`}>
            {formatoConteo(pautas.length)}
          </span>
        </button>
      )}
    >
      <section className="pulso-hz-pautas" aria-labelledby={idTitulo}>
        <h4 id={idTitulo}>
          <ClipboardCheck size={14} aria-hidden="true" />
          Pautas de revisión
        </h4>
        <ol className="pulso-hz-pautas-lista">
          {pautas.map((p) => <li key={p}>{p}</li>)}
        </ol>
      </section>
    </Popover>
  );
}
