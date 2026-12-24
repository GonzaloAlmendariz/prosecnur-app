// Qué es cada barra del bloque: una pregunta, un grupo o un público. Cada opción lleva una miniatura del gráfico que
// sale, que reemplaza al boceto y a los tres párrafos que antes ocupaban la primera pantalla del editor.

import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import type { TipoBarra } from "./modeloBloques";

const ROTULO: Readonly<Record<TipoBarra, string>> = { pregunta: "Una pregunta", grupo: "Un grupo", publico: "Un público" };
const TITULO: Readonly<Record<TipoBarra, string>> = {
  pregunta: "Varias preguntas de la misma escala, una barra por pregunta",
  grupo: "Una o más preguntas divididas por sexo, ciclo, sede u otra variable",
  publico: "El mismo tema en docentes, estudiantes u otros públicos",
};

/** Anchos de los cuatro tramos de cada barra: una escala cualquiera, sin datos. */
const TRAMOS = [[6, 8, 14, 12], [4, 11, 13, 12], [9, 9, 12, 10]];

export function MiniaturaTipo({ tipo }: { tipo: TipoBarra }) {
  // Con grupos o públicos las barras van debajo del título de su pregunta o de su tema.
  const inicio = tipo === "pregunta" ? 4 : 11;
  const paso = tipo === "pregunta" ? 11 : 9;
  return (
    <svg className="pulso-mapi-mini" viewBox="0 0 64 36" aria-hidden="true">
      {tipo !== "pregunta" && <rect className="is-titulo" x="2" y="3" width="30" height="3" rx="1.5" />}
      {TRAMOS.map((tramos, i) => {
        const y = inicio + i * paso;
        let x = 22;
        return (
          <g key={i}>
            {tipo === "publico"
              ? <circle className={`is-publico-${i + 1}`} cx="14" cy={y + 3} r="3" />
              : <rect className="is-rotulo" x={tipo === "pregunta" ? 2 : 8} y={y + 1.5} width={tipo === "pregunta" ? [16, 13, 15][i] : 9} height="3" rx="1.5" />}
            {tramos.map((w, k) => {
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
