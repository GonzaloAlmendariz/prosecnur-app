// Las respuestas de la escala que suman un indicador (serie, radar, brecha, matriz de cuadrantes). Las mismas fichas con
// que se eligen las categorías del Top Two Box y las respuestas destacadas.

import { useId } from "react";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import "./preguntas.css";

type Props = {
  rotulo: string;
  escala: readonly { codigo: string; etiqueta: string }[];
  marcadas: ReadonlySet<string>;
  onAlternar: (codigo: string, marcada: boolean) => void;
};

export function RespuestasQueSuman({ rotulo, escala, marcadas, onAlternar }: Props) {
  const id = useId();
  if (!escala.length) return null;
  return (
    <div className="pulso-f6-dato is-apilado" data-qa="respuestas-que-suman">
      <span className="pulso-f6-dato-rotulo" id={id}>{rotulo}</span>
      <div className="pulso-lpreg-fichas" role="group" aria-labelledby={id} data-qa-geometry-group="graficos/respuestas-que-suman" data-qa-geometry-contract="intrinsic">
        {escala.map((o) => (
          <ChipSeleccion key={o.codigo} etiqueta={o.etiqueta} activo={marcadas.has(o.codigo)} envuelve onAlternar={(on) => onAlternar(o.codigo, on)} />
        ))}
      </div>
    </div>
  );
}
