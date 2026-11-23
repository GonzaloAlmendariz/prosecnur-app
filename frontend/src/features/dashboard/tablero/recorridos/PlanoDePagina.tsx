/**
 * Miniatura de una página en el grupo Encuadre (prototipo aprobado, `escenario.js`, `R.plano`, y
 * `3-vistas.css`, `.plano`): un rectángulo por bloque en su lugar de la rejilla, con su nombre corto. Pulsar un
 * bloque lo enciende o lo apaga en la escena; el principal va relleno. Cada rectángulo es un botón con su estado
 * (`aria-pressed`) y su nombre accesible.
 */

import type { CSSProperties } from "react";

import type { Pagina, Tablero } from "../modelo/tipos";
import { rotulosDelBloque } from "../modelo/bases";
import { tituloCortoDelBloque } from "./laminasDePartida";
import { planoDePagina } from "./modeloDelArmado";

export type PlanoDePaginaProps = {
  tablero: Tablero;
  pagina: Pagina;
  encendidos: ReadonlySet<string>;
  principal: string | null;
  alElegir: (bloque: string) => void;
};

export function PlanoDePagina({ tablero, pagina, encendidos, principal, alElegir }: PlanoDePaginaProps) {
  const { rectangulos, proporcion } = planoDePagina(pagina);
  return (
    <div className="tablero-arm-plano" role="group" aria-label={`Bloques de ${pagina.nombre.trim() || "la página"}`} style={{ "--plano-proporcion": String(proporcion) } as CSSProperties}>
      {rectangulos.map((r) => {
        const b = pagina.bloques.find((x) => x.id === r.id);
        if (!b) return null;
        const nombre = tituloCortoDelBloque({ bloque: b, pagina }, rotulosDelBloque(tablero, pagina, b)) || "Bloque";
        const encendido = encendidos.has(b.id);
        const esPrincipal = encendido && principal === b.id;
        return (
          <button
            key={b.id}
            type="button"
            className={`tablero-arm-plano-bloque${encendido ? " is-encendido" : ""}${esPrincipal ? " is-principal" : ""}`}
            style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
            aria-pressed={encendido}
            aria-label={`${nombre}${esPrincipal ? ", principal" : ""}`}
            title={nombre}
            onClick={() => alElegir(b.id)}
          >
            <span>{nombre}</span>
          </button>
        );
      })}
    </div>
  );
}
