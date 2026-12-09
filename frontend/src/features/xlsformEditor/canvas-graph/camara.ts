// Cámara del Mapa de lógica (2026-12-02). Gonzalo: "al hacer zoom no me hace zoom desde el punto donde estoy, sino
// que me lleva a otro sitio". El lienzo dibuja `translate(pan) scale(zoom)`; cambiar solo el zoom agranda desde la
// esquina superior izquierda. Aquí el zoom se ancla a un punto de la pantalla (el cursor, o el centro con los botones
// y el teclado): ese punto sigue mostrando el mismo lugar del mapa antes y después.

export const ZOOM_MINIMO = 0.1;
export const ZOOM_MAXIMO = 2.5;

export type Camara = { zoom: number; pan: { x: number; y: number } };

export const limitarZoom = (z: number) => Math.max(ZOOM_MINIMO, Math.min(ZOOM_MAXIMO, z));

/** La cámara con el zoom nuevo, conservando bajo `punto` (coordenadas del lienzo en pantalla) el mismo lugar del mapa. */
export function zoomAnclado(cam: Camara, zoomNuevo: number, punto: { x: number; y: number }): Camara {
  const zoom = limitarZoom(zoomNuevo);
  const mundoX = (punto.x - cam.pan.x) / cam.zoom;
  const mundoY = (punto.y - cam.pan.y) / cam.zoom;
  return { zoom, pan: { x: punto.x - mundoX * zoom, y: punto.y - mundoY * zoom } };
}

/** Lo que hace un evento de rueda sobre el Mapa. Pellizco del trackpad (llega con ctrlKey) y Ctrl o ⌘ más la rueda:
 *  zoom. Rueda discreta (deltaMode línea o página): zoom. Desplazamiento con dos dedos: pan. M4 (capacitación
 *  2026-12-03): ⌘ más la rueda desplazaba el lienzo, y una muesca de la rueda con Ctrl saltaba del 100 al 150 %; cada
 *  evento cambia ahora a lo más un 15 %. */
export type AccionRueda = { tipo: "pan" } | { tipo: "zoom"; factor: number };

export const PASO_MAXIMO_RUEDA = 0.15;

export function accionRueda(e: Pick<WheelEvent, "ctrlKey" | "metaKey" | "deltaMode" | "deltaY">): AccionRueda {
  const conTecla = e.ctrlKey || e.metaKey;
  if (!conTecla && e.deltaMode === 0) return { tipo: "pan" };
  // En modo línea o página la rueda trae pocas unidades: se pasan a píxeles aproximados.
  const pixeles = e.deltaMode === 0 ? e.deltaY : e.deltaY * 40;
  const paso = Math.max(-PASO_MAXIMO_RUEDA, Math.min(PASO_MAXIMO_RUEDA, -pixeles * (conTecla ? 0.005 : 0.0015)));
  return { tipo: "zoom", factor: 1 + paso };
}

/** Zoom con el que una tarjeta se sigue leyendo. Al abrir, el mapa no baja de aquí (hallazgo 5, 2026-12-08: el
 *  100 % mostraba dos tarjetas y media; "Ajustar" bajaba al 20 %, ilegible). */
export const ZOOM_LEGIBLE = 0.6;

export type CajaMapa = { x: number; y: number; ancho: number; alto: number };

/** Por debajo de este zoom el texto de las tarjetas no se lee sin acercar: al abrir, el mapa se muestra entero solo si
 *  cabe así; si no, se abre a tamaño de lectura y se recorre hacia la derecha (revisión visual, 2026-12-08). */
export const ZOOM_LECTURA = 0.85;

/**
 * Cámara al abrir el Mapa: el mapa entero si entra sin bajar de `ZOOM_LECTURA` (y sin pasar del 100 %); si no, el
 * mayor zoom hasta el 100 % con el que entra de alto (nunca bajo `ZOOM_LEGIBLE`), con el comienzo del mapa a la
 * izquierda. En horizontal, centrado si entra; en vertical, arriba, bajo la barra flotante Mapa/Lista
 * (`margenSuperior`): una fila de tarjetas a media altura dejaba vacía la mitad de arriba.
 */
export function encuadreInicial(caja: CajaMapa, vista: { ancho: number; alto: number }, margen = 32, margenSuperior = 72): Camara {
  if (caja.ancho <= 0 || caja.alto <= 0 || vista.ancho <= 0 || vista.alto <= 0) return { zoom: 1, pan: { x: 0, y: 0 } };
  const libreX = vista.ancho - 2 * margen;
  const libreY = vista.alto - margen - margenSuperior;
  const entero = Math.min(libreX / caja.ancho, libreY / caja.alto);
  const zoom = entero >= ZOOM_LECTURA ? Math.min(1, entero) : Math.max(ZOOM_LEGIBLE, Math.min(1, libreY / caja.alto));
  const anchoZ = caja.ancho * zoom;
  const x = anchoZ <= libreX ? margen + (libreX - anchoZ) / 2 - caja.x * zoom : margen - caja.x * zoom;
  const y = margenSuperior - caja.y * zoom;
  return { zoom, pan: { x, y } };
}

/** Alto mínimo y máximo (en coordenadas del mapa) que recorre un trazo SVG con M, L, Q, C y A absolutos. */
export function altoDeTrazo(d: string): { y0: number; y1: number } | null {
  let y0 = Infinity, y1 = -Infinity;
  const comandos = d.match(/[MLQCA][^MLQCA]*/g) ?? [];
  for (const c of comandos) {
    const n = (c.slice(1).match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
    const ys = c[0] === "A" ? [n[6]] : n.filter((_, i) => i % 2 === 1);
    for (const y of ys) if (y !== undefined && Number.isFinite(y)) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  return Number.isFinite(y0) ? { y0, y1 } : null;
}

/** La caja de las tarjetas, estirada en alto para que entren las aristas que pasan por encima o por debajo de la fila
 *  (2026-12-09: los carriles de arriba quedaban bajo la barra Mapa/Lista y se cortaban en el borde). */
export function cajaConAristas(caja: CajaMapa, trazos: readonly string[]): CajaMapa {
  let y0 = caja.y, y1 = caja.y + caja.alto;
  for (const d of trazos) {
    const a = altoDeTrazo(d);
    if (a) { y0 = Math.min(y0, a.y0); y1 = Math.max(y1, a.y1); }
  }
  return { x: caja.x, y: y0, ancho: caja.ancho, alto: y1 - y0 };
}
