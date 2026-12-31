import { useState } from "react";

import type { CalcMuestraComponente, CalcMuestraParametros } from "../../../api/calcMuestra";
import type { ComponentePatch } from "../sharedCore";
import { useCalcMuestraStore } from "../store";

type Cambios = Partial<CalcMuestraParametros>;

/** Los cambios que de verdad difieren de lo calculado. Null si no queda ninguno. */
export function cambiosVigentes(guardados: CalcMuestraParametros, cambios: Cambios): Cambios | null {
  const base = guardados as Record<string, unknown>;
  const distintos = Object.entries(cambios).filter(([clave, valor]) => base[clave] !== valor);
  return distintos.length > 0 ? (Object.fromEntries(distintos) as Cambios) : null;
}

/**
 * Los parámetros mientras se ajustan. Con un resultado calculado, un cambio no
 * entra al estudio hasta calcular: el resultado y las demás secciones siguen
 * correspondiendo a los parámetros con que se obtuvieron. Sin resultado no hay
 * nada que conservar y el cambio se guarda al escribirlo.
 */
export function useBorradorDeParametros(
  comp: CalcMuestraComponente,
  onComponente: (id: string, patch: ComponentePatch) => void,
) {
  const cambios = useCalcMuestraStore((s) => s.borradorParametros[comp.id]);
  const fijar = useCalcMuestraStore((s) => s.setBorradorParametros);
  const [imposibles, setImposibles] = useState<Record<string, string>>({});
  const [vuelta, setVuelta] = useState(0);
  const vigentes = comp.resultado && cambios ? cambiosVigentes(comp.parametros, cambios) : null;

  return {
    comp: vigentes ? { ...comp, parametros: { ...comp.parametros, ...vigentes } } : comp,
    pendiente: vigentes != null,
    /** Rótulos de los campos con un valor que el motor no puede usar. */
    imposibles: Object.values(imposibles),
    vuelta,
    cambiar(parametros: Cambios) {
      if (comp.resultado) fijar(comp.id, cambiosVigentes(comp.parametros, { ...vigentes, ...parametros }));
      else onComponente(comp.id, { parametros });
    },
    marcarImposible(clave: string, rotulo: string, imposible: boolean) {
      setImposibles((actuales) => {
        if (imposible === clave in actuales) return actuales;
        const { [clave]: _corregido, ...resto } = actuales;
        return imposible ? { ...resto, [clave]: rotulo } : resto;
      });
    },
    aplicar() {
      if (!vigentes) return;
      onComponente(comp.id, { parametros: vigentes });
      fijar(comp.id, null);
    },
    deshacer() {
      fijar(comp.id, null);
      setImposibles({});
      setVuelta((v) => v + 1);
    },
  };
}
