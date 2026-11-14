// Los archivos de Codificación que se entregan aparte de la base codificada
// (ADR 0142 y 0144; plan 5.3: "Matriz de codificación" se genera en Aplicar como
// archivo de salida): la matriz para el cliente, el registro de qué código
// recibió cada respuesta y el respaldo de la codificación.
//
// Van en un menú de la cabecera de Aplicar (segunda pasada, H24): al pie de la
// lista quedaban detrás de todas las preguntas. Al pedir uno, el menú se cierra y
// la espera y el archivo quedan en el contenedor del kit, anclado bajo el botón
// (ADR 0133, forma anclada, como "Exportar" de Material de campo): una generación
// a la vez y el disparador solo se deshabilita mientras dura.

import { useState, type KeyboardEvent } from "react";

import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { ChevronDown, Download, FileJson, FileSpreadsheet } from "../../../vendor/lucide-react";
import { useEntregasMatrices } from "../entregas/useEntregasMatrices";

export const TITULO_DE_ARCHIVOS = "Archivos para entregar";

/** Flechas arriba y abajo recorren el menú, como "Más acciones" de Reglas. */
function navegar(e: KeyboardEvent<HTMLDivElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'));
  if (!items.length) return;
  const actual = items.indexOf(document.activeElement as HTMLButtonElement);
  const siguiente = e.key === "ArrowDown" ? (actual + 1) % items.length : (actual - 1 + items.length) % items.length;
  e.preventDefault();
  items[siguiente]?.focus();
}

export function MenuDeArchivos({ base }: { base: string | null }) {
  const entregas = useEntregasMatrices();
  const [cierres, setCierres] = useState(0);
  const pedir = (accion: () => Promise<unknown>) => () => {
    setCierres((n) => n + 1);
    void accion();
  };
  return (
    <span className="pulso-aplicar-archivos" data-testid="codificacion-aplicar-archivos-menu">
      <Popover
        side="bottom"
        align="end"
        maxWidth={340}
        ariaLabel={TITULO_DE_ARCHIVOS}
        cerrarAlCambiar={cierres}
        className="pulso-aplicar-archivos-popover"
        trigger={(
          <PulsoButton variant="secondary" size="sm" disabled={entregas.enCurso} aria-label={TITULO_DE_ARCHIVOS} title={TITULO_DE_ARCHIVOS}>
            <Download size={14} aria-hidden="true" /> Archivos <ChevronDown size={14} aria-hidden="true" />
          </PulsoButton>
        )}
      >
        <div className="pulso-aplicar-archivos-cab">
          <span className="pulso-aplicar-archivos-titulo">{TITULO_DE_ARCHIVOS}</span>
          <span className="pulso-aplicar-archivos-nota">Con todas las preguntas codificadas de esta base</span>
        </div>
        <div className="pulso-aplicar-archivos-menu" role="menu" aria-label={TITULO_DE_ARCHIVOS} onKeyDown={navegar}>
          <button type="button" role="menuitem" disabled={!base} onClick={pedir(() => entregas.matriz("client", [], base ?? ""))}>
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>Matriz de codificación</span>
            <small>Excel</small>
          </button>
          <button type="button" role="menuitem" disabled={!base} onClick={pedir(() => entregas.matriz("internal", [], base ?? ""))}>
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>Registro de codificación</span>
            <small>Excel</small>
          </button>
          <button type="button" role="menuitem" onClick={pedir(() => entregas.respaldo())}>
            <FileJson size={15} aria-hidden="true" />
            <span>Respaldo</span>
            <small>JSON</small>
          </button>
        </div>
      </Popover>
      <ContenedorEntregable estado={entregas.estado} forma="anclada" onCerrar={entregas.cerrar} />
    </span>
  );
}

