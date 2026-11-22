/**
 * Color por valor (etapa E3; prototipo, `14-condicional`): una regla simple
 * por umbral. Bajo hasta un valor, alto desde otro y medio entre ambos, con
 * los colores de estado de los tokens; el documento guarda solo los umbrales
 * (`aspecto.formato.condicional`). Pinta cifras ya publicadas: no cambia
 * ninguna. Un promedio se compara en la unidad de su escala; lo demás, en %.
 */

import { PulsoFieldRow } from "../../../../../components/PulsoField";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { leerFormato, reglaValida } from "../../modelo/formatoBloque";
import type { Bloque } from "../../modelo/tipos";
import { CampoDeNumero } from "./CampoDeNumero";
import { CON_BARRAS, esDePromedio, ponerFormato } from "./Formato";
import { SeccionDelInspector } from "./SeccionDelInspector";
import { Palette } from "../../../../../vendor/lucide-react";

const TRAMOS = [
  ["bajo", "Bajo"],
  ["medio", "Medio"],
  ["alto", "Alto"],
] as const;

export function FormatoCondicional({ bloque }: { bloque: Bloque }) {
  if (!CON_BARRAS.has(bloque.tipo) && bloque.tipo !== "cifra") return null;
  const regla = leerFormato(bloque.aspecto).condicional;
  const promedio = esDePromedio(bloque);
  const factor = promedio ? 1 : 100;
  const unidad = promedio ? undefined : "%";
  const valida = regla ? reglaValida(regla) : true;
  const poner = (bajo: number | null, alto: number | null) =>
    ponerFormato(bloque, { condicional: bajo === null && alto === null ? null : { bajoHasta: bajo, altoDesde: alto } });
  return (
    <SeccionDelInspector icono={Palette} titulo="Color por valor" resumen={regla ? "Umbrales" : "Sin color por valor"} abierta={regla !== null}>
      <PulsoSwitch
        size="sm"
        label="Por tramos"
        description={regla ? undefined : "Pinta cada cifra según el tramo en que cae."}
        checked={regla !== null}
        onCheckedChange={(si) => (si ? poner(promedio ? null : 0.2, promedio ? null : 0.75) : poner(null, null))}
      />
      {regla ? (
        <>
          <PulsoFieldRow geometryGroup={`tablero/inspector/condicional/${bloque.id}`}>
            <CampoDeNumero
              rotulo="Bajo, hasta"
              unidad={unidad}
              valor={regla.bajoHasta === null ? null : regla.bajoHasta * factor}
              error={valida ? null : "Tiene que quedar por debajo de alto."}
              alCambiar={(v) => poner(v === null ? null : v / factor, regla.altoDesde)}
            />
            <CampoDeNumero rotulo="Alto, desde" unidad={unidad} valor={regla.altoDesde === null ? null : regla.altoDesde * factor} alCambiar={(v) => poner(regla.bajoHasta, v === null ? null : v / factor)} />
          </PulsoFieldRow>
          <ul className="tablero-insp-tramos" aria-label="Tramos">
            {TRAMOS.map(([tono, nombre]) => (
              <li key={tono} data-tono={tono}>
                <i aria-hidden="true" />
                {nombre}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </SeccionDelInspector>
  );
}
