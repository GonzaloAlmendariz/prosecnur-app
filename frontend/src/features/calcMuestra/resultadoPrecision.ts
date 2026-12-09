import type { CalcMuestraNaturaleza } from "../../api/client";
import { fmtPct, fmtPp } from "./sharedCore";

type ResultadoPrecisionInput = {
  naturaleza: CalcMuestraNaturaleza;
  precisionAlcanzada: unknown;
  coberturaObjetivo: unknown;
  /** Margen relativo a una media: se lee en %, no en puntos porcentuales. */
  relativa?: boolean;
};

export type ResultadoPrecisionPresentation = {
  value: string;
  note: string | null;
};

function finiteNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function presentResultadoPrecision({
  naturaleza,
  precisionAlcanzada,
  coberturaObjetivo,
  relativa = false,
}: ResultadoPrecisionInput): ResultadoPrecisionPresentation {
  if (naturaleza === "no_prob") {
    return {
      value: "—",
      note: "No aplica (componente no probabilístico)",
    };
  }

  const precision = finiteNumber(precisionAlcanzada);
  const value = naturaleza === "prob"
    ? precision
    : precision ?? finiteNumber(coberturaObjetivo);

  return {
    value: value == null ? "—" : precision != null && !relativa ? fmtPp(value) : fmtPct(value),
    note: null,
  };
}
