/**
 * Acciones de la cabecera del lector, iguales en la Vista previa y en el tablero publicado: Pantalla completa, en su
 * ícono. Delante van Buscar, con muchas páginas (`conBuscar`), y en la app Vistas, si el tablero tiene vistas guardadas.
 * El orden y el contenedor salen de aquí.
 *
 * Superficie publicada: sin `src/api`, `src/lib` ni `src/components`.
 */

import type { ReactNode } from "react";

export function AccionesDelTablero({ buscar, vistas, pantalla }: { buscar?: ReactNode; vistas?: ReactNode; pantalla: ReactNode }) {
  return (
    <div className="tb-lector-acciones" data-exportar="no">
      {buscar}
      {vistas}
      {pantalla}
    </div>
  );
}
