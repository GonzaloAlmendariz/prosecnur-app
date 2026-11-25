/**
 * El gráfico de una pregunta traída a la escena en vivo, como lo crearía Diseño al añadirla (`modelo/compatibles.ts`,
 * `bloqueDePregunta`): su tipo de partida, su medida y el enunciado como título. Es la fábrica que la app inyecta en el
 * contexto de responder en vivo (`ContextoEnVivo.traer`).
 *
 * Vive aquí y no en `modelo/consultasEnVivo.ts` para que el tablero publicado, que solo trae gráficos de su página, no
 * cargue las reglas de compatibilidad de Diseño.
 */

import { bloqueDePregunta } from "../modelo/compatibles";
import type { FabricaDelTraido } from "../modelo/consultasEnVivo";

export const graficoTraidoDeDiseno: FabricaDelTraido = (t, p) => {
  const b = bloqueDePregunta({ variable: p.variable, tipo: p.tipo, etiqueta: p.enunciado }, null);
  return { id: t.id, tipo: b.tipo, consulta: b.consulta, aspecto: { titulo: b.titulo }, interaccion: {} };
};
