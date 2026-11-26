/**
 * El viaje del bloque a la escena grabada (auditoría del editor, K8 y T8). "Grabar escena" toma, antes de grabar, una
 * copia de cada bloque que se graba tal como se ve en el lienzo o en la Vista previa (`tomarOrigenes`); la tarjeta
 * "Escena grabada", ya en su sitio, la hace viajar hasta su miniatura (`volarAlGuion`). La copia es una capa fija sobre
 * todo, sin eventos ni lectura de pantalla, que se quita al llegar.
 *
 * Tiempos de la casa: `--motion-recorrido` y `--motion-ease-recorrido`, porque el bloque cambia de superficie; con
 * varios bloques, uno tras otro a `--motion-recorrido-desfase` (hasta tres). Con movimiento reducido no viaja nada:
 * la tarjeta aparece con su miniatura y basta.
 *
 * La geometría es pura (`geometriaDelViaje.ts`); aquí solo se mide y se anima.
 */

import { cuadrosDelViaje, msDelToken, poseDeDestino, poseDeOrigen, type Caja } from "./geometriaDelViaje";
import "./guion.css";

/** Cuántos bloques viajan como mucho: más no se distinguen en una miniatura. */
const MAX_VIAJEROS = 3;

type Origen = { copia: HTMLElement; caja: Caja; ancho: number; alto: number; tema: string | null };

let pendientes: Origen[] = [];

const escapar = (id: string) => (typeof CSS !== "undefined" && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, "\\$&"));

function movimientoReducido(): boolean {
  return typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

/** ¿Se ve al menos una parte de la caja en la ventana? Un bloque fuera de la vista no sale de ninguna parte. */
function aLaVista(c: Caja): boolean {
  return c.width > 0 && c.height > 0 && c.left < window.innerWidth && c.top < window.innerHeight && c.left + c.width > 0 && c.top + c.height > 0;
}

/** Copia los bloques que se van a grabar, antes de grabar: después la página puede volver a dibujarse. */
export function tomarOrigenes(ids: readonly string[]): void {
  pendientes = [];
  if (typeof document === "undefined" || movimientoReducido()) return;
  for (const id of ids.slice(0, MAX_VIAJEROS)) {
    const celda = document.querySelector<HTMLElement>(`.tablero-celda[data-bloque="${escapar(id)}"], .tb-celda[data-bloque="${escapar(id)}"]`);
    const bloque = celda?.querySelector<HTMLElement>(".tb-bloque");
    if (!celda || !bloque) continue;
    const r = celda.getBoundingClientRect();
    const caja = { left: r.left, top: r.top, width: r.width, height: r.height };
    if (!aLaVista(caja) || !celda.offsetWidth || !celda.offsetHeight) continue;
    pendientes.push({
      copia: bloque.cloneNode(true) as HTMLElement,
      caja,
      ancho: celda.offsetWidth,
      alto: celda.offsetHeight,
      tema: celda.closest("[data-tb-tema]")?.getAttribute("data-tb-tema") ?? null,
    });
  }
}

/** Olvida las copias sin hacerlas viajar (la grabación no ocurrió). */
export function descartarOrigenes(): void {
  pendientes = [];
}

/**
 * Hace viajar las copias tomadas hasta `destino`, la caja de la miniatura en la ventana. Quien llama la mide por layout
 * (`offsetTop`), no con `getBoundingClientRect`: la tarjeta entra subiendo y la caja medida en pantalla incluiría esa
 * entrada en curso. Sin copias o sin destino, nada.
 */
export function volarAlGuion(destino: Caja | null): void {
  const viajeros = pendientes;
  pendientes = [];
  if (!destino || !viajeros.length || movimientoReducido()) return;
  const r = destino;
  if (!r.width || !r.height) return;
  const raiz = getComputedStyle(document.documentElement);
  const duracion = msDelToken(raiz.getPropertyValue("--motion-recorrido"), 520);
  const desfase = msDelToken(raiz.getPropertyValue("--motion-recorrido-desfase"), 60);
  const curva = raiz.getPropertyValue("--motion-ease-recorrido").trim() || "cubic-bezier(0.2, 0, 0, 1)";
  viajeros.forEach((v, i) => {
    const capa = document.createElement("div");
    capa.className = "tablero-viaje";
    capa.setAttribute("aria-hidden", "true");
    if (v.tema) capa.setAttribute("data-tb-tema", v.tema);
    capa.style.width = `${v.ancho}px`;
    capa.style.height = `${v.alto}px`;
    const pagina = document.createElement("div");
    pagina.className = "tb-pagina tablero-viaje-pagina";
    pagina.append(v.copia);
    capa.append(pagina);
    const desde = poseDeOrigen(v.caja, v.ancho, v.alto);
    const hasta = poseDeDestino({ left: r.left, top: r.top, width: r.width, height: r.height }, v.ancho, v.alto);
    if (typeof capa.animate !== "function") return;
    document.body.append(capa);
    const animacion = capa.animate(cuadrosDelViaje(desde, hasta, curva), { duration: duracion, easing: "linear", delay: i * desfase, fill: "both" });
    const quitar = () => capa.remove();
    animacion.addEventListener("finish", quitar);
    animacion.addEventListener("cancel", quitar);
  });
}
