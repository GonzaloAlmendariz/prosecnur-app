import { ChevronRight } from "../../../../vendor/lucide-react";
import type { GrupoAjustesId } from "./gruposAjustes";
import { useAbrirAjustes } from "./useAjustesDiseno";
import "./ajustes.css";

/**
 * El acceso que queda en una sección cuando su configuración se muda a "Ajustes del diseño" (maqueta
 * aprobada, accesos contextuales): el valor vigente en una línea y "Ajustar ›" como rótulo; la fila entera es el botón que abre la ventana en su
 * grupo (`?panel=ajustes&foco=<grupo>`). Un solo verbo en todas las secciones: "Cambiar" en Manzanas y
 * "Editar" en Población hacían parecer tres acciones distintas lo que es la misma.
 */
export function AccesoAjustes({ grupo, titulo, valor }: { grupo: GrupoAjustesId; titulo: string; valor: string }) {
  const { abrir } = useAbrirAjustes();
  return (
    <button type="button" className="hr-acceso-ajustes" onClick={() => abrir(grupo)} aria-label={`Ajustar ${titulo.toLowerCase()}`}>
      <span className="hr-acceso-ajustes-texto">
        <small>{titulo}</small>
        <b>{valor}</b>
      </span>
      <span className="hr-acceso-ajustes-rotulo" aria-hidden="true">
        Ajustar <ChevronRight size={13} aria-hidden />
      </span>
    </button>
  );
}
