// La lista de preguntas de un gráfico, la misma en todos los tipos: cada fila con su enunciado entero, su código y sus
// datos, en el orden en que salen en la lámina, y al pie el selector para agregar otra. La usan los bloques de la
// multiapilada, la brecha y los gráficos de varias preguntas (ListaPreguntas).

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, X } from "../../../vendor/lucide-react";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { textoPlano } from "../textoPlano";
import { parseVarRef, type VarWithSource } from "../useVariables";
import { nombrePublico } from "../multiapiladas/temasPublicos";
import "./preguntas.css";

export type FilaDePregunta = {
  ref: string;
  texto: string;
  datos: string[];
  /** No existe en el instrumento cargado. */
  ausente?: boolean;
  /** Lo que impide que salga bien (otra escala, otra base). */
  aviso?: string;
};

/** La fila de una pregunta de la base: enunciado, código, público (si el estudio tiene varios) y respuestas. */
export function filaDeVariable(ref: string, v: VarWithSource | undefined, conPublico: boolean): FilaDePregunta {
  const { source, name } = parseVarRef(ref);
  const n = v?.n_non_empty;
  return {
    ref,
    texto: v ? textoPlano(v.label || name) : name,
    ausente: !v,
    datos: [
      name,
      ...(conPublico && source ? [nombrePublico(source)] : []),
      ...(typeof n === "number" ? [`${formatoConteo(n)} ${n === 1 ? "respuesta" : "respuestas"}`] : []),
    ],
  };
}

type Props = {
  filas: readonly FilaDePregunta[];
  onChange: (refs: string[]) => void;
  etiqueta: string;
  /** Lo que va entre una fila y la siguiente (el separador de la brecha). */
  entre?: (i: number) => ReactNode;
  /** El selector que agrega una pregunta. */
  children?: ReactNode;
};

export function FilasDePreguntas({ filas, onChange, etiqueta, entre, children }: Props) {
  const refs = filas.map((f) => f.ref);
  const mover = (i: number, d: -1 | 1) => {
    const siguiente = [...refs];
    [siguiente[i], siguiente[i + d]] = [siguiente[i + d], siguiente[i]];
    onChange(siguiente);
  };
  return (
    <div className="pulso-lpreg">
      {filas.length > 0 && (
        <ol className="pulso-lpreg-lista" aria-label={etiqueta} data-qa-geometry-group="graficos/preguntas" data-qa-geometry-contract="intrinsic">
          {filas.map((f, i) => (
            <li key={`${f.ref}-${i}`} className={`pulso-lpreg-fila${f.aviso ? " is-aviso" : ""}`}>
              <div className="pulso-lpreg-texto">
                <span className="pulso-lpreg-enunciado">{f.texto}</span>
                {(f.datos.length > 0 || f.ausente) && (
                  <span className="pulso-lpreg-datos">
                    {f.datos.map((d) => <span key={d}>{d}</span>)}
                    {f.ausente && <span className="is-aviso">No está en el instrumento cargado</span>}
                  </span>
                )}
                {f.aviso && <span className="pulso-lpreg-datos is-aviso">{f.aviso}</span>}
              </div>
              <span className="pulso-lpreg-acciones">
                {filas.length > 1 && (
                  <>
                    <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Subir ${f.texto}`} disabled={i === 0} onClick={() => mover(i, -1)}><ArrowUp aria-hidden="true" /></PulsoButton>
                    <PulsoButton variant="icon" tone="quiet" size="sm" aria-label={`Bajar ${f.texto}`} disabled={i === filas.length - 1} onClick={() => mover(i, 1)}><ArrowDown aria-hidden="true" /></PulsoButton>
                  </>
                )}
                <PulsoButton variant="icon" tone="quiet" size="sm" intent="remove" aria-label={`Quitar ${f.texto}`} onClick={() => onChange(refs.filter((_, j) => j !== i))}><X aria-hidden="true" /></PulsoButton>
              </span>
              {entre && i < filas.length - 1 && <div className="pulso-lpreg-entre">{entre(i)}</div>}
            </li>
          ))}
        </ol>
      )}
      {children}
    </div>
  );
}
