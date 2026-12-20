/**
 * Miniatura de una página en el grupo Encuadre (prototipo aprobado, `armar-1-bloque` y `armar-3-bloques`): una
 * ficha por bloque, en filas que conservan el orden y la proporción de anchos de la página sin que ninguna pise a
 * otra (`planoEnFilas`). Pulsar una ficha enciende o apaga el bloque en la escena; el principal va relleno y con su
 * marca, que dice el nombre accesible y la ayuda. Cada
 * ficha es un botón con su estado (`aria-pressed`), su nombre completo en `title` y en el nombre accesible, y un
 * nombre visible que la distingue de las demás (`nombresDelPlano`). El nombre se parte entre palabras, nunca a
 * media palabra.
 */

import { useMemo, type CSSProperties } from "react";

import { tituloCompletoDelBloque } from "../bloques/BloqueMarco";
import { CATALOGO } from "../modelo/catalogo";
import type { Pagina, Tablero } from "../modelo/tipos";
import { rotulosDelBloque } from "../modelo/bases";
import { Check, CircleDot } from "../../../../vendor/lucide-react";
import { tituloCortoDelBloque } from "./laminasDePartida";
import { nombresDelPlano, planoEnFilas } from "./modeloDelArmado";

export type PlanoDePaginaProps = {
  tablero: Tablero;
  pagina: Pagina;
  encendidos: ReadonlySet<string>;
  principal: string | null;
  alElegir: (bloque: string) => void;
};

export function PlanoDePagina({ tablero, pagina, encendidos, principal, alElegir }: PlanoDePaginaProps) {
  const filas = useMemo(() => planoEnFilas(pagina), [pagina]);
  const nombres = useMemo(
    () =>
      nombresDelPlano(
        pagina.bloques.map((b) => {
          const rotulos = rotulosDelBloque(tablero, pagina, b);
          const t = tituloCompletoDelBloque(b, rotulos);
          return { id: b.id, corto: tituloCortoDelBloque({ bloque: b, pagina }, rotulos) || "Bloque", completo: t.completo ?? t.titulo, tipo: CATALOGO[b.tipo].nombre };
        }),
      ),
    [tablero, pagina],
  );
  return (
    <div className="tablero-arm-plano" role="group" aria-label={`Bloques de ${pagina.nombre.trim() || "la página"}`} data-qa-geometry-group="tablero/armado-plano" data-qa-geometry-contract="intrinsic">
      {filas.map((fila) => (
        <div key={fila.fichas[0]?.id} className="tablero-arm-plano-fila">
          {fila.fichas.map(({ id, ancho }) => {
            const nombre = nombres.get(id) ?? { visible: "Bloque", completo: "Bloque" };
            const encendido = encendidos.has(id);
            const esPrincipal = encendido && principal === id;
            // El nombre completo, precedido del visible cuando este lo distingue (dos bloques de la misma pregunta).
            const largo = nombre.visible === nombre.completo ? nombre.completo : `${nombre.visible}: ${nombre.completo}`;
            const dicho = `${largo}${esPrincipal ? ", principal" : ""}`;
            return (
              <button
                key={id}
                type="button"
                className={`tablero-arm-plano-bloque${encendido ? " is-encendido" : ""}${esPrincipal ? " is-principal" : ""}`}
                style={{ "--plano-ancho": ancho } as CSSProperties}
                aria-pressed={encendido}
                aria-label={dicho}
                title={dicho}
                onClick={() => alElegir(id)}
              >
                {esPrincipal ? <CircleDot className="tablero-arm-plano-marca" size={12} aria-hidden="true" /> : encendido ? <Check className="tablero-arm-plano-marca" size={12} aria-hidden="true" /> : null}
                <span>{nombre.visible}</span>
              </button>
            );
          })}
          {fila.libre > 0 ? <span className="tablero-arm-plano-libre" style={{ "--plano-ancho": fila.libre } as CSSProperties} aria-hidden="true" /> : null}
        </div>
      ))}
    </div>
  );
}
