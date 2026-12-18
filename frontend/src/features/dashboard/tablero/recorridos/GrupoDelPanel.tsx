/**
 * Grupo plegable del panel de la escena (o del formato del recorrido): la misma sección que el inspector de Diseño (`SeccionDelInspector`, con
 * su hoja `inspector.css`), con el ícono, el título, el resumen a la vista cuando está cerrado y la flecha que
 * gira. Lo abierto vive en el store de Recorridos: al pasar a otra escena los grupos siguen como se dejaron
 * (prototipo, `armar.js`, `abiertos`). Cerrado no dibuja su contenido.
 */

import { useId, type ReactNode } from "react";

import { ChevronRight, type LucideIcon } from "../../../../vendor/lucide-react";
import { useRecorridosStore, type GrupoPlegable as Grupo } from "../estado/useRecorridosStore";
import "../editor/inspector/inspector.css";

export type GrupoDelPanelProps = {
  grupo: Grupo;
  titulo: string;
  icono: LucideIcon;
  resumen?: ReactNode;
  children: ReactNode;
};

export function GrupoDelPanel({ grupo, titulo, icono: Icono, resumen, children }: GrupoDelPanelProps) {
  const abierto = useRecorridosStore((s) => s.gruposAbiertos[grupo]);
  const id = useId();
  return (
    <section className={`tablero-insp-sec tablero-arm-grupo${abierto ? " is-abierta" : ""}`} data-grupo={grupo}>
      <button type="button" className="tablero-insp-sec-cab" aria-expanded={abierto} aria-controls={id} onClick={() => useRecorridosStore.getState().alternarGrupo(grupo)}>
        <Icono className="tablero-insp-sec-icono" size={15} strokeWidth={1.75} aria-hidden="true" />
        <span className="tablero-insp-sec-tit">{titulo}</span>
        {resumen && !abierto ? <span className="tablero-insp-sec-res">{resumen}</span> : null}
        <ChevronRight className="tablero-insp-sec-flecha" size={14} aria-hidden="true" />
      </button>
      <div className="tablero-insp-sec-cuerpo" id={id} hidden={!abierto} data-qa-geometry-group={`tablero/armado/${grupo}`} data-qa-geometry-contract="intrinsic">
        {abierto ? children : null}
      </div>
    </section>
  );
}
