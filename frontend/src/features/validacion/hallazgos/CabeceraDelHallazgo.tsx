/**
 * La cabecera del hallazgo abierto (prototipo `cabHall`, `vistas.js:158`): la
 * frase de la regla en su tarjeta (clase, origen y "Ver la regla") y, al lado,
 * la cifra con su base y su proporción.
 *
 * La frase es la única narrativa de la regla (catálogo M3, la misma de Reglas).
 * Debajo, a todo el ancho, va el "Detalle" que el equipo escribió en la regla,
 * si lo escribió; con la ventana baja queda en el title de la frase.
 * La base es la de la última auditoría de la regla ("de 72 que respondieron la
 * pregunta"); si el motor no la publica, la cifra va sola, sin proporción.
 *
 * La cifra va al lado de la frase mientras el contenedor tenga ancho (V-02 de
 * la segunda pasada, como el prototipo); apilada, la cabecera medía casi el
 * doble y empujaba la tabla de casos. Las pautas de revisión van como botón
 * bajo la cifra (`PautasDeRevision`).
 */
import { CifraHallazgo } from "../../../components/procesamiento/CifraHallazgo";
import { FraseRegla } from "../../../components/procesamiento/FraseRegla";
import { PulsoButton } from "../../../components/PulsoButton";
import { enumerar } from "../../../lib/enumerar";
import { formatoConteo } from "../../../lib/formatoNumero";
import type { NarrativaDeRegla } from "../../../api/validacionAuditoria";
import { FraseDelHallazgo } from "./FraseDelHallazgo";
import { PautasDeRevision } from "./PautasDeRevision";
import { rotuloDeClase, type CifraDelHallazgo } from "./modeloHallazgos";

export function CabeceraDelHallazgo({
  narrativa,
  nombre,
  origen,
  n,
  unidad,
  cifra,
  onVerRegla,
  pautas = [],
  coincidentes = [],
}: {
  narrativa: NarrativaDeRegla;
  nombre: string;
  origen: string;
  n: number;
  unidad: "casos" | "respuestas";
  cifra: CifraDelHallazgo | null;
  onVerRegla: () => void;
  /** Pautas de revisión del tipo de hallazgo (ítem 27). */
  pautas?: readonly string[];
  /** Las otras reglas que marcan estos mismos valores. */
  coincidentes?: readonly string[];
}) {
  const clase = narrativa.clase === "caso_a_revisar" ? "revisar" : "inconsistencia";
  const singular = unidad === "respuestas" ? "respuesta marcada" : "caso marcado";
  const plural = unidad === "respuestas" ? "respuestas marcadas" : "casos marcados";
  return (
    <div className="pulso-hz-cabecera-marco">
      <div className="pulso-hz-cabecera" data-qa-geometry-group="validacion/hallazgos-cabecera" data-qa-geometry-contract="intrinsic">
        {/* Con la ventana baja el detalle sale de la vista: queda en este title (QA 5, H1). */}
        <div className="pulso-hz-cabecera-texto" title={narrativa.detalle ? `Detalle de la regla: ${narrativa.detalle}` : undefined}>
          <FraseRegla
            tamano="compacto"
            className="pulso-hz-frase"
            tipo={(
              <>
                <span className="pulso-rl-clase" data-clase={clase}>{rotuloDeClase(narrativa.clase)}</span>
                <span className="pulso-hz-origen">{origen}</span>
              </>
            )}
            accion={(
              <>
                <PulsoButton variant="link" size="sm" onClick={onVerRegla}>Ver la regla</PulsoButton>
                {/* Con la ventana baja las pautas van aquí y no bajo la cifra (X5, H1; hallazgos.css). */}
                <span className="pulso-hz-pautas-en-frase"><PautasDeRevision pautas={pautas} compacta /></span>
              </>
            )}
          >
            {narrativa.frase.length ? <FraseDelHallazgo piezas={narrativa.frase} /> : nombre}
          </FraseRegla>
        </div>
        <div className="pulso-hz-cabecera-lado">
          {cifra ? (
            <CifraHallazgo
              className="pulso-hz-cifra"
              cifra={cifra.cifra}
              base={cifra.base}
              proporcion={cifra.proporcion}
              tono={narrativa.clase === "caso_a_revisar" ? "aviso" : "inconsistencia"}
            />
          ) : (
            <div className="pulso-hz-cifra pulso-hz-cifra--sola">
              <strong>{formatoConteo(n)}</strong>
              <span>{n === 1 ? singular : plural}</span>
            </div>
          )}
          <span className="pulso-hz-pautas-en-lado"><PautasDeRevision pautas={pautas} /></span>
        </div>
        {/* A todo el ancho bajo la frase y la cifra (QA 5, H1): dentro de la columna de la frase
            partía en dos renglones y estiraba la cifra con hueco debajo (C3). */}
        {coincidentes.length ? (
          <p className="pulso-hz-detalle">
            <span className="pulso-hz-detalle-rotulo">{coincidentes.length === 1 ? "Otra regla con los mismos casos:" : "Otras reglas con los mismos casos:"}</span> {enumerar(coincidentes.map((c) => `"${c}"`))}
          </p>
        ) : null}
        {narrativa.detalle ? (
          <p className="pulso-hz-detalle">
            <span className="pulso-hz-detalle-rotulo">Detalle de la regla:</span> {narrativa.detalle}
          </p>
        ) : null}
      </div>
    </div>
  );
}
