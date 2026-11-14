/**
 * El motivo de la decisión, en el pie de la Decisión junto a "Guardar" (V-03
 * de la segunda pasada de Procesamiento). Antes vivía al final del cuerpo,
 * 535 px bajo el borde a 1366x768, mientras el pie pedía escribirlo. Es una
 * línea que crece con el texto; "Frecuentes" abre los motivos ya usados en la
 * base y los habituales del tratamiento (`motivosFrecuentes`). Campo y botón
 * van en una fila, así que la lista abre justo encima del campo, sobre los
 * tratamientos: con el rótulo encima llegaba a tapar "Decisión" y "Sobre qué
 * casos" (H10 de la QA de la segunda pasada).
 */
import { useId, useRef } from "react";
import { ListPlus } from "../../../vendor/lucide-react";
import { Popover } from "../../../components/Popover";
import { conMotivo } from "./motivosFrecuentes";

export function MotivoDeDecision({
  valor,
  onCambio,
  frecuentes,
  falta,
  idCausa,
}: {
  valor: string;
  onCambio: (motivo: string) => void;
  frecuentes: readonly string[];
  /** Guardar espera el motivo: el campo se marca. */
  falta: boolean;
  /** El id de la línea que dice por qué no se puede guardar, si la hay. */
  idCausa?: string;
}) {
  const id = useId();
  const campo = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="pulso-hz-motivo-pie" data-falta={falta ? "" : undefined}>
      <div className="pulso-hz-motivo-cabeza">
        <label htmlFor={id}>Motivo</label>
        {frecuentes.length ? (
          <Popover
            align="end"
            side="top"
            maxWidth={300}
            ariaLabel="Motivos frecuentes"
            className="pulso-hz-frecuentes"
            cerrarAlCambiar={valor}
            trigger={(
              <button type="button" className="pulso-hz-frecuentes-boton">
                <ListPlus size={13} aria-hidden="true" />
                Frecuentes
              </button>
            )}
          >
            <ul className="pulso-hz-frecuentes-lista">
              {frecuentes.map((m) => (
                <li key={m}>
                  <button
                    type="button"
                    className="pulso-hz-frecuente"
                    onClick={() => {
                      onCambio(conMotivo(valor, m));
                      window.requestAnimationFrame(() => campo.current?.focus());
                    }}
                  >
                    {m}
                  </button>
                </li>
              ))}
            </ul>
          </Popover>
        ) : null}
      </div>
      <textarea
        ref={campo}
        id={id}
        className="pulso-input pulso-hz-motivo"
        rows={1}
        value={valor}
        placeholder="Escribe el motivo"
        aria-describedby={falta && idCausa ? idCausa : undefined}
        onChange={(e) => onCambio(e.target.value)}
      />
    </div>
  );
}
