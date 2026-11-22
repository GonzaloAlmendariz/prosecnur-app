/**
 * Grupo Animación del inspector de un bloque (plan, etapa E5; prototipo
 * `editor.js`, `panelAnimacion`): cómo entra el bloque (sube, aparece o sin
 * animación), en cuánto tiempo (200 a 800 ms) y, si tiene datos, si sus cifras
 * van de un valor a otro al cambiar de filtro. Escribe en `animacion`
 * (`modelo/movimiento.ts`, `conAnimacion`). Con movimiento reducido el lector
 * ve siempre el estado final, elija lo que elija el analista.
 */

import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { conAnimacion, DURACION_MAXIMA, DURACION_MINIMA, ENTRADAS, leerAnimacion, resumenDeAnimacion, type AnimacionDelBloque } from "../../modelo/movimiento";
import type { Bloque } from "../../modelo/tipos";
import { parcharBloque } from "./accionesInspector";
import { CampoDeNumero } from "./CampoDeNumero";
import { SeccionDelInspector } from "./SeccionDelInspector";

export function Animacion({ bloque }: { bloque: Bloque }) {
  const a = leerAnimacion(bloque.animacion);
  const poner = (parche: Partial<AnimacionDelBloque>) => parcharBloque(bloque.id, { animacion: conAnimacion(bloque.animacion, parche) });
  return (
    <SeccionDelInspector titulo="Animación" resumen={resumenDeAnimacion(a)} abierta={false}>
      <PulsoField label="Entrada" group>
        <GlidingRadioGroup
          value={a.entrada}
          options={ENTRADAS}
          getOptionValue={(o) => o[0]}
          onValueChange={(entrada) => poner({ entrada })}
          className="tablero-insp-segmentado"
          aria-label="Entrada"
        >
          {(o) => <span>{o[1]}</span>}
        </GlidingRadioGroup>
      </PulsoField>
      {a.entrada !== "ninguna" ? (
        <CampoDeNumero
          rotulo="Duración"
          unidad="ms"
          valor={a.duracion}
          ayuda={`De ${DURACION_MINIMA} a ${DURACION_MAXIMA} ms.`}
          alCambiar={(ms) => poner({ duracion: ms ?? a.duracion })}
        />
      ) : null}
      {bloque.consulta ? (
        <PulsoSwitch size="sm" label="Transición al cambiar de filtro" checked={a.transicion} onCheckedChange={(transicion) => poner({ transicion })} />
      ) : null}
    </SeccionDelInspector>
  );
}
