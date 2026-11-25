/**
 * Lo que "Ver como" comparte entre el escenario, los gráficos comparados y sus fichas (`FichasDeComparado.tsx`):
 *
 * - `elecciones` y `elegir`: la forma y los grupos elegidos, por la clave de la entrada. Llegan por la fuente: en vivo,
 *   los del lector (`estado/useVivoStore.ts`); en Armar, los guardados en la entrada (`recorridos/armado.tsx`). El tablero
 *   publicado no los trae: dibuja lo guardado y no ofrece las fichas.
 * - `ofertas` e `informar`: lo que cada gráfico comparado dice de sí (su forma, su contexto, sus grupos), que solo él
 *   sabe con sus cifras a la vista (`BloqueDeEscena.tsx`).
 * - `foco`: las claves de los gráficos en foco; con ellas, las fichas no van sobre el gráfico (sus mandos están en la
 *   esfera) y la línea de estado del marco dice cuántos grupos se ven.
 * - `reparto`: el reparto entre gráfico y tabla del paso que se ve, si la sala lo lleva (entra al hilo); `null`, lo
 *   guarda cada gráfico.
 *
 * Lo provee `Escenario.tsx`; la capa que sale y las miniaturas quedan fuera. Sin store, sin `src/lib`, `src/api` ni
 * `src/components`.
 */

import { createContext } from "react";
import type { RepartoDeLaFuente } from "../../escenas/fuente";
import type { EleccionDeForma, OfertaDeForma } from "./modeloDeForma";

export type FormasEnVivo = {
  elecciones: Readonly<Record<string, EleccionDeForma>>;
  elegir: (clave: string, eleccion: EleccionDeForma | null) => void;
  ofertas: Readonly<Record<string, OfertaDeForma>>;
  informar: (clave: string, oferta: OfertaDeForma | null) => void;
  foco: readonly string[] | null;
  reparto?: RepartoDeLaFuente | null;
};

export const ContextoDeFormas = createContext<FormasEnVivo | null>(null);
