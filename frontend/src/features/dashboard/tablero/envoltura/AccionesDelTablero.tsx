/**
 * Acciones de la cabecera del lector, en el orden del prototipo (`22-v18-lec-hab-*`): Vistas, Imagen de la página y
 * Pantalla completa. La app y el tablero publicado pasan sus propios botones (la app guarda vistas; el publicado,
 * no), pero el orden y el contenedor salen de aquí.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import type { ReactNode } from "react";

export function AccionesDelTablero({ vistas, imagen, pantalla }: { vistas: ReactNode; imagen: ReactNode; pantalla: ReactNode }) {
  return (
    <div className="tb-lector-acciones" data-exportar="no">
      {vistas}
      {imagen}
      {pantalla}
    </div>
  );
}
