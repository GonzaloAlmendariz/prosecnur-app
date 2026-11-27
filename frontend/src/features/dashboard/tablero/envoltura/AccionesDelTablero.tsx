/**
 * Acciones de la cabecera del lector, en el orden del prototipo (`22-v18-lec-hab-*`): Vistas, Imagen de la página y
 * Pantalla completa. La Vista previa de la app pasa los tres; el tablero publicado, solo Pantalla completa (el lector
 * no guarda vistas ni descarga imágenes). El orden y el contenedor salen de aquí.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import type { ReactNode } from "react";

export function AccionesDelTablero({ vistas, imagen, pantalla }: { vistas?: ReactNode; imagen?: ReactNode; pantalla: ReactNode }) {
  return (
    <div className="tb-lector-acciones" data-exportar="no">
      {vistas}
      {imagen}
      {pantalla}
    </div>
  );
}
