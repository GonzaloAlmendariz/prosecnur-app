/**
 * "Explorar el tablero" desde una lámina (prototipo aprobado, `recorridos.js`, `explorar`;
 * capturas `22-v14-rec-explorando`, `13-recorrido-explorando`): la página y el filtro con que
 * se abre la Vista previa, los de la lámina. En una comparación de dos filtros se abre con el
 * de la derecha, como en el prototipo.
 *
 * Archivo puro: lo prueba `explorar.test.ts`.
 */

import { buscarBloque, filtrosDelLado } from "../modelo/maquetas";
import type { Filtro, Paso, Tablero } from "../modelo/tipos";

export function filtroParaExplorar(t: Pick<Tablero, "paginas" | "cortes">, paso: Paso): { pagina: string; filtro: Filtro[] } {
  const pagina = buscarBloque(t, paso.foco)?.pagina.id ?? (t.paginas.some((p) => p.id === paso.pagina) ? paso.pagina : null) ?? t.paginas[0]?.id ?? "";
  const pedido = paso.maqueta === "comparacion" && paso.comparar !== "graficos" ? filtrosDelLado(paso.filtro, paso.filtro_b) : paso.filtro;
  const declarados = pedido.filter((f) => t.cortes.variables.includes(f.variable));
  return { pagina, filtro: declarados.slice(0, t.cortes.cruzar_dos ? 2 : 1) };
}
