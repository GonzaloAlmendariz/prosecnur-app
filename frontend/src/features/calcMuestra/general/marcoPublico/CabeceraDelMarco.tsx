import type { ReactNode } from "react";

import { Pastilla } from "./piezas";

/**
 * Cabecera del Marco de Barridos por grupo (4.6), como en la maqueta: en una sola fila el público en foco con su
 * estado, los cuatro pasos del recorrido y las acciones ("Cancelar", "Siguiente"). Con el marco guardado no hay
 * pasos: queda el público y "Cambiar la base".
 */
export function CabeceraDelMarco({ actor, estado, pasos, acciones }: {
  actor: string;
  estado: { texto: string; tono?: "ok" | "aviso" | "acento" };
  pasos?: ReactNode;
  acciones?: ReactNode;
}) {
  return (
    <header
      className="cmmp-cabecera"
      data-con-pasos={pasos ? "true" : undefined}
      aria-labelledby="cmmp-cabecera-titulo"
      data-qa-geometry-group="calc-muestra/marco-publico-cabecera"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="cmmp-cabecera-id">
        <span className="cmmp-cabecera-seccion">Marco</span>
        <span className="cmmp-cabecera-linea">
          <h2 id="cmmp-cabecera-titulo">{actor}</h2>
          <Pastilla tono={estado.tono}>{estado.texto}</Pastilla>
        </span>
      </div>
      {pasos ? <div className="cmmp-cabecera-pasos">{pasos}</div> : null}
      {acciones ? <div className="cmmp-cabecera-acciones">{acciones}</div> : null}
    </header>
  );
}
