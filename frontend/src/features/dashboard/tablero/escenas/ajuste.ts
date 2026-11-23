/**
 * Cada bloque de una escena crece hasta llenar su lugar y queda centrado (prototipo aprobado, `escenario.js`,
 * `ajustar`): se prueba su escala desde la mayor de su lugar hacia la menor legible en sala y se queda con la
 * primera con la que el bloque entra entero en su caja. Si ni con la menor entra, el bloque toma la caja entera y
 * deja fuera las filas que no caben, enteras, diciendo cuántas ("y 4 más"); lo que no es una fila se desvanece al
 * pie. La letra nunca baja de la menor legible y nunca se corta una fila a la mitad.
 *
 * Mide en el escenario quieto (con las animaciones en curso canceladas por quien lo llama), por proporciones entre
 * cajas dentro del mismo marco escalado: la escala del marco no cuenta.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

/** Filas de un bloque que la escena puede dejar fuera, enteras. */
const FILAS =
  ".tb-barras > .tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li, .tb-dona-ley > li:not(.tb-dona-otras), .tb-radar-valores > li, .tb-mapa-numeros > li, .tb-tabla tbody > tr, .tb-calor > .tb-calor-fila";
/** Cajas que recortan sus propias filas dentro del cuerpo. */
const CAJAS_DE_FILAS = ".tb-dona-ley, .tb-radar-valores, .tb-mapa-numeros, .tb-tabla-marco";
/** Alto que se reserva al pie del cuerpo para decir cuántas filas quedaron fuera. */
const RESERVA_DE_LA_NOTA = 22;
const PASO = 0.05;
/**
 * Ancho de cuerpo, en píxeles del bloque, desde el que un bloque se dibuja en su forma ancha (las barras con rótulo,
 * pista y cifra en una fila; la dona con la leyenda al lado): los bloques pasan a su forma angosta por debajo de
 * 340 a 420 px (`bloques.css`); se deja margen para el relleno del cuerpo. La escala mayor se acota para no caer en la forma angosta si la caja lo permite.
 */
const ANCHO_DE_LA_FORMA_ANCHA = 440;
/** Tipos que tienen forma angosta de filas (rótulo arriba, pista abajo): los demás crecen sin ese tope. */
const CON_FORMA_ANGOSTA = new Set(["barras", "ranking", "multiple", "escala", "cruce", "comparar_bases", "dona"]);

/** Fondo de una fila en pantalla. Una fila de rejilla (`display: contents`, el mapa de calor) no tiene caja: la de sus celdas. */
export function fondoDeFila(f: HTMLElement): number {
  const r = f.getBoundingClientRect();
  if (r.height > 0.5 || !f.children.length) return r.bottom;
  return Math.max(...[...f.children].map((c) => c.getBoundingClientRect().bottom));
}

/**
 * Deja fuera las filas que no caben enteras (`data-fuera`) y dice cuántas (`data-quedan`); lo que no es una fila y
 * no cabe se desvanece (`data-recorta`). Si todo cabe no deja marca.
 */
export function dejarFueraLoQueNoCabe(cuerpo: HTMLElement): void {
  cuerpo.removeAttribute("data-quedan");
  cuerpo.removeAttribute("data-recorta");
  const filas = [...cuerpo.querySelectorAll<HTMLElement>(FILAS)];
  for (const f of filas) f.removeAttribute("data-fuera");
  const cajas = [...cuerpo.querySelectorAll<HTMLElement>(CAJAS_DE_FILAS)];
  if (cuerpo.scrollHeight <= cuerpo.clientHeight + 2 && !cajas.some((c) => c.scrollHeight > c.clientHeight + 2)) return;
  const fondo = cuerpo.getBoundingClientRect().bottom - RESERVA_DE_LA_NOTA * (cuerpo.getBoundingClientRect().height / (cuerpo.offsetHeight || 1) || 1);
  let fuera = 0;
  for (const f of filas) {
    const caja = f.closest<HTMLElement>(CAJAS_DE_FILAS);
    const limite = caja ? Math.min(caja.getBoundingClientRect().bottom, fondo) : fondo;
    if (fondoDeFila(f) > limite + 1) {
      f.dataset.fuera = "si";
      fuera += 1;
    }
  }
  if (fuera) cuerpo.dataset.quedan = String(fuera);
  else if (cuerpo.scrollHeight > cuerpo.clientHeight + 2) cuerpo.dataset.recorta = "si";
}

/** ¿El bloque entra entero en su lugar con la escala puesta? */
function entra(lugar: HTMLElement, articulo: HTMLElement, cuerpo: HTMLElement | null): boolean {
  const rl = lugar.getBoundingClientRect();
  const ra = articulo.getBoundingClientRect();
  if (ra.height > rl.height + 1 || ra.width > rl.width + 1) return false;
  if (articulo.scrollWidth > articulo.clientWidth + 2) return false;
  if (cuerpo && (cuerpo.scrollHeight > cuerpo.clientHeight + 2 || cuerpo.scrollWidth > cuerpo.clientWidth + 2)) return false;
  return [...articulo.querySelectorAll<HTMLElement>(CAJAS_DE_FILAS)].every((c) => c.scrollHeight <= c.clientHeight + 2);
}

/** Ajusta un bloque de la escena a su lugar. Devuelve la escala elegida y si tuvo que dejar filas fuera. */
export function ajustarBloque(slot: HTMLElement): { zoom: number; lleno: boolean } | null {
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
  if (!lugar || !articulo) return null;
  const cuerpo = articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  const minimo = Number(slot.dataset.zoomMin) || 1;
  // El ancho del lugar sin escala (el del `.tb-lam-bloque` lleva la suya): el de la caja del bloque en la escena.
  const conForma = CON_FORMA_ANGOSTA.has(lugar.dataset.tipo ?? "");
  const porAncho = conForma && slot.clientWidth > 0 ? Math.floor((slot.clientWidth / ANCHO_DE_LA_FORMA_ANCHA) * 100) / 100 : Infinity;
  const max = Math.max(minimo, Math.min(Number(slot.dataset.zoomMax) || 1, porAncho));
  const min = Math.min(max, minimo);
  if (cuerpo) {
    cuerpo.removeAttribute("data-quedan");
    cuerpo.removeAttribute("data-recorta");
    cuerpo.querySelectorAll<HTMLElement>("[data-fuera]").forEach((f) => f.removeAttribute("data-fuera"));
  }
  slot.dataset.ajuste = "natural";
  for (let z = max; z >= min - 1e-6; z = Math.round((z - PASO) * 100) / 100) {
    lugar.style.setProperty("--lam-zoom", String(z));
    if (entra(lugar, articulo, cuerpo)) return { zoom: z, lleno: false };
  }
  // Ni con la escala menor legible: el bloque toma su caja entera y deja fuera las filas que no caben.
  lugar.style.setProperty("--lam-zoom", String(min));
  slot.dataset.ajuste = "lleno";
  if (cuerpo) dejarFueraLoQueNoCabe(cuerpo);
  return { zoom: min, lleno: true };
}

/** Ajusta todos los bloques de una escena (y de la capa de presentación) a sus lugares. */
export function ajustarBloquesDeEscena(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-zoom-max]").forEach((s) => ajustarBloque(s));
}

/** Filas que se pueden dejar fuera, para quien mide (el arnés busca filas cortadas a la mitad). */
export const SELECTOR_DE_FILAS = FILAS;
