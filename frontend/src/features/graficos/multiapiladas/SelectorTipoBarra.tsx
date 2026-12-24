// Qué es cada barra del bloque: una pregunta, un grupo o un público. Cada opción lleva una miniatura del gráfico que
// sale, que reemplaza al boceto y a los tres párrafos que antes ocupaban la primera pantalla del editor.

import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import type { TipoBarra } from "./modeloBloques";

const ROTULO: Readonly<Record<TipoBarra, string>> = { pregunta: "Una pregunta", grupo: "Un grupo", publico: "Un público" };
const TITULO: Readonly<Record<TipoBarra, string>> = {
  pregunta: "Varias preguntas de la misma escala, una barra por pregunta",
  grupo: "Una o más preguntas divididas por sexo, ciclo, sede u otra variable",
  publico: "Uno o más enunciados, y en cada uno una barra por público",
};

/** Anchos de los cuatro tramos de cada barra: una escala cualquiera, sin datos. */
const TRAMOS = [[6, 8, 12, 10], [4, 11, 11, 10], [9, 9, 10, 8], [5, 7, 13, 11]];
/** Dónde va cada barra y cada enunciado, como en la lámina: el enunciado a la izquierda de las barras que le tocan. */
const BARRAS: Readonly<Record<TipoBarra, readonly number[]>> = { pregunta: [4, 15, 26], grupo: [4, 15, 26], publico: [2, 10, 21, 29] };
const ENUNCIADOS: Readonly<Record<TipoBarra, readonly number[]>> = { pregunta: [], grupo: [18], publico: [9, 28] };

export function MiniaturaTipo({ tipo }: { tipo: TipoBarra }) {
  return (
    <svg className="pulso-mapi-mini" viewBox="0 0 64 36" aria-hidden="true">
      {ENUNCIADOS[tipo].map((centro) => (
        <g key={centro} className="is-titulo">
          <rect x="1" y={centro - 3.5} width="12" height="2.5" rx="1.25" />
          <rect x="1" y={centro + 1} width="9" height="2.5" rx="1.25" />
        </g>
      ))}
      {BARRAS[tipo].map((y, i) => {
        let x = 26;
        return (
          <g key={y}>
            {tipo === "publico"
              ? <circle className={`is-publico-${(i % 2) + 1}`} cx="20" cy={y + 3} r="2.5" />
              : <rect className="is-rotulo" x={tipo === "pregunta" ? 2 : 16} y={y + 1.5} width={tipo === "pregunta" ? [20, 16, 18][i] : 7} height="3" rx="1.5" />}
            {TRAMOS[i].map((w, k) => {
              const rect = <rect key={k} className={`is-t${k + 1}`} x={x} y={y} width={w} height="6" />;
              x += w;
              return rect;
            })}
          </g>
        );
      })}
    </svg>
  );
}

type Props = {
  valor: TipoBarra;
  onCambiar: (t: TipoBarra) => void;
  /** Por qué no se puede elegir una opción; se lee debajo, no solo al pasar el cursor. */
  motivos: Partial<Record<TipoBarra, string>>;
  etiqueta: string;
};

export function SelectorTipoBarra({ valor, onCambiar, motivos, etiqueta }: Props) {
  const tipos: readonly TipoBarra[] = ["pregunta", "grupo", "publico"];
  const bloqueados = tipos.filter((t) => motivos[t] && t !== valor);
  return (
    <div className="pulso-mapi-tipo">
      <span className="pulso-f6-dato-rotulo" aria-hidden="true">Cada barra</span>
      <RadioSegmentado<TipoBarra>
        etiqueta={etiqueta}
        ancho
        className="pulso-mapi-tipos"
        qaGrupo="graficos/mapi-tipo-barra"
        valor={valor}
        onCambiar={onCambiar}
        opciones={tipos.map((t) => ({
          clave: t,
          rotulo: <><MiniaturaTipo tipo={t} /><span>{ROTULO[t]}</span></>,
          titulo: motivos[t] ?? TITULO[t],
          deshabilitada: t !== valor && !!motivos[t],
        }))}
      />
      {bloqueados.map((t) => <p key={t} className="pulso-mapi-motivo">{motivos[t]}</p>)}
    </div>
  );
}
