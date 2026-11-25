/**
 * Sección de la página abierta dentro del inspector sin selección: su nombre y su filtro fijo, el mismo que la
 * pestaña Filtros de un bloque muestra en "Esta página" (`filtros/FiltroDeLaPagina`).
 */

import { useTableroStore } from "../../estado/useTableroStore";
import type { Pagina } from "../../modelo/tipos";
import { nombrarPagina } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { FiltroDeLaPagina } from "./filtros/FiltroDeLaPagina";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { FileText } from "../../../../../vendor/lucide-react";

export function InspectorPagina({ pagina }: { pagina: Pagina }) {
  const tablero = useTableroStore((s) => s.documento);
  const n = pagina.bloques.length;
  return (
    <SeccionDelInspector icono={FileText} titulo="Esta página" resumen={`${n} ${n === 1 ? "bloque" : "bloques"}`}>
      <CampoDeTexto rotulo="Nombre" valor={pagina.nombre} alCambiar={(t) => nombrarPagina(pagina.id, t)} />
      {tablero ? (
        <div className="tablero-roles" data-qa-geometry-group="tablero/inspector/pagina/filtro" data-qa-geometry-contract="intrinsic">
          <FiltroDeLaPagina tablero={tablero} pagina={pagina} />
        </div>
      ) : null}
    </SeccionDelInspector>
  );
}
