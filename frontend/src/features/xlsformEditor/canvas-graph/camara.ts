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
