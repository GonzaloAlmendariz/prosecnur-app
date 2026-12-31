// Códigos que cambiaron después de aplicarlos: lo que tiene la base codificada y lo que hay en Codificar.
import { apiFetch, handle, headers } from "./core";

export type CodigoCambiado = {
  codigo: string;
  etiqueta: string;
  /** La etiqueta con que se aplicó, si es otra. */
  etiquetaEnLaBase: string;
  enLaBase: number;
  enCodificar: number;
};

export type PreguntaCambiada = {
  parent: string;
  etiqueta: string;
  numerica: boolean;
  codigos: CodigoCambiado[];
  /** Respuestas que ningún código recoge. `null` si la pregunta no estaba o ya no está codificada. */
  sinCodigoEnLaBase: number | null;
  sinCodigoEnCodificar: number | null;
};

export type CambiosDeCodigos = { aplicadosEn: string | null; preguntas: PreguntaCambiada[] };

const registro = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const entero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Lo que trae el plan de Aplicar en `cambios_de_codigos`. R entrega `{}` donde no hay dato. */
export function normalizarCambiosDeCodigos(crudo: unknown): CambiosDeCodigos {
  const raiz = registro(crudo);
  const preguntas = Array.isArray(raiz.preguntas) ? raiz.preguntas.map(registro) : [];
  return {
    aplicadosEn: texto(raiz.aplicados_en) || null,
    preguntas: preguntas.map((p) => ({
      parent: texto(p.parent),
      etiqueta: texto(p.parent_label) || texto(p.parent),
      numerica: p.numerica === true,
      codigos: (Array.isArray(p.codigos) ? p.codigos.map(registro) : []).map((c) => ({
        codigo: String(c.codigo ?? ""),
        etiqueta: texto(c.etiqueta),
        etiquetaEnLaBase: texto(c.etiqueta_en_la_base),
        enLaBase: entero(c.en_la_base) ?? 0,
        enCodificar: entero(c.en_codificar) ?? 0,
      })),
      sinCodigoEnLaBase: entero(p.sin_codigo_en_la_base),
      sinCodigoEnCodificar: entero(p.sin_codigo_en_codificar),
    })),
  };
}

/** Devuelve a Codificar los códigos con que se generó la base codificada. */
export async function apiCodifRestaurarAplicados(): Promise<void> {
  await handle(await apiFetch("/api/codificacion/restaurar-codigos", { method: "POST", headers: headers() }));
}
