import type { TerritorialDistrictProgress } from "../../../../../api/client";

const numero = (valor: unknown): number | null => {
  if (valor == null || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
};

/**
 * Las encuestas de un distrito que cuentan para su meta. Con envío por cuotas son las que cierran una celda, hasta la
 * cuota de cada celda: así cuentan + faltan = meta, la misma cifra de la barra, de Resumen y de Faltante. El motor las
 * publica en `cuentan`; un corte anterior no trae la clave y sale de la meta menos la brecha de la unidad. Sin cuotas,
 * o si la cuota se mide en una sede de varios distritos, son las válidas.
 */
export function cuentanDelDistrito(fila: Pick<TerritorialDistrictProgress, "validas"> & Partial<TerritorialDistrictProgress>): number {
  const validas = Math.max(0, Math.round(numero(fila.validas) ?? 0));
  const cuentan = numero(fila.cuentan);
  if (cuentan != null) return Math.max(0, Math.round(cuentan));
  const meta = numero(fila.meta);
  const brecha = numero(fila.brecha);
  if (!fila.falta_en || meta == null || brecha == null) return validas;
  return Math.min(validas, Math.max(0, Math.round(meta - brecha)));
}
