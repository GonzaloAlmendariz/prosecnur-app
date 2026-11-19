// El fantasma del arrastre nativo de la Vista general. Sin esto el navegador dibuja una captura translúcida de la
// tarjeta, o, para un capítulo, solo el ícono de 16 px del asa. Aquí el fantasma es la tarjeta o la cabecera del capítulo
// entera: un clon que vive fuera de pantalla lo que dura el `dragstart` y se pasa a `setDragImage`.
//
// El clon NO lleva `data-vg-tarjeta` ni ids: `useFlipTarjetas` consulta las tarjetas por ese atributo y los ids repetidos
// romperían `aria-labelledby`. Se envuelve en un `.pulso-f6-vg` propio (con el mismo `data-tamano`) porque las variables
// y varias reglas de la tarjeta cuelgan de ese ancestro. Se retira en el siguiente cuadro o, si no llegó, en `dragend`.

import "./fantasmaNativo.css";

let vigente: HTMLElement | null = null;

/** Quita el clon que siga en el DOM (siguiente cuadro, `dragend` o un arrastre nuevo). */
export function retirarFantasmaNativo(): void {
  vigente?.remove();
  vigente = null;
}

/** Copia sin identidad: sin `data-vg-tarjeta`, `data-vg-fila`, ids, `draggable` ni orden de foco. */
export function clonSinIdentidad(origen: HTMLElement): HTMLElement {
  const clon = origen.cloneNode(true) as HTMLElement;
  for (const el of [clon, ...clon.querySelectorAll<HTMLElement>("*")]) {
    el.removeAttribute("data-vg-tarjeta");
    el.removeAttribute("data-vg-fila");
    el.removeAttribute("id");
    el.removeAttribute("draggable");
    el.removeAttribute("tabindex");
    el.removeAttribute("aria-labelledby");
    el.removeAttribute("aria-controls");
  }
  return clon;
}

type Arrastre = { dataTransfer: DataTransfer | null; clientX: number; clientY: number };

/** Fija `origen` (la tarjeta o la cabecera del capítulo) como imagen del arrastre. Devuelve el clon, o `null` si el
 *  navegador no admite imagen propia. */
export function fijarFantasmaNativo(e: Arrastre, origen: HTMLElement | null): HTMLElement | null {
  const dt = e.dataTransfer;
  if (!origen || !dt || typeof dt.setDragImage !== "function" || typeof document === "undefined") return null;
  retirarFantasmaNativo();
  const caja = origen.getBoundingClientRect();
  const envoltorio = document.createElement("div");
  envoltorio.className = "pulso-f6-vg pulso-f6-vg-fantasma-nativo";
  envoltorio.setAttribute("aria-hidden", "true");
  const tamano = origen.closest<HTMLElement>(".pulso-f6-vg")?.dataset.tamano;
  if (tamano) envoltorio.dataset.tamano = tamano;
  envoltorio.style.width = `${caja.width}px`;
  envoltorio.appendChild(clonSinIdentidad(origen));
  document.body.appendChild(envoltorio);
  vigente = envoltorio;
  dt.setDragImage(envoltorio, e.clientX - caja.left, e.clientY - caja.top);
  requestAnimationFrame(() => { if (vigente === envoltorio) retirarFantasmaNativo(); });
  return envoltorio;
}
