import type { CalcMuestraComponente } from "../../../api/calcMuestra";

/** Lo que decide el resultado de un componente, sin importar el orden de las claves. */
function huella(comp: CalcMuestraComponente): string {
  const { tecnica, marco, parametros, meta, inferencia_acreditacion } = comp;
  return JSON.stringify({ tecnica, marco, parametros, meta, inferencia_acreditacion }, (_clave, valor: unknown) =>
    valor && typeof valor === "object" && !Array.isArray(valor)
      ? Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b)))
      : valor);
}

export type MemoriaDeResultados = Map<string, { huella: string; resultado: CalcMuestraComponente["resultado"] }>;

/**
 * Un cambio en el marco o en la meta retira el resultado, porque ya no
 * corresponde. Si los datos vuelven a ser los del último cálculo, el resultado
 * también vuelve, sin calcular otra vez.
 */
export function conResultadoAnterior(
  memoria: MemoriaDeResultados,
  antes: CalcMuestraComponente,
  despues: CalcMuestraComponente,
): CalcMuestraComponente {
  if (antes.resultado) memoria.set(antes.id, { huella: huella(antes), resultado: antes.resultado });
  if (despues.resultado) return despues;
  const guardado = memoria.get(despues.id);
  return guardado && guardado.huella === huella(despues) ? { ...despues, resultado: guardado.resultado } : despues;
}
