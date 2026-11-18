/**
 * Llegada de datos (17 nov 2026, loop de estética y movimiento, etapa S3).
 *
 * En más de 300 sitios una espera se monta como `{cargando ? <LoadingBlock/> : <Contenido/>}` y el contenido
 * aparecía en seco. En vez de tocar cada sitio, un solo MutationObserver sobre la superficie de las rutas ve el
 * relevo: cuando en un mismo lote de mutaciones se retira un nodo de espera y su mismo padre recibe elementos
 * nuevos, esos elementos llevan `data-llega` mientras dura el fundido (`movimiento.css`) y lo pierden al terminar.
 *
 * Propósito nombrable (contrato de movimiento F6, principio 2): el dato reemplaza a la espera sin salto. Solo
 * opacidad, para no mover el layout ni crear un containing block para los `fixed` de los hijos.
 *
 * Si la espera estuvo montada menos de `umbralMs`, el contenido entra en seco: un fundido tras una espera que
 * nadie vio es latencia. `data-audit-ready` no se toca; `data-llega` es un atributo aparte.
 */

/** Nodos de espera del kit: bloque de carga, carga de módulo y siluetas. */
export const SELECTOR_ESPERA = [
  ".pulso-loading-block",
  ".pulso-carga-modulo",
  ".pulso-skeleton",
  ".pulso-skeleton-vista",
].join(", ");

export const ATRIBUTO_LLEGA = "data-llega";

const ETIQUETAS_IGNORADAS = new Set(["SCRIPT", "STYLE", "LINK", "TEMPLATE", "NOSCRIPT"]);

export type OpcionesLlegada = {
  /** Tiempo mínimo que la espera estuvo montada para que el relevo se funda. */
  umbralMs?: number;
  /** Tope de elementos marcados por lote de mutaciones. */
  topePorLote?: number;
  /** Respaldo para retirar la marca si `animationend` no llega (elemento oculto, animación anulada). */
  respaldoMs?: number;
  /** Reloj inyectable para tests. */
  ahora?: () => number;
};

export const UMBRAL_LLEGADA_MS = 200;
export const TOPE_LLEGADA_POR_LOTE = 12;
export const RESPALDO_LLEGADA_MS = 400;

/** La espera que representa un elemento: él mismo o un hijo directo (p. ej. el envoltorio de CargaDeBloque). */
export function esperaDe(el: Element): Element | null {
  if (el.matches(SELECTOR_ESPERA)) return el;
  for (const hijo of Array.from(el.children)) {
    if (hijo.matches(SELECTOR_ESPERA)) return hijo;
  }
  return null;
}

function tieneAnimacionPropia(el: Element): boolean {
  if (el.hasAttribute("data-entra") || el.hasAttribute("data-cambio-vista")) return true;
  if (typeof getComputedStyle !== "function") return false;
  const nombre = getComputedStyle(el).animationName;
  return Boolean(nombre) && nombre !== "none";
}

export function observarLlegadas(raiz: HTMLElement, opciones: OpcionesLlegada = {}): () => void {
  if (typeof MutationObserver === "undefined") return () => {};
  const umbralMs = opciones.umbralMs ?? UMBRAL_LLEGADA_MS;
  const tope = opciones.topePorLote ?? TOPE_LLEGADA_POR_LOTE;
  const respaldoMs = opciones.respaldoMs ?? RESPALDO_LLEGADA_MS;
  const ahora = opciones.ahora ?? (() => performance.now());

  const instalado = ahora();
  // Instante en que cada espera entró al DOM. Lo que ya estaba al instalar cuenta desde la instalación.
  const montadaDesde = new WeakMap<Element, number>();
  const pendientes = new Map<Element, { timer: ReturnType<typeof setTimeout>; alTerminar: (e: Event) => void }>();

  const registrarEsperas = (el: Element, t: number) => {
    if (el.matches(SELECTOR_ESPERA)) montadaDesde.set(el, t);
    for (const espera of Array.from(el.querySelectorAll(SELECTOR_ESPERA))) montadaDesde.set(espera, t);
  };

  const retirar = (el: Element) => {
    const pendiente = pendientes.get(el);
    if (!pendiente) return;
    clearTimeout(pendiente.timer);
    el.removeEventListener("animationend", pendiente.alTerminar);
    el.removeAttribute(ATRIBUTO_LLEGA);
    pendientes.delete(el);
  };

  const marcar = (el: Element) => {
    retirar(el);
    const alTerminar = (e: Event) => {
      // Las animaciones de los hijos también burbujean hasta aquí: solo cuenta la propia.
      if (e.target === el) retirar(el);
    };
    el.setAttribute(ATRIBUTO_LLEGA, "");
    el.addEventListener("animationend", alTerminar);
    pendientes.set(el, { timer: setTimeout(() => retirar(el), respaldoMs), alTerminar });
  };

  const observer = new MutationObserver((registros) => {
    // Salida temprana: sin nodos retirados no hay relevo posible; solo se anotan las esperas que entran.
    let hayRetiros = false;
    for (const r of registros) {
      if (r.removedNodes.length > 0) {
        hayRetiros = true;
        break;
      }
    }
    const t = ahora();
    if (!hayRetiros) {
      for (const r of registros) {
        for (const nodo of Array.from(r.addedNodes)) if (nodo instanceof Element) registrarEsperas(nodo, t);
      }
      return;
    }

    // Padres que perdieron una espera vista durante el umbral.
    const relevos = new Set<Node>();
    for (const r of registros) {
      for (const nodo of Array.from(r.removedNodes)) {
        if (!(nodo instanceof Element)) continue;
        const espera = esperaDe(nodo);
        if (!espera) continue;
        const desde = montadaDesde.get(espera) ?? montadaDesde.get(nodo) ?? instalado;
        if (t - desde >= umbralMs) relevos.add(r.target);
      }
    }

    let marcados = 0;
    for (const r of registros) {
      for (const nodo of Array.from(r.addedNodes)) {
        if (!(nodo instanceof Element)) continue;
        if (esperaDe(nodo)) {
          registrarEsperas(nodo, t);
          continue;
        }
        registrarEsperas(nodo, t);
        if (!relevos.has(r.target) || marcados >= tope) continue;
        if (ETIQUETAS_IGNORADAS.has(nodo.tagName) || !nodo.isConnected) continue;
        if (tieneAnimacionPropia(nodo)) continue;
        marcar(nodo);
        marcados += 1;
      }
    }
  });

  observer.observe(raiz, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    for (const el of Array.from(pendientes.keys())) retirar(el);
  };
}
