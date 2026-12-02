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
