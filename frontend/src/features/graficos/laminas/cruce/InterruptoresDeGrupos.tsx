// Los grupos de la variable que divide el gráfico, en lista: cada uno con su interruptor, sus casos y, bajo 30, la marca de
// pocos casos. Apagarlo lo excluye del gráfico. Un grupo excluido ya no llega en las cifras: su lugar y sus
// casos quedan de la última vez que se vio, para que la lista no cambie de orden al cambiarlo.

import { useId, useRef } from "react";
import { AlertTriangle } from "../../../../vendor/lucide-react";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { InterruptorDeFila } from "../InterruptorDeFila";
import { casosDe } from "../editorGrafico/CeldaDeBarra";
import { conExcluidos, POCOS_CASOS, type Grupo } from "./modeloGrupos";
import "./gruposDelCruce.css";

type Props = {
  grupos: readonly Grupo[];
  /** Rótulos guardados en "Excluir grupos" (un plan antiguo guarda códigos). */
  excluidos: readonly string[];
  /** Sin ella la lista solo informa. */
  onCambiar?: (excluidos: string[]) => void;
  titulo?: string;
  /** Por qué no se apaga el último. */
  minimo?: string;
};

export function InterruptoresDeGrupos({ grupos, excluidos, onCambiar, titulo = "Grupos", minimo = "El gráfico necesita al menos un grupo" }: Props) {
  const id = useId();
  const vistos = useRef<readonly Grupo[]>([]);
  const lista = conExcluidos(grupos, excluidos, vistos.current);
  vistos.current = lista;
  if (!lista.length) return null;
  const incluidos = lista.filter((g) => !g.excluido).length;
  return (
    <div className="pulso-lg" role="group" aria-labelledby={`${id}-titulo`} data-qa="grupos-cruce"
      data-qa-geometry-group="graficos/f6-grupos" data-qa-geometry-contract="intrinsic">
      <p className="pulso-lg-titulo"><span id={`${id}-titulo`}>{titulo}</span><span>{`${formatoConteo(incluidos)} de ${formatoConteo(lista.length)}`}</span></p>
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
                <button type="button" className="pulso-lg-fila" role="switch" aria-checked={!g.excluido} disabled={!g.excluido && incluidos < 2}
                  title={!g.excluido && incluidos < 2 ? minimo : undefined}
                  onClick={() => onCambiar(g.excluido ? excluidos.filter((e) => e !== g.rotulo && e !== g.clave) : [...excluidos, g.rotulo])}>
                  <InterruptorDeFila />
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
