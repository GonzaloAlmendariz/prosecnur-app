/**
 * Sección de la página abierta dentro del inspector sin selección: su nombre.
 * El filtro fijo de la página llega con la sección Datos (etapa E3), cuando el
 * motor lo aplique.
 */

import type { Pagina } from "../../modelo/tipos";
import { nombrarPagina } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { FileText } from "../../../../../vendor/lucide-react";

export function InspectorPagina({ pagina }: { pagina: Pagina }) {
  const n = pagina.bloques.length;
  return (
    <SeccionDelInspector icono={FileText} titulo="Esta página" resumen={`${n} ${n === 1 ? "bloque" : "bloques"}`}>
      <CampoDeTexto rotulo="Nombre" valor={pagina.nombre} alCambiar={(t) => nombrarPagina(pagina.id, t)} />
    </SeccionDelInspector>
  );
}
