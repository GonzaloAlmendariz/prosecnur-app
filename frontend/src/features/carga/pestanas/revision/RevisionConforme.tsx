import { useId } from "react";
import { CheckCircle2 } from "../../../../vendor/lucide-react";
import { PulsoButtonEnlace } from "../../../../components/PulsoButton";
import type { FilaConforme } from "./revisionConformeModel";

/**
 * El centro de Revisión cuando la base no deja nada por decidir: una ficha con
 * lo que se comprobó (las mismas comprobaciones de la columna izquierda, con
 * sus cifras) y el paso siguiente, si el estudio entero puede seguir.
 */
export function RevisionConforme({ filas, puedeContinuar }: { filas: readonly FilaConforme[]; puedeContinuar: boolean }) {
  const idTitulo = useId();
  return (
    <section className="pulso-revision-conforme" aria-labelledby={idTitulo} data-revision-conforme="">
      <span className="pulso-revision-conforme-tesela" aria-hidden="true">
        <CheckCircle2 size={20} />
      </span>
      <h3 id={idTitulo} className="pulso-revision-conforme-titulo">Base conforme</h3>
      <dl
        className="pulso-revision-conforme-ficha"
        // C1: cada fila mide lo que piden su nombre y su resultado.
        data-qa-geometry-group="carga/revision-conforme"
        data-qa-geometry-contract="intrinsic"
      >
        {filas.map((fila) => (
          <div key={fila.clave} className="pulso-revision-conforme-fila" data-qa-geometry-member="">
            <dt>{fila.titulo}</dt>
            <dd>{fila.detalle}</dd>
          </div>
        ))}
      </dl>
      {puedeContinuar ? (
        <PulsoButtonEnlace variant="primary" size="md" nav href="/validacion">Ir a Validación</PulsoButtonEnlace>
      ) : null}
    </section>
  );
}
