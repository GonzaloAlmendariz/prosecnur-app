import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useProjectModules } from "../project/ProjectModulesContext";
import { usePanelDireccionable } from "../../lib/navegacion/paneles";
import { PANEL_MODULOS } from "./panelesHome";
import { ModulePickerDialog } from "./ModulePickerDialog";

// Overlay global del selector de módulos.
//
// Vive en el Layout (montado una sola vez, dentro del router y del
// ProjectModulesProvider) y se abre/cierra únicamente vía el query param
// `?agregar=1` — SIN acoplarse a la ruta `/`. Antes vivía embebido en
// HomePage, lo que obligaba a saltar al home para abrirlo y dejaba al usuario
// ahí al cerrar (bug de navegación: agregar un módulo desde dentro de
// `/monitoreo` te sacaba del módulo). Al montarse sobre la ruta actual, abrir
// y cerrar el picker preserva `pathname` y el resto de params.
//
// El overlay es `position:fixed; inset:0; z-index:1000`, así que cubre el
// módulo detrás sin CSS adicional.
//
// Como panel direccionable es `?panel=modulos` (quinto nivel de la gramática).
// `?agregar=1` sigue funcionando como alias de lectura.
/** Tope de la salida si animationend no llega: la animación dura 200 ms (home-movimiento.css). */
export const SALIDA_PICKER_RESPALDO_MS = 320;

function movimientoReducido(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ModulePickerHost() {
  const { addedSlugs, addModule } = useProjectModules();
  const panel = usePanelDireccionable(PANEL_MODULOS);
  const { abierto: open, cerrar: close } = panel;

  const picker = useMemo(
    () => ({
      isAdded: (slug: string) => addedSlugs.includes(slug),
      onAdd: addModule,
    }),
    [addedSlugs, addModule],
  );

  // Salida animada: al cerrarse sigue montado con data-state="closed" hasta animationend; el respaldo por
  // tiempo evita un velo colgado si esa animación no corre. Con movimiento reducido se cierra de inmediato.
  const [saliendo, setSaliendo] = useState(false);
  const [abiertoAntes, setAbiertoAntes] = useState(open);
  if (open !== abiertoAntes) {
    setAbiertoAntes(open);
    setSaliendo(!open && !movimientoReducido());
  }
  useEffect(() => {
    if (!saliendo) return;
    const id = window.setTimeout(() => setSaliendo(false), SALIDA_PICKER_RESPALDO_MS);
    return () => window.clearTimeout(id);
  }, [saliendo]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open && !saliendo) return null;
  return createPortal(
    <div {...panel.props}>
      <ModulePickerDialog
        picker={picker}
        abierto={open}
        onClose={close}
        onSalida={() => setSaliendo(false)}
      />
    </div>,
    document.body,
  );
}
