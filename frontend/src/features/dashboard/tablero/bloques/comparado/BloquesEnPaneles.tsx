/**
 * Un cruce o un mapa de calor comparado otra vez, en paneles (tanda 6 del diseño de comparar gráficos, matriz 2.3,
 * filas "cruce" y "mapa_calor"; decisión 3 del dueño): el mismo gráfico, partido por su propia pregunta, repetido una
 * vez por grupo de la pregunta de comparar, con el Total primero. Cada panel es el bloque de siempre (`Cruce.tsx`,
 * `MapaCalor.tsx`) con las cifras de su grupo, pedidas grupo por grupo (consulta F).
 *
 * Misma escala en todos: las barras del cruce van de 0 a 100 % y el color del mapa de calor sigue la escala del
 * indicador, no la mayor de cada panel. La leyenda y los rótulos quedan solo en el primero (`paneles.css`).
 *
 * Lo que no se afirma (sección 6): la interacción entre las dos preguntas. No calcula ninguna cifra.
 */

import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos } from "../../modelo/formato";
import { BloqueMarco } from "../BloqueMarco";
import { componenteDe } from "../registro";
import { datosDePartes, rotuloDelTotal, type ListoPorPartes } from "./formaPorPartes";
import { PanelesPorGrupo, type PanelDeGrupo } from "./PanelesPorGrupo";
import { NotasDelComparado } from "./piezas";

export type BloquesEnPanelesProps = BloqueProps & { listo: ListoPorPartes; ancho: number };

export function BloquesEnPaneles({ bloque, contexto, resaltado, alResaltar, listo, ancho }: BloquesEnPanelesProps) {
  const Componente = componenteDe(bloque.tipo);
  const datos = datosDePartes(listo);
  const total = listo.total;
  const paneles: PanelDeGrupo[] = [
    ...(total
      ? [{ clave: "total", nombre: rotuloDelTotal(total), base: total.base, chica: false, total: true, contenido: <Componente bloque={bloque} carga={{ estado: "listo", resultado: total }} contexto={contexto} resaltado={null} /> }]
      : []),
    ...listo.grupos.map((g) => ({
      clave: g.codigo,
      nombre: g.etiqueta,
      base: g.base,
      chica: g.chica,
      contenido: <Componente bloque={bloque} carga={{ estado: "listo", resultado: g.r }} contexto={contexto} resaltado={resaltado} alResaltar={alResaltar} />,
    })),
  ];
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={total?.avisos}>
      <div className="tb-paneles-marco" data-forma-paneles={bloque.tipo}>
        <PanelesPorGrupo paneles={paneles} ancho={ancho} className="is-de-bloques" />
        <NotasDelComparado datos={datos} contexto={contexto} trama={false} />
      </div>
    </BloqueMarco>
  );
}
