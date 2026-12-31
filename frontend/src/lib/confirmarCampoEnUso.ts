// Varios campos llevan su texto al estudio al salir de ellos (`onBlur`). Guardar con el teclado no sale del campo: el
// archivo quedaba sin lo último escrito y la app decía "guardado". Antes de guardar o de cerrar se confirma el campo
// en uso, y el cursor vuelve a donde estaba.

type Seleccion = { inicio: number | null; fin: number | null };

function esCampo(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement | HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) return !["button", "submit", "reset", "checkbox", "radio", "file"].includes(el.type);
  return el.isContentEditable;
}

function leerSeleccion(el: HTMLElement): Seleccion | Range | null {
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    // Los campos numéricos y de fecha no exponen la selección.
    try {
      return { inicio: el.selectionStart, fin: el.selectionEnd };
    } catch {
      return null;
    }
  }
  const seleccion = window.getSelection?.();
  return seleccion && seleccion.rangeCount > 0 ? seleccion.getRangeAt(0).cloneRange() : null;
}

function reponerSeleccion(el: HTMLElement, guardada: Seleccion | Range | null) {
  if (!guardada) return;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const { inicio, fin } = guardada as Seleccion;
    if (inicio === null) return;
    try {
      el.setSelectionRange(inicio, fin);
    } catch {
      // Un campo que cambió de tipo ya no admite selección: basta con el foco.
    }
    return;
  }
  const seleccion = window.getSelection?.();
  if (!seleccion || !(guardada instanceof Range) || !el.contains(guardada.startContainer)) return;
  seleccion.removeAllRanges();
  seleccion.addRange(guardada);
}

/** Deja que React aplique lo que el `onBlur` cambió, y que sus efectos agenden el envío. */
const siguienteTurno = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

/**
 * Confirma el campo que se está escribiendo y le devuelve el foco. Si al confirmarse el campo desaparece (un título
 * que se edita en su sitio), no hay dónde volver.
 */
export async function confirmarCampoEnUso(doc: Document = document): Promise<void> {
  const campo = doc.activeElement;
  if (!esCampo(campo)) return;
  const seleccion = leerSeleccion(campo);
  campo.blur();
  await siguienteTurno();
  await siguienteTurno();
  const enUso = doc.activeElement;
  if (campo.isConnected && (enUso === null || enUso === doc.body)) {
    campo.focus({ preventScroll: true });
    reponerSeleccion(campo, seleccion);
  }
}
