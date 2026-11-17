import type { DisenoDelAtlas } from "./disenoDelAtlas";

/**
 * Leyenda del atlas de Territorio. Con el diseño calculado (estrato provincia) nombra las tres condiciones con su
 * número de ciudades, que suman las del mapa (Lima y Callao cuenta una); sin él, las dos de siempre (con
 * cartografía, en el estudio).
 */
export function LeyendaAtlas({ diseno }: { diseno: DisenoDelAtlas | null }) {
  if (!diseno) {
    return <><span className="hr-atlas-punto" aria-hidden="true" /> Con cartografía <span className="hr-atlas-punto" data-en-estudio aria-hidden="true" /> En el estudio</>;
  }
  const { fija, aleatoria, "no-seleccionada": no } = diseno.ciudades;
  return (
    <>
      <span className="hr-atlas-punto" data-condicion="fija" aria-hidden="true" /> Fija ({fija})
      <span className="hr-atlas-punto" data-condicion="aleatoria" aria-hidden="true" /> Aleatoria ({aleatoria})
      <span className="hr-atlas-punto" data-condicion="no-seleccionada" aria-hidden="true" /> No seleccionada ({no})
    </>
  );
}
