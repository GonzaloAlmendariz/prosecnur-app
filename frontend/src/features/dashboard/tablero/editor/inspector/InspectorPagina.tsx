/**
 * Sección de la página abierta dentro del inspector sin selección: su nombre, su filtro fijo
 * (`filtros/FiltroDeLaPagina`) y la relación entre sus bloques (`RelacionEntreBloques`). Lo que cambia varios
 * bloques de la página se decide aquí y no en el panel de un bloque (decisión I1 del 19-12).
 */

import { useTableroStore } from "../../estado/useTableroStore";
import type { Pagina, VariableDeFuente } from "../../modelo/tipos";
import { nombrarPagina } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { FiltroDeLaPagina } from "./filtros/FiltroDeLaPagina";
import { RelacionEntreBloques } from "./RelacionEntreBloques";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { FileText } from "../../../../../vendor/lucide-react";

export function InspectorPagina({ pagina, fuente }: { pagina: Pagina; fuente: ReadonlyMap<string, VariableDeFuente> }) {
  const tablero = useTableroStore((s) => s.documento);
  const n = pagina.bloques.length;
  return (
    <>
    <SeccionDelInspector icono={FileText} titulo="Esta página" resumen={`${n} ${n === 1 ? "bloque" : "bloques"}`}>
      <CampoDeTexto rotulo="Nombre" valor={pagina.nombre} alCambiar={(t) => nombrarPagina(pagina.id, t)} />
      {tablero ? (
        <div className="tablero-roles" data-qa-geometry-group="tablero/inspector/pagina/filtro" data-qa-geometry-contract="intrinsic">
          <FiltroDeLaPagina tablero={tablero} pagina={pagina} />
        </div>
      ) : null}
    </SeccionDelInspector>
    {tablero ? <RelacionEntreBloques tablero={tablero} pagina={pagina} fuente={fuente} /> : null}
    </>
  );
}
