/**
 * El escenario de Presentar en la app: la sala con el gráfico en foco (`SalaEnVivo.tsx`) y las piezas que solo la app
 * trae, porque solo ella tiene motor y documento: el buscador de "Preguntar", "Respuestas", el menú de una opción, la
 * tarjeta de diferencias abierta en vivo, la pregunta de declarar un filtro y "Guardar como escena"
 * (`piezasDeLaApp.tsx`). El tablero publicado monta la misma sala sin ellas (`visor-tablero/vivoDelPaquete.tsx`) y así no
 * las carga.
 *
 * El estado vive en la app (`estado/useVivoStore.ts`) y llega por la capacidad en vivo de la fuente: este componente no
 * importa ningún store (solo lo nombra `estado/useCargasEnVivo.ts`).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { PropsDelVivo } from "../escenas/fuente";
import { BuscadorEnVivo } from "./BuscadorEnVivo";
import { GUARDAR_COMO_ESCENA, lateralDeLaTarjeta, MenuDeLaOpcion, PreguntaDeDeclarar } from "./piezasDeLaApp";
import { PanelDeRespuestas, RespuestasFinales } from "./respuestas/Respuestas";
import { SalaEnVivo, type PiezasDeLaApp } from "./SalaEnVivo";

export { SIN_GRAFICO_EN_FOCO } from "./SalaEnVivo";

const PIEZAS_DE_LA_APP: PiezasDeLaApp = {
  Buscador: BuscadorEnVivo,
  Respuestas: PanelDeRespuestas,
  RespuestasFinales,
  MenuDeLaOpcion,
  Declarar: PreguntaDeDeclarar,
  lateralDeLaTarjeta,
  guardarComoEscena: GUARDAR_COMO_ESCENA,
};

export function EscenarioConVivo(props: PropsDelVivo) {
  return <SalaEnVivo {...props} piezas={PIEZAS_DE_LA_APP} />;
}
