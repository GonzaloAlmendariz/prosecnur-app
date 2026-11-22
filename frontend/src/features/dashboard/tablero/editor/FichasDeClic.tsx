/**
 * Fichas "Resalta", "Filtra" y "No afecta" sobre cada bloque del lienzo mientras se
 * declara la interacción del bloque elegido (prototipo `22-v18-maq-hab-interaccion-declarar`
 * y `22-v15-maq-lienzo-inspector-interaccion`). Aparecen con la pestaña Interacción del
 * inspector abierta y un solo bloque con datos elegido; escriben lo mismo que la lista
 * del inspector (`interaccion.destinos`, `lector/publicado/Resaltado.ts`).
 *
 * Van en una capa aparte de la celda, en su misma área de la rejilla: la celda del
 * editor ya es un botón y no puede contener otros controles.
 *
 * Cada ficha va montada sobre el borde superior de su bloque, a la derecha, y es compacta: la opción elegida
 * lleva su nombre y las otras dos quedan en su ícono (con nombre accesible y ayuda). Así no tapa el título ni
 * las cifras del bloque, y cabe en un bloque angosto.
 */

import type { CSSProperties, PointerEvent } from "react";
import "./controles/controles.css";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { conModoDeClic, destinosPosibles, MODOS_DE_CLIC, modoDeClic } from "../lector/publicado/Resaltado";
import type { Bloque, Pagina, Tablero } from "../modelo/tipos";
import { parcharBloque } from "./inspector/accionesInspector";
import { Ban, Filter, Sparkles } from "../../../../vendor/lucide-react";

/** Ícono de cada modo, como en el prototipo: resaltar, filtrar y no afectar. */
const ICONO = { resalta: Sparkles, filtra: Filter, ignora: Ban } as const;

export type FichasDeClicProps = {
  origen: Bloque;
  pagina: Pagina;
  tablero: Tablero;
  titulo: (b: Bloque) => string;
};

const sinArrastre = (e: PointerEvent) => e.stopPropagation();

export function FichasDeClic({ origen, pagina, tablero, titulo }: FichasDeClicProps) {
  const variable = origen.consulta?.variables[0] ?? null;
  const esFiltro = variable !== null && tablero.cortes.variables.includes(variable);
  return (
    <>
      {destinosPosibles(origen, pagina).map((b) => {
        const p = b.posicion;
        const elegido = modoDeClic(origen, b.id);
        return (
          <div
            key={b.id}
            className="tablero-fichas-clic"
            style={{ gridColumn: `${p.col + 1} / span ${p.ancho}`, gridRow: `${p.fila + 1} / span ${p.alto}` } as CSSProperties}
            onPointerDown={sinArrastre}
          >
            <GlidingRadioGroup
              value={elegido}
              options={MODOS_DE_CLIC}
              getOptionValue={(o) => o[0]}
              getOptionProps={(o) => ({ disabled: o[0] === "filtra" && !esFiltro, title: o[0] === "filtra" && !esFiltro ? "Filtra: la pregunta del bloque elegido no es un filtro del tablero" : o[1] })}
              onValueChange={(m) => parcharBloque(origen.id, { interaccion: conModoDeClic(origen.interaccion, b.id, m) })}
              className="tablero-seg is-compacto tablero-fichas-clic-grupo"
              aria-label={`Clic en ${titulo(origen)} sobre ${titulo(b)}`}
            >
              {(o) => {
                const Icono = ICONO[o[0]];
                return (
                  <span className={`tablero-fichas-clic-opcion${o[0] === elegido ? " is-elegida" : ""}`}>
                    <Icono size={13} aria-hidden="true" />
                    <span className="tablero-fichas-clic-texto">{o[1]}</span>
                  </span>
                );
              }}
            </GlidingRadioGroup>
          </div>
        );
      })}
    </>
  );
}
