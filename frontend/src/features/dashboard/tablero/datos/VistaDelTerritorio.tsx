/**
 * Vista previa del mapa en Datos > Territorio (auditoría estética D2, decisión del 2026-12-09): las áreas del estudio
 * que ya tienen código, pintadas en el tono del módulo, sobre el contorno de contexto. Dice de un vistazo qué reconoció
 * la app antes de armar un mapa en Diseño. Es geometría del dibujo, sin cifras; la que manda es la lista de al lado.
 * Al pasar sobre una fila de la lista, su área se marca (`marcada`).
 */

import { useMemo } from "react";
import type { GeoDelTablero } from "../modelo/geo";
import { nombreDelArea } from "../modelo/geo";
import { cajaDeAnillos, caminoDeAnillos, proyectar, type Vista } from "../modelo/proyeccion";

const ANCHO = 400;
const ALTO = 400;
/** Aire alrededor de las áreas del estudio: el contexto se ve entrar desde el borde, que se desvanece en CSS. */
const AIRE = 0.12;

const conAire = ([x0, y0, x1, y1]: Vista): Vista => {
  const dx = (x1 - x0) * AIRE;
  const dy = (y1 - y0) * AIRE;
  return [x0 - dx, y0 - dy, x1 + dx, y1 + dy];
};

export function VistaDelTerritorio({ geo, rotulos, marcada }: { geo: GeoDelTablero; rotulos: Readonly<Record<string, string>>; marcada?: string | null }) {
  const dibujo = useMemo(() => {
    const delEstudio = geo.areas.filter((a) => a.estudio && a.codigo !== null);
    let vista: Vista | null = geo.vista;
    if (!vista) {
      const cajas = delEstudio.map((a) => cajaDeAnillos(a.anillos)).filter((c): c is Vista => c !== null);
      vista = cajas.length ? [Math.min(...cajas.map((c) => c[0])), Math.min(...cajas.map((c) => c[1])), Math.max(...cajas.map((c) => c[2])), Math.max(...cajas.map((c) => c[3]))] : null;
    }
    if (!vista) return null;
    const p = proyectar(conAire(vista), ANCHO, ALTO);
    return geo.areas.map((a) => ({ a, d: caminoDeAnillos(a.anillos, p) }));
  }, [geo]);
  if (!dibujo) return null;
  const reconocidas = geo.areas.filter((a) => a.estudio && a.codigo !== null).length;
  return (
    <figure className="tablero-territorio-vista">
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={`Vista previa del mapa: ${reconocidas} ${reconocidas === 1 ? "área reconocida" : "áreas reconocidas"}`}>
        {dibujo.map(({ a, d }) => {
          const nombre = a.codigo !== null ? nombreDelArea(a.nombre, rotulos[a.codigo] ?? null) : nombreDelArea(a.nombre, null);
          return (
            <path
              key={a.ubigeo}
              d={d}
              className="tablero-territorio-vista-area"
              data-estado={a.estudio && a.codigo !== null ? "estudio" : "contexto"}
              data-marcada={marcada && a.codigo === marcada ? "si" : undefined}
            >
              <title>{nombre}</title>
            </path>
          );
        })}
      </svg>
      <figcaption>Vista previa: en color, las áreas de la pregunta con su código.</figcaption>
    </figure>
  );
}
