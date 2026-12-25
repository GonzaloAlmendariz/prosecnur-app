// Qué es cada barra del bloque: una pregunta, un grupo o un público.

import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import type { TipoBarra } from "./modeloBloques";

const ROTULO: Readonly<Record<TipoBarra, string>> = { pregunta: "Pregunta", grupo: "Grupo", publico: "Público" };
const TITULO: Readonly<Record<TipoBarra, string>> = {
  pregunta: "Varias preguntas de la misma escala, una barra por pregunta",
  grupo: "Una o más preguntas divididas por sexo, ciclo, sede u otra variable",
  publico: "Uno o más enunciados, y en cada uno una barra por público",
};
const TIPOS: readonly TipoBarra[] = ["pregunta", "grupo", "publico"];

type Props = {
  valor: TipoBarra;
  onCambiar: (t: TipoBarra) => void;
  /** Por qué no se puede elegir una opción; se lee debajo, no solo al pasar el cursor. */
  motivos: Partial<Record<TipoBarra, string>>;
  etiqueta: string;
  /** Con varios bloques el motivo es el mismo: se lee en el primero. */
  conMotivo: boolean;
};

export function SelectorTipoBarra({ valor, onCambiar, motivos, etiqueta, conMotivo }: Props) {
  const bloqueados = !conMotivo ? [] : TIPOS.filter((t) => motivos[t] && t !== valor);
  return (
    <div className="pulso-mapi-tipo">
      <span className="pulso-f6-dato-rotulo" aria-hidden="true">Cada barra</span>
      <RadioSegmentado<TipoBarra> etiqueta={etiqueta} qaGrupo="graficos/mapi-tipo-barra" valor={valor} onCambiar={onCambiar}
        opciones={TIPOS.map((t) => ({ clave: t, rotulo: ROTULO[t], titulo: motivos[t] ?? TITULO[t], deshabilitada: t !== valor && !!motivos[t] }))} />
      {bloqueados.map((t) => <p key={t} className="pulso-mapi-motivo">{motivos[t]}</p>)}
    </div>
  );
}
