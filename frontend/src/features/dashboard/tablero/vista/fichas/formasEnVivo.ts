/**
 * Lo que "Ver como" comparte entre el escenario, los gráficos comparados y sus fichas (`FichasDeComparado.tsx`):
 *
 * - `elecciones` y `elegir`: la forma y los grupos que eligió el lector, por la clave de la entrada. Llegan por la fuente
 *   en vivo (`FuenteDeEscenas.formas`, `estado/useVivoStore.ts`); el tablero publicado no los trae.
 * - `ofertas` e `informar`: lo que cada gráfico comparado dice de sí (su forma, su contexto, sus grupos), que solo él
 *   sabe con sus cifras a la vista (`BloqueDeEscena.tsx`).
 * - `foco`: las claves de los gráficos en foco; con ellas, las fichas van en la fila del foco y no sobre el gráfico.
 *
 * Lo provee `Escenario.tsx`; la capa que sale y las miniaturas quedan fuera. Sin store, sin `src/lib`, `src/api` ni
 * `src/components`.
 */

import { createContext } from "react";
import type { EleccionDeForma, OfertaDeForma } from "./modeloDeForma";

export type FormasEnVivo = {
  elecciones: Readonly<Record<string, EleccionDeForma>>;
  elegir: (clave: string, eleccion: EleccionDeForma | null) => void;
  ofertas: Readonly<Record<string, OfertaDeForma>>;
  informar: (clave: string, oferta: OfertaDeForma | null) => void;
  foco: readonly string[] | null;
};

export const ContextoDeFormas = createContext<FormasEnVivo | null>(null);
