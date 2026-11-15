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

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { Popover } from "../../../components/Popover";
import { PulsoButton } from "../../../components/PulsoButton";
import { ChevronDown, Download, FileJson, FileSpreadsheet } from "../../../vendor/lucide-react";
import { useEntregasMatrices } from "../entregas/useEntregasMatrices";
import { movimientoDelMenu } from "./tecladoDelMenu";

export const TITULO_DE_ARCHIVOS = "Archivos para entregar";

const ITEM_HABILITADO = '[role="menuitem"]:not(:disabled)';

/**
 * La lista del menú. Se monta al abrir el Popover y en ese momento lleva el
 * foco al primer ítem (QA 5, H2): con el foco en el disparador, las flechas no
 * entraban y Tab saltaba fuera del menú.
 */
function ListaDelMenu({ onCerrar, children }: { onCerrar: () => void; children: ReactNode }) {
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    lista.current?.querySelector<HTMLButtonElement>(ITEM_HABILITADO)?.focus({ preventScroll: true });
  }, []);
  const navegar = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(ITEM_HABILITADO));
    const movimiento = movimientoDelMenu(e.key, items.indexOf(document.activeElement as HTMLButtonElement), items.length);
    if (movimiento.tipo === "nada") return;
    if (movimiento.tipo === "cerrar") {
      // Esc lo cierra el Popover; Tab no debe sacar el foco a lo que sigue al portal.
      if (e.key === "Tab") e.preventDefault();
      onCerrar();
      return;
    }
    e.preventDefault();
    items[movimiento.indice]?.focus();
  };
  return (
    <div ref={lista} className="pulso-aplicar-archivos-menu" role="menu" aria-label={TITULO_DE_ARCHIVOS} onKeyDown={navegar}>
      {children}
    </div>
  );
}

export function MenuDeArchivos({ base }: { base: string | null }) {
  const entregas = useEntregasMatrices();
  const [cierres, setCierres] = useState(0);
  const contenedor = useRef<HTMLSpanElement>(null);
  // El foco vuelve al disparador al cerrar con teclado o al elegir: el ítem se
  // desmonta con el panel y el foco caía a body.
  const volverAlDisparador = () => contenedor.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  const cerrar = () => {
    setCierres((n) => n + 1);
    volverAlDisparador();
  };
  const pedir = (accion: () => Promise<unknown>) => () => {
    cerrar();
    void accion();
  };
  return (
    <span ref={contenedor} className="pulso-aplicar-archivos" data-testid="codificacion-aplicar-archivos-menu">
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
        <ListaDelMenu onCerrar={cerrar}>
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
        </ListaDelMenu>
      </Popover>
      <ContenedorEntregable estado={entregas.estado} forma="anclada" onCerrar={entregas.cerrar} />
    </span>
  );
}

