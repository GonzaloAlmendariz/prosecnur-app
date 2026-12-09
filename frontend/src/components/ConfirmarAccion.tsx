/**
 * Confirmación de una acción que borra, vacía o reemplaza algo (B13 de la
 * auditoría estética 2026-12-09): una sola forma para toda la app. Es el
 * `Dialog` del kit en tamaño `sm`: título con la acción, una frase con lo que se
 * pierde y, en el pie, volver atrás a la izquierda y la acción a la derecha, en
 * rojo relleno si destruye datos. Nació en Carga (`ConfirmarAccion`, que
 * ahora la envuelve) con el modelo de "Descartar los cambios de la regla" de
 * Validación.
 *
 * Se usa controlada (`<ConfirmarAccion confirmacion={...} onResponder={...} />`)
 * o, desde una función `async` fuera de React, con `pedirConfirmacion`, que
 * devuelve una promesa con la respuesta. El anfitrión se monta una sola vez, la primera vez que se pide, y
 * el foco vuelve al botón que abrió el diálogo al cerrarlo (el `Dialog`
 * recuerda lo enfocado al abrir).
 */
import type { ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { create } from "zustand";

import { Dialog, moduloDeDialogo, type DialogTono } from "./Dialog";
import type { ProsecnurModuleMeta } from "../lib/modules";
import { PulsoButton } from "./PulsoButton";
import { AlertTriangle, RotateCcw, Trash2 } from "../vendor/lucide-react";
import "./kit-confirmar.css";

export type IconoDeConfirmacion = "quitar" | "reemplazar" | "descartar";

export type ConfirmacionDeAccion = {
  /** La acción, en sustantivo o infinitivo: "Quitar el formulario". */
  titulo: string;
  /** Lo que se pierde o cambia al confirmar. */
  causa: string;
  /** Rótulo del botón que ejecuta la acción. */
  accion: string;
  /** Rótulo del botón que vuelve atrás. Por defecto "Cancelar". */
  volver?: string;
  /** `peligro` (por defecto) pinta la acción en rojo; `modulo`, en el acento del módulo. */
  tono?: Extract<DialogTono, "peligro" | "aviso" | "modulo">;
  icono?: IconoDeConfirmacion;
  /** Clase extra en la raíz del diálogo, para que un módulo lo encuentre en sus pruebas. */
  className?: string;
};

const ICONOS: Record<IconoDeConfirmacion, ReactNode> = {
  quitar: <Trash2 size={16} aria-hidden="true" />,
  reemplazar: <AlertTriangle size={16} aria-hidden="true" />,
  descartar: <RotateCcw size={16} aria-hidden="true" />,
};

/** El diálogo, controlado. `pedirConfirmacion` lo usa por dentro; también sirve montado a mano. */
export function ConfirmarAccion({
  confirmacion,
  onResponder,
  modulo,
}: {
  /** `null` = cerrado. */
  confirmacion: ConfirmacionDeAccion | null;
  onResponder: (confirmada: boolean) => void;
  /** Módulo cuyo acento lleva el diálogo; si se omite, se resuelve desde la ruta. */
  modulo?: ProsecnurModuleMeta | null;
}) {
  const tono = confirmacion?.tono ?? "peligro";
  const destruye = tono !== "modulo";
  return (
    <Dialog
      open={confirmacion !== null}
      onOpenChange={(abierta) => {
        if (!abierta) onResponder(false);
      }}
      size="sm"
      tono={tono}
      module={modulo}
      icon={confirmacion?.icono ? ICONOS[confirmacion.icono] : undefined}
      title={confirmacion?.titulo ?? ""}
      closeLabel="Cerrar la confirmación"
      className={["pulso-confirmar", confirmacion?.className].filter(Boolean).join(" ")}
      footer={confirmacion ? (
        <>
          <PulsoButton variant="secondary" onClick={() => onResponder(false)}>
            {confirmacion.volver ?? "Cancelar"}
          </PulsoButton>
          <PulsoButton
            variant={destruye ? "danger" : "primary"}
            {...(destruye ? { confirm: true } : {})}
            onClick={() => onResponder(true)}
          >
            {confirmacion.accion}
          </PulsoButton>
        </>
      ) : undefined}
    >
      {confirmacion ? <p className="pulso-confirmar-causa">{confirmacion.causa}</p> : null}
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Pedido imperativo
// ---------------------------------------------------------------------------

type Pendiente = {
  confirmacion: ConfirmacionDeAccion;
  modulo: ProsecnurModuleMeta | null;
  resolver: (confirmada: boolean) => void;
};

const useConfirmacionDeAccion = create<{ pendiente: Pendiente | null }>(() => ({ pendiente: null }));

function responder(confirmada: boolean) {
  const { pendiente } = useConfirmacionDeAccion.getState();
  if (!pendiente) return;
  useConfirmacionDeAccion.setState({ pendiente: null });
  pendiente.resolver(confirmada);
}

/** El diálogo conectado al pedido en curso. */
function AnfitrionDeConfirmacion() {
  const pendiente = useConfirmacionDeAccion((s) => s.pendiente);
  return (
    <ConfirmarAccion
      confirmacion={pendiente?.confirmacion ?? null}
      modulo={pendiente?.modulo ?? null}
      onResponder={responder}
    />
  );
}

let anfitrion: Root | null = null;

/**
 * Monta el anfitrión la primera vez. Su raíz vive en un nodo fuera del
 * documento: cerrado no deja nada en la página, y abierto el `Dialog` sale por
 * su portal a `document.body` como cualquier otro diálogo del kit.
 */
function asegurarAnfitrion() {
  if (anfitrion) return;
  anfitrion = createRoot(document.createElement("div"));
  anfitrion.render(<AnfitrionDeConfirmacion />);
}

/**
 * Abre la confirmación y espera la respuesta: `true` si se eligió la acción,
 * `false` si se volvió atrás, se cerró con Escape, con la X o con clic fuera.
 * Un pedido nuevo con otro abierto da por cancelado el anterior.
 */
export function pedirConfirmacion(confirmacion: ConfirmacionDeAccion): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(false);
  responder(false);
  asegurarAnfitrion();
  // El anfitrión vive fuera del router de la app: el acento del módulo se resuelve aquí, desde la ruta.
  const modulo = moduloDeDialogo(window.location.pathname);
  return new Promise<boolean>((resolver) => {
    useConfirmacionDeAccion.setState({ pendiente: { confirmacion, modulo, resolver } });
  });
}
