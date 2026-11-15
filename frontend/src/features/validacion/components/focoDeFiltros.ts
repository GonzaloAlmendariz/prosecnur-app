// A dónde va el foco en los filtros de Explorar (QA 5, H3). El control que tenía
// el foco desaparece al elegir la variable, al aplicar, al cerrar con Esc o al
// quitar un chip, y el foco caía a body: quien usa teclado volvía al inicio de
// la página. Aquí se decide el destino sin DOM; `null` es "Agregar filtro".
import { formatoConteo } from "../../../lib/formatoNumero";

/** Tras quitar un filtro: el chip siguiente, si no el anterior, y sin chips "Agregar filtro". */
export function focoTrasQuitar(activos: readonly string[], quitado: string): string | null {
  const i = activos.indexOf(quitado);
  const resto = activos.filter((nombre) => nombre !== quitado);
  if (!resto.length) return null;
  if (i < 0) return resto[0] as string;
  return (resto[i] ?? resto[i - 1]) as string;
}

/** El texto del buscador de variables del filtro: dice qué cuenta, que no son todas las de la base (QA 5, H8). */
export function buscadorDeFiltro(total: number): string {
  if (total === 1) return "Buscar la variable que se puede filtrar";
  return `Buscar entre las ${formatoConteo(total)} variables que se pueden filtrar`;
}
