// Si el lote de miniaturas está dibujando la lámina con su clave vigente (H5): la maqueta lo dice mientras tanto. Desde
// el 21-12 (Gonzalo) el visor ya no abre en la imagen del lote sin "Previsualizar": sin ella, la hoja es la maqueta.
// Lee la entrada que el lote dejó en el store y la compara con la clave que arma `useMiniaturasLote`.

import { useMemo } from "react";
import type { Slide } from "../../../../api/graficos";
import type { EntradaMiniatura } from "./loteMiniaturas";
import { useMiniaturasLoteStore } from "./miniaturasStore";
import { claveLocal, useClaveGlobalMiniaturas } from "./useMiniaturasLote";

/** ¿La miniatura de la lámina se está dibujando con su clave vigente? Lo que la maqueta dice mientras tanto (H5). */
export function dibujoEnCurso(entrada: EntradaMiniatura | undefined, clave: string | null): boolean {
  return !!entrada && !!clave && entrada.clave === clave && entrada.estado === "pendiente";
}

/** La lámina se está dibujando en el lote de miniaturas. */
export function useDibujoEnCurso(slide: Slide | null, antetituloHeredado: string | null): boolean {
  const global = useClaveGlobalMiniaturas();
  const entrada = useMiniaturasLoteStore((s) => (slide ? s.entradas[slide.id] : undefined));
  const clave = useMemo(() => (slide ? `${global}|${claveLocal(slide, antetituloHeredado)}` : null), [slide, antetituloHeredado, global]);
  return dibujoEnCurso(entrada, clave);
}
