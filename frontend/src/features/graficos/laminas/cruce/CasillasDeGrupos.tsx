// Los grupos de la variable que divide el gráfico, en lista: cada uno con su casilla, sus casos y, bajo 30, la marca de
// pocos casos. Quitar la casilla lo excluye del gráfico. Un grupo excluido ya no llega en las cifras: su lugar y sus
// casos quedan de la última vez que se vio, para que la lista no cambie de orden al marcar.

import { useId, useRef } from "react";
import { AlertTriangle, Check } from "../../../../vendor/lucide-react";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { casosDe } from "../editorGrafico/CeldaDeBarra";
import { conExcluidos, POCOS_CASOS, type Grupo } from "./modeloGrupos";
import "./gruposDelCruce.css";

type Props = {
  grupos: readonly Grupo[];
  /** Rótulos guardados en "Excluir grupos" (un plan antiguo guarda códigos). */
  excluidos: readonly string[];
  /** Sin ella la lista solo informa. */
  onCambiar?: (excluidos: string[]) => void;
};

export function CasillasDeGrupos({ grupos, excluidos, onCambiar }: Props) {
  const id = useId();
  const vistos = useRef<readonly Grupo[]>([]);
  const lista = conExcluidos(grupos, excluidos, vistos.current);
  vistos.current = lista;
  if (!lista.length) return null;
  const incluidos = lista.filter((g) => !g.excluido).length;
  return (
    <div className="pulso-lg" role="group" aria-labelledby={`${id}-titulo`} data-qa="grupos-cruce"
      data-qa-geometry-group="graficos/f6-grupos" data-qa-geometry-contract="intrinsic">
      <p className="pulso-lg-titulo"><span id={`${id}-titulo`}>Grupos</span><span>{`${formatoConteo(incluidos)} de ${formatoConteo(lista.length)}`}</span></p>
      <ul className="pulso-lg-lista">
        {lista.map((g) => {
          const contenido = (
            <>
              <span className="pulso-lg-rotulo">{g.rotulo}</span>
              {g.pocos && <span className="pulso-f6-grupos-pocos" title={`Menos de ${POCOS_CASOS} casos`}><AlertTriangle size={12} aria-hidden="true" />Pocos casos</span>}
              {g.n !== null && <span className="pulso-lb-casos">{casosDe(g.n)}</span>}
            </>
          );
          return (
            <li key={g.rotulo}>
              {onCambiar ? (
                <button type="button" className="pulso-lg-fila" role="checkbox" aria-checked={!g.excluido} disabled={!g.excluido && incluidos < 2}
                  title={!g.excluido && incluidos < 2 ? "El gráfico necesita al menos un grupo" : undefined}
                  onClick={() => onCambiar(g.excluido ? excluidos.filter((e) => e !== g.rotulo && e !== g.clave) : [...excluidos, g.rotulo])}>
                  <span className="pulso-lg-casilla" aria-hidden="true">{!g.excluido && <Check size={12} />}</span>
                  {contenido}
                </button>
              ) : <span className="pulso-lg-fila is-lectura">{contenido}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
