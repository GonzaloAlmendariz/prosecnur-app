/**
 * Tramos del histograma (`consulta.tramos`, `dashboard_tablero_histograma.R`): cómo se agrupa la pregunta numérica.
 * Sturges es el de partida y no se guarda; Freedman-Diaconis sigue la dispersión de los datos; con "Ancho fijo" el
 * analista dice cuánto mide cada tramo. Los tramos los calcula el motor: cambiar el criterio vuelve a pedir las cifras.
 */

import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { ChartColumn } from "../../../../../vendor/lucide-react";
import { CRITERIOS_DE_TRAMOS, type Bloque, type Consulta, type CriterioDeTramos } from "../../modelo/tipos";
import { parcharBloque } from "./accionesInspector";
import { CampoDeNumero } from "./CampoDeNumero";
import { SeccionDelInspector } from "./SeccionDelInspector";
import "../controles/controles.css";

export const NOMBRE_DE_CRITERIO: Readonly<Record<CriterioDeTramos, string>> = {
  sturges: "Sturges",
  freedman: "Freedman-Diaconis",
  amplitud: "Ancho fijo",
};

/** Ancho con que nace el criterio "Ancho fijo". */
export const ANCHO_DE_PARTIDA = 5;

/** La consulta con el criterio elegido: Sturges quita la clave; el ancho fijo conserva el ancho que ya tenía. */
export function consultaConTramos(c: Consulta, criterio: CriterioDeTramos, ancho?: number | null): Consulta {
  const { tramos: _previo, ...resto } = c;
  if (criterio === "sturges") return resto;
  if (criterio === "freedman") return { ...resto, tramos: { criterio } };
  const a = ancho && ancho > 0 ? ancho : (c.tramos?.ancho ?? ANCHO_DE_PARTIDA);
  return { ...resto, tramos: { criterio, ancho: a } };
}

export function TramosDelHistograma({ bloque }: { bloque: Bloque }) {
  const c = bloque.consulta;
  if (bloque.tipo !== "histograma" || !c) return null;
  const criterio = c.tramos?.criterio ?? "sturges";
  const id = `tramos-${bloque.id}`;
  return (
    <SeccionDelInspector icono={ChartColumn} titulo="Tramos" resumen={NOMBRE_DE_CRITERIO[criterio]}>
      <span className="pulso-sr-only" id={id}>
        Criterio de los tramos
      </span>
      <GlidingRadioGroup
        value={criterio}
        options={CRITERIOS_DE_TRAMOS}
        getOptionValue={(k: CriterioDeTramos) => k}
        onValueChange={(k) => parcharBloque(bloque.id, { consulta: consultaConTramos(c, k) })}
        className="tablero-seg is-compacto"
        aria-labelledby={id}
      >
        {(k) => NOMBRE_DE_CRITERIO[k]}
      </GlidingRadioGroup>
      {criterio === "amplitud" ? (
        <CampoDeNumero
          rotulo="Ancho de cada tramo"
          valor={c.tramos?.ancho ?? ANCHO_DE_PARTIDA}
          enLinea
          alCambiar={(v) => {
            if (v !== null && v > 0) parcharBloque(bloque.id, { consulta: consultaConTramos(c, "amplitud", v) });
          }}
        />
      ) : null}
    </SeccionDelInspector>
  );
}
