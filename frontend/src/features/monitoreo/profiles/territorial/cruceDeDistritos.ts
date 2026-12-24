import { paraBuscar } from "../../../../lib/busqueda";

/**
 * El veredicto del cruce de distritos entre Hojas de Ruta y Kobo.
 *
 * Vivía inline en el JSX de `TerritorialSourceConsole` y decía:
 *
 * ```
 * alignedDistricts.length >= routeDistrictTotal ? "Hojas de Ruta y Kobo coinciden" : …
 * ```
 *
 * **`0 >= 0` es `true`.** Sin un solo distrito cargado, la tarjeta enseñaba
 * «0 de 0», declaraba que las dos fuentes coinciden y se pintaba `ready`
 * —verde—. No es que cuadren: es que no hay nada que cruzar.
 *
 * El porcentaje de esa misma pantalla (`districtCrossPct`) protegía el cero
 * desde siempre con un ternario; el veredicto y el tono, que es lo que se lee
 * de un vistazo, no. Mismo patrón que `32a4234e` en telefónico: el precedente
 * aplicado en un sitio y no en el vecino.
 *
 * Sale del componente para poder comprobarse: la decisión es de tres ramas y
 * estaba enterrada en una línea de JSX de un archivo de 1 800 líneas.
 */
export type VeredictoDeDistritos = {
  valor: string;
  pista: string;
  tono: "ready" | "warning";
};

export function cruceDeDistritos(alineados: number, total: number, fmt: (n: number) => string): VeredictoDeDistritos {
  if (total <= 0) {
    return {
      valor: "Sin distritos",
      pista: "Todavía no hay distritos que cruzar entre Hojas de ruta y la plataforma",
      tono: "warning",
    };
  }
  const cuadran = alineados >= total;
  return {
    valor: `${fmt(alineados)} de ${fmt(total)}`,
    pista: cuadran ? "Hojas de ruta y la plataforma coinciden" : "Revisar cobertura territorial",
    tono: cuadran ? "ready" : "warning",
  };
}

export type DistritoDelEstudio = { kobo_code: string; kobo_label: string; ubigeo: string; distrito: string };

/**
 * Los distritos que se cruzan con la plataforma: los que el estudio declara o, sin declarar, los de su muestra. Sin
 * ninguno de los dos no hay distritos, y el veredicto lo dice.
 */
export function distritosDelEstudio(
  declarados: readonly DistritoDelEstudio[],
  delAvance: readonly { ubigeo?: string | null; distrito?: string | null }[] | null | undefined,
): DistritoDelEstudio[] {
  if (declarados.length) return [...declarados];
  return (delAvance ?? []).flatMap(({ ubigeo, distrito }) =>
    distrito ? [{ kobo_code: ubigeo || distrito, kobo_label: distrito, ubigeo: ubigeo ?? "", distrito }] : []);
}

/** Por código o ubigeo y, si el formulario usa otro código, por su nombre sin tildes ni mayúsculas. */
export function esElMismoDistrito(fila: DistritoDelEstudio, opcion: { name: string; label?: string | null }): boolean {
  if (opcion.name === fila.kobo_code || (fila.ubigeo !== "" && opcion.name === fila.ubigeo)) return true;
  const rotulo = paraBuscar(opcion.label ?? "").trim();
  return rotulo !== "" && (rotulo === paraBuscar(fila.kobo_label).trim() || rotulo === paraBuscar(fila.distrito).trim());
}
