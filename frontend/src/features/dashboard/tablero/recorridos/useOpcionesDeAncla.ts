/**
 * Lo que se puede anotar o destacar en la lámina elegida: las opciones, las preguntas de una
 * escala o las áreas del mapa de cada lado, leídas del resultado que el motor publica con el
 * filtro del paso (`vista/anclas.ts`). Lo usa el panel de la lámina.
 */

import { useMemo } from "react";

import { cargaDeLaPieza, conEnunciados, MAQUETAS_CON_GRAFICO, piezasDeLamina, type PiezaDeLamina } from "../modelo/maquetas";
import type { Paso } from "../modelo/tipos";
import { opcionesDeAncla, type OpcionDeAncla } from "../vista/anclas";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { useCargasDeLamina } from "./useCargasDeLamina";
import { rotulosDelBloque } from "../modelo/bases";

export function useOpcionesDeAncla(paso: Paso): { a: OpcionDeAncla[]; b: OpcionDeAncla[] } {
  const c = useContextoDeRecorridos();
  const { cargas } = useCargasDeLamina(c.tablero, c.guardado, paso, c.ficha, c.rotulo);
  return useMemo(() => {
    if (!MAQUETAS_CON_GRAFICO.has(paso.maqueta)) return { a: [], b: [] };
    const piezas = piezasDeLamina(c.tablero, paso);
    const de = (x: PiezaDeLamina | null): OpcionDeAncla[] => {
      if (!x) return [];
      const carga = cargaDeLaPieza(cargas[x.clave] ?? { estado: "cargando" }, x);
      const rotulos = rotulosDelBloque(c.tablero, x.pagina, x.original);
      const vista = conEnunciados(x.vista, rotulos, c.enunciados);
      return opcionesDeAncla(vista, carga.estado === "listo" ? carga.resultado : null, rotulos);
    };
    const a = de(piezas.a);
    return { a, b: piezas.b ? de(piezas.b) : a };
  }, [paso, cargas, c.tablero, c.enunciados]);
}
