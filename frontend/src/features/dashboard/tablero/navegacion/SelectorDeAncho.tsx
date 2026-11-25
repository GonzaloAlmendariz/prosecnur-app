/**
 * Selector de ancho de la Vista previa en la barra del módulo (auditoría del editor, E16; prototipo aprobado,
 * `app.js`, "Ancho de pantalla"): escritorio, tableta y teléfono, como íconos con su nombre accesible y su ayuda.
 * Ocupa el lugar de "Biblioteca", que en la Vista previa no aplica.
 *
 * El ícono de tableta es el del teléfono girado: el shim de íconos (`src/vendor/lucide-react.ts`) todavía no trae
 * `Tablet`.
 */

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { Tooltip } from "../../../../components/Tooltip";
import { Monitor, Smartphone, type LucideIcon } from "../../../../vendor/lucide-react";
import { ANCHOS_DE_LA_VISTA_PREVIA, NOMBRE_DEL_ANCHO, useAnchoDeLaVistaPrevia, type AnchoDeLaVistaPrevia } from "./anchoDeLaVistaPrevia";
import "../editor/controles/controles.css";

const ICONO: Readonly<Record<AnchoDeLaVistaPrevia, LucideIcon>> = { escritorio: Monitor, tableta: Smartphone, telefono: Smartphone };

export function SelectorDeAncho() {
  const ancho = useAnchoDeLaVistaPrevia((s) => s.ancho);
  return (
    <GlidingRadioGroup
      value={ancho}
      options={ANCHOS_DE_LA_VISTA_PREVIA}
      getOptionValue={(a) => a}
      getOptionProps={(a) => ({ "aria-label": NOMBRE_DEL_ANCHO[a], className: `tablero-barra-ancho-${a}` })}
      onValueChange={(a) => useAnchoDeLaVistaPrevia.getState().elegir(a)}
      className="tablero-seg is-compacto tablero-barra-ancho"
      aria-label="Ancho de pantalla"
    >
      {(a) => {
        const Icono = ICONO[a];
        return (
          <Tooltip texto={NOMBRE_DEL_ANCHO[a]}>
            <span className="tablero-barra-ancho-icono">
              <Icono size={15} aria-hidden="true" />
            </span>
          </Tooltip>
        );
      }}
    </GlidingRadioGroup>
  );
}
