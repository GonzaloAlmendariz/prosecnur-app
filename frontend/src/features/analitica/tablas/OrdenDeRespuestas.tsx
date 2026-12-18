// Orden de las respuestas en las tablas de Frecuencias y Cruces.
//
// Por defecto rige la regla de Gráficos (Gonzalo, 2026-12-17): de mayor a
// menor, con las escalas y el Sí o No en el orden del formulario, y Otros y No
// sabe al final. La nota bajo el control dice qué regla se aplica con la opción
// elegida y, fuera del orden recomendado, un enlace lo devuelve.

import { useId } from "react";

import { PulsoButton } from "../../../components/PulsoButton";
import { Segmentado } from "../ponderacion/Segmentado";
import type { FrecuenciasConfig } from "../store";
import { NOTA_DE_ORDEN, OPCIONES_DE_ORDEN, ORDEN_RECOMENDADO } from "./cifrasDeFrecuencias";
import { SeccionDeAjustes } from "./SeccionDeAjustes";

type Orden = FrecuenciasConfig["orden"];

export function OrdenDeRespuestas({ titulo, orden, onCambio }: {
  titulo: string;
  orden: Orden;
  onCambio: (orden: Orden) => void;
}) {
  const idOrden = useId();
  return (
    <SeccionDeAjustes
      titulo={titulo}
      idDelTitulo={idOrden}
      accion={orden !== ORDEN_RECOMENDADO ? (
        <PulsoButton variant="link" size="sm" onClick={() => onCambio(ORDEN_RECOMENDADO)}>
          Usar el recomendado
        </PulsoButton>
      ) : undefined}
    >
      <Segmentado etiquetadoPor={idOrden} valor={orden} opciones={OPCIONES_DE_ORDEN} onCambio={onCambio} />
      <p className="tablas-nota">{NOTA_DE_ORDEN[orden]}</p>
    </SeccionDeAjustes>
  );
}
