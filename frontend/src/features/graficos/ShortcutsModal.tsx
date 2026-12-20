import { teclaMod } from "../../lib/teclado";
import { Dialog } from "../../components/Dialog";
import { Keyboard } from "../../vendor/lucide-react";
import { useSeccion } from "../../lib/navegacion/useDireccion";
import "./shortcutsModal.css";
import { resolverPestanaGraficos, type GraficosTabId } from "./pestanaGraficos";

// Modal de referencia rápida de los atajos disponibles en Gráficos. Se abre con `?`. Pequeño y frontal: el analista
// lo consulta y cierra. Monta el Dialog del kit (P1 de la segunda pasada, 2026-11-14): antes era un div con capa 100
// que la barra del informe (capa de toolbar) tapaba, sin animación ni foco de vuelta. Lista los atajos del editor de la pestaña activa (C22): Láminas y Vista general no tienen
// Timeline, Canvas, N, F ni zoom; ésos sólo se anuncian en el Editor anterior.

export type Atajo = { keys: string[]; label: string; group: string };

const AYUDA: Atajo = { keys: ["?"], label: "Abrir esta ayuda (Mayús + /)", group: "Ayuda" };

/** Atajos que anuncia el modal para la pestaña `pestana`; `mod` es "⌘" en Mac y "Ctrl" en el resto. */
export function atajosDePestana(pestana: GraficosTabId, mod: string): Atajo[] {
  const deshacer: Atajo[] = [
    { keys: [mod, "Z"], label: "Deshacer el último cambio", group: "Edición" },
    { keys: [mod, "Shift", "Z"], label: "Rehacer", group: "Edición" },
  ];
  switch (pestana) {
    case "laminas":
      return [
        ...deshacer,
        { keys: [mod, "D"], label: "Duplicar la lámina activa", group: "Edición" },
        { keys: ["Alt", "↑"], label: "Subir la lámina activa", group: "Edición" },
        { keys: ["Alt", "↓"], label: "Bajar la lámina activa", group: "Edición" },
        { keys: ["J"], label: "Lámina siguiente", group: "Navegación" },
        { keys: ["K"], label: "Lámina anterior", group: "Navegación" },
        { keys: ["/"], label: "Buscar una lámina en la Estructura", group: "Navegación" },
        { keys: [mod, "1"], label: "Mostrar u ocultar la Estructura", group: "Paneles" },
        { keys: [mod, "."], label: "Mostrar u ocultar los Ajustes", group: "Paneles" },
        { keys: ["←", "→"], label: "Lámina anterior / siguiente", group: "En el mosaico" },
        { keys: ["↑", "↓"], label: "Capítulo anterior / siguiente", group: "En el mosaico" },
        { keys: ["Inicio", "Fin"], label: "Primera / última lámina", group: "En el mosaico" },
        { keys: ["Enter"], label: "Abrir la lámina en la lista", group: "En el mosaico" },
        { keys: ["Mayús", "flecha"], label: "Extender la selección", group: "En el mosaico" },
        { keys: ["Espacio"], label: "Agregar o quitar de la selección", group: "En el mosaico" },
        { keys: [mod, "A"], label: "Elegir todas", group: "En el mosaico" },
        { keys: ["Esc"], label: "Vaciar la selección", group: "En el mosaico" },
        { keys: ["Alt", "←", "↑"], label: "Mover la selección un lugar antes", group: "En el mosaico" },
        { keys: ["Alt", "→", "↓"], label: "Mover la selección un lugar después", group: "En el mosaico" },
        { keys: ["Supr"], label: "Eliminar la selección (pide confirmar)", group: "En el mosaico" },
        AYUDA,
      ];
    case "informe":
      return [
        ...deshacer,
        { keys: ["←", "→"], label: "Lámina anterior / siguiente", group: "Recorrer las tarjetas" },
        { keys: ["↑", "↓"], label: "Capítulo anterior / siguiente", group: "Recorrer las tarjetas" },
        { keys: ["Inicio", "Fin"], label: "Primera / última lámina", group: "Recorrer las tarjetas" },
        { keys: ["Enter"], label: "Abrir la lámina en Láminas", group: "Recorrer las tarjetas" },
        { keys: ["Mayús", "flecha"], label: "Extender la selección", group: "Selección" },
        { keys: ["Espacio"], label: "Agregar o quitar de la selección", group: "Selección" },
        { keys: [mod, "A"], label: "Elegir todas", group: "Selección" },
        { keys: ["Esc"], label: "Vaciar la selección", group: "Selección" },
        { keys: ["Alt", "←", "↑"], label: "Mover la selección un lugar antes", group: "Ordenar" },
        { keys: ["Alt", "→", "↓"], label: "Mover la selección un lugar después", group: "Ordenar" },
        { keys: [mod, "D"], label: "Duplicar la selección", group: "Ordenar" },
        { keys: ["Supr"], label: "Eliminar la selección (pide confirmar)", group: "Ordenar" },
        AYUDA,
      ];
    case "plantillas":
    case "identidad":
    case "reglas":
    case "word":
      return [...deshacer, AYUDA];
  }
}

export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const mod = teclaMod();
  const pestana = resolverPestanaGraficos(useSeccion("procesamiento").pestana);
  const shortcuts = atajosDePestana(pestana, mod);
  const grupos = Array.from(new Set(shortcuts.map((s) => s.group)));

  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onClose(); }}
      size="md"
      icon={<Keyboard size={18} aria-hidden="true" />}
      title="Atajos de teclado"
      subtitle={pestana === "informe" ? "En el Informe actúan con el foco en una tarjeta." : undefined}
      closeLabel="Cerrar los atajos de teclado"
      footerStatus="Mientras escribes en un campo, los atajos no actúan."
    >
      <div className="pulso-f6-atajos" data-qa-geometry-group="graficos/atajos" data-qa-geometry-contract="intrinsic">
        {grupos.map((group, g) => (
          <section key={group} className="pulso-f6-atajos-grupo" aria-labelledby={`f6-atajos-${g}`} data-qa-geometry-member>
            <h3 className="pulso-f6-atajos-titulo" id={`f6-atajos-${g}`}>{group}</h3>
            <ul className="pulso-f6-atajos-lista">
              {shortcuts.filter((s) => s.group === group).map((s) => (
                <li key={`${s.keys.join("+")}-${s.label}`} className="pulso-f6-atajos-fila">
                  <span>{s.label}</span>
                  <span className="pulso-f6-atajos-teclas">
                    {s.keys.map((k, j) => <kbd key={j} className="pulso-dialog__kbd">{k}</kbd>)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
