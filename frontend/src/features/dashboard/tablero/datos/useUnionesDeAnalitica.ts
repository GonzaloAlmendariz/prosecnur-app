/**
 * Uniones de opciones y "Otras respuestas" que declara Analítica › Categorías (`uniones_opciones` de su configuración, por
 * lista de opciones). El tablero ya recibe las frecuencias con ellas aplicadas (`.analitica_frecuencias_args_fn` en R);
 * Datos > Agrupaciones solo las muestra y lleva a Analítica para cambiarlas (I3).
 *
 * La configuración de Analítica es opaca en la API (`apiAnaliticaConfigGet`): aquí se lee solo esta clave, con un
 * normalizador defensivo, para no depender del esquema completo del store de Analítica.
 */

import { useEffect, useState } from "react";

import { apiAnaliticaConfigGet, apiAnaliticaDataReview } from "../../../../api/analitica";

export type UnidadDeOtras = "porcentaje" | "casos";

export type UnionesDeUnaLista = {
  uniones: { etiqueta: string; codigos: string[] }[];
  otras: { activo: boolean; umbral: number; unidad: UnidadDeOtras };
};

export type UnionesDeAnalitica =
  | { estado: "cargando" }
  | { estado: "listo"; listas: Record<string, UnionesDeUnaLista>; etiquetas: Record<string, Record<string, string>> }
  | { estado: "error"; mensaje: string };

const comoObjeto = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

/** Lee `uniones_opciones` de una configuración de Analítica; deja fuera las listas sin nada declarado. */
export function unionesDeLaConfig(config: unknown): Record<string, UnionesDeUnaLista> {
  const crudas = comoObjeto(comoObjeto(config).uniones_opciones);
  const listas: Record<string, UnionesDeUnaLista> = {};
  for (const [lista, valor] of Object.entries(crudas)) {
    const d = comoObjeto(valor);
    const uniones = (Array.isArray(d.uniones) ? d.uniones : [])
      .map((u) => comoObjeto(u))
      .map((u) => ({ etiqueta: String(u.etiqueta ?? "").trim(), codigos: (Array.isArray(u.codigos) ? u.codigos : []).map(String) }))
      .filter((u) => u.etiqueta && u.codigos.length > 1);
    const o = comoObjeto(d.otras);
    const umbral = Number(o.umbral);
    const otras = { activo: o.activo === true && Number.isFinite(umbral) && umbral > 0, umbral: Number.isFinite(umbral) ? umbral : 0, unidad: o.unidad === "casos" ? "casos" : "porcentaje" } as const;
    if (uniones.length || otras.activo) listas[lista] = { uniones, otras };
  }
  return listas;
}

/** Etiquetas del formulario, por pregunta y código. Sin respuesta del motor, ninguna: la pantalla dice cuántas opciones une. */
async function etiquetasDelFormulario(): Promise<Record<string, Record<string, string>>> {
  try {
    const { variables } = await apiAnaliticaDataReview();
    return Object.fromEntries(variables.map((v) => [v.name, Object.fromEntries((v.opciones ?? []).map((o) => [String(o.code), o.label]))]));
  } catch {
    return {};
  }
}

/** Con `activo` en falso no pide nada: solo la pestaña Agrupaciones las necesita. */
export function useUnionesDeAnalitica(activo = true): UnionesDeAnalitica {
  const [estado, setEstado] = useState<UnionesDeAnalitica>({ estado: "cargando" });
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;
    apiAnaliticaConfigGet()
      .then(async (r) => {
        const listas = unionesDeLaConfig(r.config);
        const etiquetas = Object.values(listas).some((l) => l.uniones.length) ? await etiquetasDelFormulario() : {};
        if (vivo) setEstado({ estado: "listo", listas, etiquetas });
      })
      .catch((e: unknown) => {
        if (vivo) setEstado({ estado: "error", mensaje: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      vivo = false;
    };
  }, [activo]);
  return estado;
}
