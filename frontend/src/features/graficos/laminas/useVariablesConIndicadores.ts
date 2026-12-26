// Las variables del estudio más los indicadores que citan las láminas, cada uno con su nombre (indicadoresComoVariables.ts).
// Lo usan las superficies que nombran una lámina por su pregunta: maqueta, miniatura, Estructura y vista de Word. Los
// selectores de pregunta siguen con `useVariables`: un indicador se elige en su propia lista.

import { useEffect, useMemo, useState } from "react";
import type { Slide } from "../../../api/graficos";
import { leerIndicadoresDeBase, type IndicadorDeLamina } from "../useIndicadoresDeBase";
import { useVariables, type VarWithSource } from "../useVariables";
import { baseDeIndicadoresSueltos, basesDeIndicadores, refsDeIndicadorEnLaminas, variablesDeIndicadores } from "./indicadoresComoVariables";

export function useVariablesConIndicadores(slides: readonly Pick<Slide, "payload">[]): VarWithSource[] {
  const { variables, baseActiva: activa, sources } = useVariables();
  const baseActiva = baseDeIndicadoresSueltos(activa, sources);
  const refs = useMemo(() => refsDeIndicadorEnLaminas(slides), [slides]);
  // Se vuelve a leer cuando cambian los indicadores citados, no con cada edición de una lámina. La lectura comparte la
  // copia de 30 segundos del selector, así que un indicador recién elegido ya está en la lista.
  const claveBases = basesDeIndicadores(refs, baseActiva).join("\n");
  const claveRefs = refs.join("\n");
  const [porBase, setPorBase] = useState<ReadonlyMap<string, readonly IndicadorDeLamina[]>>(new Map());

  useEffect(() => {
    const bases = claveBases ? claveBases.split("\n") : [];
    if (!bases.length) return;
    let vivo = true;
    // Una base que no se pudo leer queda sin lista: sus indicadores se rotulan "Indicador", nunca "retirado".
    Promise.all(bases.map((b) => leerIndicadoresDeBase(b).then((l) => [b, l] as const, () => null))).then((leidas) => {
      if (!vivo) return;
      setPorBase(new Map(leidas.filter((x): x is readonly [string, IndicadorDeLamina[]] => x !== null)));
    });
    return () => { vivo = false; };
  }, [claveBases, claveRefs]);

  return useMemo(() => {
    if (!refs.length) return variables;
    return [...variables, ...variablesDeIndicadores(refs, baseActiva, porBase)];
  }, [variables, refs, baseActiva, porBase]);
}
