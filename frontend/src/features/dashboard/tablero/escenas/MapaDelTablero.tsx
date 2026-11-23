/**
 * Mapa del tablero en el pie de la escena (prototipo aprobado, `mapa-del-tablero-1440.png`): la página en miniatura,
 * con los bloques que la escena muestra encendidos y el principal lleno. Se muestra a pedido desde Presentar.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { CSSProperties } from "react";
import type { Pagina } from "../modelo/tipos";
import { planoDePagina } from "./plano";

export type MapaDelTableroProps = {
  pagina: Pick<Pagina, "bloques" | "nombre">;
  enEscena: ReadonlySet<string>;
  principal: string | null;
};

export function MapaDelTablero({ pagina, enEscena, principal }: MapaDelTableroProps) {
  const plano = planoDePagina(pagina, enEscena, principal);
  const encendidos = plano.celdas.filter((c) => c.encendido).length;
  return (
    <span
      className="tb-esc-plano"
      role="img"
      aria-label={`Mapa del tablero: ${encendidos} de ${plano.celdas.length} ${plano.celdas.length === 1 ? "bloque" : "bloques"} de la página ${pagina.nombre} en escena`}
      style={{ "--plano-proporcion": String(plano.proporcion) } as CSSProperties}
    >
      {plano.celdas.map((c) => (
        <i
          key={c.id}
          className={`tb-esc-plano-bloque${c.encendido ? " is-encendido" : ""}${c.principal ? " is-principal" : ""}`}
          style={{ left: `${c.x}%`, top: `${c.y}%`, width: `${c.w}%`, height: `${c.h}%` }}
        />
      ))}
    </span>
  );
}
