import { useMemo } from "react";
import type { PiezaManzana } from "../lienzo/piezas";

/**
 * Mapa propio de la ficha de manzana: su zona censal con todas sus manzanas y ésta en el color del módulo, más las
 * manzanas de otras zonas que caen en el encuadre, apenas marcadas. Dice de un vistazo dónde está la manzana dentro de
 * su zona sin mover el mapa grande. La geometría ya viene en metros con el eje y hacia abajo, como el SVG.
 */
const AIRE = 0.08;

function trazo(anillos: readonly number[][]): string {
  let d = "";
  for (const r of anillos) {
    for (let i = 0; i + 1 < r.length; i += 2) d += `${i === 0 ? "M" : "L"}${r[i]} ${r[i + 1]}`;
    d += "Z";
  }
  return d;
}

export function MiniMapaZona({ manzana, deLaZona, vecinas, zona, reemplazos = [] }: {
  manzana: PiezaManzana;
  deLaZona: readonly PiezaManzana[];
  vecinas: readonly PiezaManzana[];
  zona: string;
  /** En Selección: las manzanas de reemplazo de la ruta, que entran al encuadre y van marcadas aparte. */
  reemplazos?: readonly PiezaManzana[];
}) {
  const vista = useMemo(() => {
    const base = [...(deLaZona.length ? deLaZona : [manzana]), ...reemplazos];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const m of base) {
      x0 = Math.min(x0, m.caja[0]); y0 = Math.min(y0, m.caja[1]);
      x1 = Math.max(x1, m.caja[2]); y1 = Math.max(y1, m.caja[3]);
    }
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
    const caja: [number, number, number, number] = [x0 - w * AIRE, y0 - h * AIRE, x1 + w * AIRE, y1 + h * AIRE];
    const dentro = (m: PiezaManzana) => m.caja[2] >= caja[0] && m.caja[0] <= caja[2] && m.caja[3] >= caja[1] && m.caja[1] <= caja[3];
    const zonaTrim = zona.trim();
    const idsReemplazo = new Set(reemplazos.map((m) => m.id));
    return {
      caja,
      otras: vecinas.filter((m) => m.zona.trim() !== zonaTrim && !idsReemplazo.has(m.id) && dentro(m)).map((m) => trazo(m.anillos)).join(""),
      propias: deLaZona.filter((m) => m.id !== manzana.id && !idsReemplazo.has(m.id)).map((m) => trazo(m.anillos)).join(""),
      reemplazos: reemplazos.map((m) => trazo(m.anillos)).join(""),
      esta: trazo(manzana.anillos),
    };
  }, [manzana, deLaZona, vecinas, zona, reemplazos]);
  const [x0, y0, x1, y1] = vista.caja;
  return (
    <figure className="hr-ficha-mapa" aria-label={`La manzana dentro de su zona censal, entre sus ${deLaZona.length} manzanas`}>
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} preserveAspectRatio="xMidYMid meet" role="presentation">
        <path className="hr-ficha-mapa-otras" d={vista.otras} />
        <path className="hr-ficha-mapa-propias" d={vista.propias} />
        {vista.reemplazos ? <path className="hr-ficha-mapa-reemplazo" d={vista.reemplazos} /> : null}
        <path className="hr-ficha-mapa-esta" d={vista.esta} />
      </svg>
    </figure>
  );
}
