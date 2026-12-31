// Grupo "Indicadores" del selector de pregunta de una lámina (F3.2 de la reforma de indicadores, ADR 0153 §5). Va
// encima de las preguntas de la base y emite "ind:<id>": la lámina cita el indicador, no su columna, y su cifra la
// calcula el motor con la misma función que la ficha.

import { paraBuscar } from "../../lib/busqueda";
import { Check } from "../../vendor/lucide-react";
import type { TipoIndicador } from "../../api/indicadores";
import { NOMBRE_DE_TIPO } from "../analitica/indicadores/modeloDeIndicadores";
import type { EstadoIndicadores, IndicadorDeLamina } from "./useIndicadoresDeBase";
import "./grupoIndicadores.css";


type Props = {
  estado: EstadoIndicadores;
  /** Texto del buscador, ya en minúsculas. */
  consulta: string;
  /** Id del indicador elegido, si la ranura cita uno. */
  elegido: string | null;
  /** Tipos que esta ranura no puede dibujar (una cifra única no admite una clasificación). */
  excluirTipos?: readonly TipoIndicador[];
  onElegir: (indicador: IndicadorDeLamina) => void;
};

export function GrupoIndicadores({ estado, consulta, elegido, excluirTipos = [], onElegir }: Props) {
  if (estado.fase === "inactivo") return null;
  if (estado.fase === "cargando") {
    return <div className="pulso-gv2-indicadores-grupo" role="status"><GrupoTitulo n={null} /><p className="pulso-gv2-variable-empty">Leyendo los indicadores de la base</p></div>;
  }
  if (estado.fase === "error") {
    return <div className="pulso-gv2-indicadores-grupo" role="alert"><GrupoTitulo n={null} /><p className="pulso-gv2-variable-empty">No se pudieron leer los indicadores: {estado.mensaje}</p></div>;
  }
  const admitidos = estado.indicadores.filter((i) => !excluirTipos.includes(i.tipo));
  if (!admitidos.length) return null;
  const visibles = consulta
    ? admitidos.filter((i) => paraBuscar(i.nombre).includes(consulta))
    : admitidos;
  if (!visibles.length) return null;
  return (
    <div className="pulso-gv2-indicadores-grupo" role="group" aria-label="Indicadores">
      <GrupoTitulo n={visibles.length} />
      {visibles.map((i) => {
        const activo = i.id === elegido;
        return (
          <button key={i.id} type="button" role="option" aria-selected={activo}
            className={`pulso-gv2-variable-option ${activo ? "is-selected" : ""}`} onClick={() => onElegir(i)} title={i.nombre}>
            <span className="pulso-gv2-variable-option-check">{activo && <Check size={13} />}</span>
            <span className="pulso-gv2-variable-option-main">
              <span className="pulso-gv2-variable-option-title">
                <strong>{i.nombre}</strong>
              </span>
              <span className="pulso-gv2-variable-option-meta">
                <em>Indicador</em>
                <em>{NOMBRE_DE_TIPO[i.tipo] ?? i.tipo}</em>
                {i.unidad && <em>{i.unidad}</em>}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function GrupoTitulo({ n }: { n: number | null }) {
  return (
    <div className="pulso-gv2-indicadores-titulo">
      <span>Indicadores</span>
      {n !== null && <b>{n}</b>}
    </div>
  );
}
