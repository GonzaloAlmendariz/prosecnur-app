/**
 * Acciones de la cabecera del lector, en el orden del prototipo (`22-v18-lec-hab-*`) con Buscar delante: Buscar,
 * Vistas, Imagen de la página y Pantalla completa. La Vista previa de la app pasa todas; el tablero publicado, Buscar,
 * Imprimir y Pantalla completa (el lector no guarda vistas ni descarga imágenes). Buscar va cuando hay dónde perderse
 * (`conBuscar`). El orden y el contenedor salen de aquí.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import type { ReactNode } from "react";

export function AccionesDelTablero({ buscar, vistas, imagen, imprimir, pantalla }: { buscar?: ReactNode; vistas?: ReactNode; imagen?: ReactNode; imprimir?: ReactNode; pantalla: ReactNode }) {
  return (
    <div className="tb-lector-acciones" data-exportar="no">
      {buscar}
      {vistas}
      {imagen}
      {imprimir}
      {pantalla}
    </div>
  );
}
