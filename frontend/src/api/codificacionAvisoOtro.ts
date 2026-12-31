// El enlace de una múltiple con su opción "Otros" que el motor corrigió, o que pide revisar, en un proyecto
// guardado con la regla anterior (api/R/codificacion_opcion_otro.R). Dura hasta que se elija una opción.

export type AvisoOtro = {
  /** `corregido`: el texto pasó de la opción `antes` a `ahora`. `por_revisar`: sigue en `antes`, que no parece "Otros". */
  tipo: "corregido" | "por_revisar";
  antes: string;
  ahora: string;
};

const texto = (v: unknown): string => {
  const x: unknown = Array.isArray(v) ? v[0] : v;
  return typeof x === "string" ? x : "";
};

/** Lee el aviso a la defensiva: sin aviso, R entrega `null` o `{}`. */
export function leerAvisoOtro(v: unknown): AvisoOtro | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const tipo = texto(o.tipo);
  if (tipo !== "corregido" && tipo !== "por_revisar") return null;
  return { tipo, antes: texto(o.antes), ahora: texto(o.ahora) };
}
