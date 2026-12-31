/**
 * Conducta común de los campos `type="number"` de la app.
 *
 * - La rueda del ratón desplaza la página: sobre un campo con el foco, el navegador cambiaba el número.
 * - En los campos con decimales la coma se escribe como punto. Chromium toma el separador del idioma del sistema y en
 *   español de Perú descarta la coma: "7,5" quedaba en 75.
 *
 * Los campos de enteros conservan la conducta del navegador: ahí una coma solo puede separar miles.
 */
function campoNumerico(nodo: EventTarget | null): HTMLInputElement | null {
  return nodo instanceof HTMLInputElement && nodo.type === "number" ? nodo : null;
}

export function admiteDecimales(campo: HTMLInputElement): boolean {
  const paso = campo.getAttribute("step");
  if (campo.inputMode === "decimal" || paso === "any") return true;
  return paso !== null && Number.isFinite(Number(paso)) && !Number.isInteger(Number(paso));
}

/** Texto con punto decimal, o `null` si se deja como está. Tres cifras tras la coma son miles, salvo que empiece en 0. */
export function conPuntoDecimal(texto: string): string | null {
  if (texto === ",") return ".";
  const partes = /^\s*([+-]?\d*),(\d+)\s*$/.exec(texto);
  if (!partes) return null;
  const [, entero, decimales] = partes;
  if (decimales.length === 3 && !/^[+-]?0?$/.test(entero)) return null;
  return `${entero}.${decimales}`;
}

function alGirar(evento: WheelEvent) {
  const campo = campoNumerico(evento.target);
  // Sin foco el navegador no toca el número y la página se desplaza sola.
  if (campo && campo.ownerDocument.activeElement === campo) campo.blur();
}

function alEscribir(evento: InputEvent) {
  const campo = campoNumerico(evento.target);
  const texto = evento.data ?? evento.dataTransfer?.getData("text/plain") ?? "";
  if (!campo || !admiteDecimales(campo) || !texto.includes(",")) return;
  // Con la coma como separador del sistema el navegador ya la entiende.
  if ((1.5).toLocaleString(navigator.language).includes(",")) return;
  const corregido = conPuntoDecimal(texto);
  if (corregido === null) return;
  evento.preventDefault();
  campo.ownerDocument.execCommand("insertText", false, corregido);
}

export function instalarCamposNumericos(doc: Document = document): () => void {
  doc.addEventListener("wheel", alGirar, { capture: true, passive: true });
  doc.addEventListener("beforeinput", alEscribir, true);
  return () => {
    doc.removeEventListener("wheel", alGirar, true);
    doc.removeEventListener("beforeinput", alEscribir, true);
  };
}
