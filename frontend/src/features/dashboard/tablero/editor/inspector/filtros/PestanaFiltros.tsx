/**
 * Pestaña Filtros del inspector de un bloque (auditoría del editor, E13; prototipo aprobado, `lado/05`): lo que
 * filtra este bloque y nada más (decisión I1 del 19-12). Su filtro fijo, si responde a los filtros del lector y si
 * compara con el total. El filtro de la página se decide en el panel de la página y la barra del lector en el del
 * tablero, los dos sin bloque elegido.
 */

import { PulsoSwitch } from "../../../../../../components/PulsoSwitch";
import { BoxSelect } from "../../../../../../vendor/lucide-react";
import { tituloDelBloque } from "../../../bloques/BloqueMarco";
import { useCapasVigentes } from "../../../estado/baseVigente";
import type { Bloque, Pagina, Tablero, VariableDeFuente } from "../../../modelo/tipos";
import { parcharBloque } from "../accionesInspector";
import { SeccionDelInspector } from "../SeccionDelInspector";
import { CasillaDeFiltroFijo } from "./CasillaDeFiltroFijo";
import "./filtros.css";

/** Bloques que dibujan la comparación con el total (marca en las barras, diferencia en la cifra). */
const COMPARABLES = new Set(["barras", "multiple", "ranking", "cifra", "fila_cifras"]);

export type PestanaFiltrosProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
};

function EsteBloque({ bloque, tablero, fuente, pagina }: PestanaFiltrosProps & { pagina: Pagina | null }) {
  const capas = useCapasVigentes(tablero);
  const c = bloque.consulta;
  return (
    <SeccionDelInspector icono={BoxSelect} titulo="Este bloque" detalle={tituloDelBloque(bloque, capas.rotulos)}>
      <div className="tablero-roles" data-qa-geometry-group="tablero/inspector/filtros/bloque" data-qa-geometry-contract="intrinsic">
        <CasillaDeFiltroFijo bloque={bloque} tablero={tablero} fuente={fuente} filtroDePagina={pagina?.filtro ?? null} />
      </div>
      {c ? (
        <PulsoSwitch
          size="sm"
          label="Responde a los filtros del lector"
          description={c.cortes ? undefined : "El bloque muestra siempre el total del estudio."}
          checked={c.cortes}
          onCheckedChange={(on) => parcharBloque(bloque.id, { consulta: { ...c, cortes: on } })}
        />
      ) : null}
      {c && COMPARABLES.has(bloque.tipo) ? (
        <PulsoSwitch
          size="sm"
          label="Comparar con el total"
          description="Con un filtro activo: marca del total del estudio y diferencia."
          checked={c.comparar_total}
          disabled={!c.cortes || Boolean(c.salto)}
          onCheckedChange={(on) => parcharBloque(bloque.id, { consulta: { ...c, comparar_total: on } })}
        />
      ) : null}
    </SeccionDelInspector>
  );
}

export function PestanaFiltros(props: PestanaFiltrosProps) {
  const pagina = props.tablero.paginas.find((p) => p.bloques.some((b) => b.id === props.bloque.id)) ?? null;
  return (
    <div className="tablero-insp-grupo" data-qa-geometry-group="tablero/inspector/filtros" data-qa-geometry-contract="intrinsic">
      <EsteBloque {...props} pagina={pagina} />
    </div>
  );
}
