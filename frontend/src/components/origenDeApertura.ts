/**
 * **Origen de apertura** del diálogo del kit (movimiento W8).
 *
 * Un diálogo nace del control que lo abrió y se recoge hacia él al cerrar: así el ojo sabe de dónde salió y adónde
 * vuelve. Este módulo recuerda la última interacción con un elemento accionable (puntero o Enter/Espacio) y entrega el
 * centro de su rectángulo mientras sea reciente. Escucha UNA vez por documento, en captura y pasivo: no altera ningún
 * evento.
 */

export type PuntoDeVentana = { x: number; y: number };

/** Caja de layout final del contenido, en coordenadas de ventana y sin transformación. */
export type CajaDeLayout = { left: number; top: number; width: number; height: number };

const SELECTOR_ACCIONABLE = "button, a, [role='button'], [role='menuitem'], summary";

/** Ventana por defecto en la que una interacción todavía explica la apertura (ms). */
export const ORIGEN_MAX_MS = 700;

/** Cuánto puede quedar el origen por fuera de la caja, como fracción de su ancho o alto. */
export const ORIGEN_MARGEN_FUERA = 0.4;

type Registro = { punto: PuntoDeVentana; hora: number };

let ultimo: Registro | null = null;
const instalados = new WeakSet<Document>();

function ahora(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function accionableDe(objetivo: EventTarget | null): Element | null {
  if (!objetivo || typeof (objetivo as Element).closest !== "function") return null;
  return (objetivo as Element).closest(SELECTOR_ACCIONABLE);
}

function recordar(objetivo: EventTarget | null) {
  const elemento = accionableDe(objetivo);
  if (!elemento) return;
  const caja = elemento.getBoundingClientRect();
  ultimo = {
    punto: { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2 },
    hora: ahora(),
  };
}

function alPuntero(event: Event) {
  recordar(event.target);
}

function alTeclado(event: Event) {
  const tecla = (event as KeyboardEvent).key;
  if (tecla !== "Enter" && tecla !== " " && tecla !== "Spacebar") return;
  recordar(event.target);
}

/**
 * Instala la escucha en el documento (idempotente). Sin `document` (render en servidor, tests sin DOM) no hace nada.
 */
export function instalarOrigenDeApertura(doc: Document | undefined = typeof document === "undefined" ? undefined : document) {
  if (!doc || instalados.has(doc)) return;
  instalados.add(doc);
  doc.addEventListener("pointerdown", alPuntero, { capture: true, passive: true });
  doc.addEventListener("keydown", alTeclado, { capture: true, passive: true });
}

/** Centro del último disparador si la interacción ocurrió hace `maxMs` o menos; si no, `null`. */
export function origenReciente(maxMs: number = ORIGEN_MAX_MS, momento: number = ahora()): PuntoDeVentana | null {
  if (!ultimo) return null;
  const transcurrido = momento - ultimo.hora;
  if (transcurrido < 0 || transcurrido > maxMs) return null;
  return { ...ultimo.punto };
}

/** Olvida la interacción recordada (para tests). */
export function olvidarOrigen() {
  ultimo = null;
}

function acotar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

/**
 * Posición del punto relativa a la esquina superior izquierda de la caja, acotada para quedar como mucho
 * `ORIGEN_MARGEN_FUERA` del ancho o del alto por fuera de ella: un origen lejano exagera el recorrido.
 */
export function origenEnLaCaja(punto: PuntoDeVentana, caja: CajaDeLayout): PuntoDeVentana {
  const margenX = caja.width * ORIGEN_MARGEN_FUERA;
  const margenY = caja.height * ORIGEN_MARGEN_FUERA;
  return {
    x: acotar(punto.x - caja.left, -margenX, caja.width + margenX),
    y: acotar(punto.y - caja.top, -margenY, caja.height + margenY),
  };
}

const VAR_X = "--pulso-origen-x";
const VAR_Y = "--pulso-origen-y";

function px(valor: number): string {
  return `${Math.round(valor * 10) / 10}px`;
}

/** Punto de ventana del disparador de cada contenido abierto con origen, para rehacer la cuenta si la caja cambia. */
const puntos = new WeakMap<HTMLElement, PuntoDeVentana>();

function escribir(contenido: HTMLElement, punto: PuntoDeVentana) {
  contenido.style.removeProperty(VAR_X);
  contenido.style.removeProperty(VAR_Y);
  const rect = contenido.getBoundingClientRect();
  const width = contenido.offsetWidth;
  const height = contenido.offsetHeight;
  const centroX = rect.left + rect.width / 2;
  const centroY = rect.top + rect.height / 2;
  const origen = origenEnLaCaja(punto, { left: centroX - width / 2, top: centroY - height / 2, width, height });
  contenido.style.setProperty(VAR_X, px(origen.x));
  contenido.style.setProperty(VAR_Y, px(origen.y));
}

/**
 * Escribe en el contenido del diálogo el origen de su transformación, o no escribe nada si no hubo interacción
 * reciente. La caja final se toma sin transformación: se quitan antes las variables para que el origen vuelva al
 * centro, y una escala alrededor del centro no mueve el centro; el tamaño sale de `offsetWidth`/`offsetHeight`.
 */
export function aplicarOrigenDeApertura(contenido: HTMLElement, maxMs: number = ORIGEN_MAX_MS) {
  const punto = origenReciente(maxMs);
  if (!punto) {
    puntos.delete(contenido);
    contenido.style.removeProperty(VAR_X);
    contenido.style.removeProperty(VAR_Y);
    return;
  }
  puntos.set(contenido, punto);
  escribir(contenido, punto);
}

/**
 * Aplica el origen y lo mantiene mientras el contenido cambie de tamaño: un diálogo con alto por contenido que crece o
 * se encoge al llegar sus datos mueve su caja (está centrado), y el origen relativo debe seguir apuntando al
 * disparador, también para la salida. Devuelve la función que deja de observar.
 */
export function seguirOrigenDeApertura(contenido: HTMLElement, maxMs: number = ORIGEN_MAX_MS): () => void {
  aplicarOrigenDeApertura(contenido, maxMs);
  const vista = contenido.ownerDocument.defaultView;
  if (!vista || typeof vista.ResizeObserver === "undefined") return () => undefined;
  const observador = new vista.ResizeObserver(() => {
    const punto = puntos.get(contenido);
    if (punto) escribir(contenido, punto);
  });
  observador.observe(contenido);
  return () => observador.disconnect();
}
