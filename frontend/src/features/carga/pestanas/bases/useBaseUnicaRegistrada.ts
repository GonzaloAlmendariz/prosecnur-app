// Con una base, la página no lee el estudio (solo lo hace con varias). Bases sí
// lo necesita para que la tarjeta diga de dónde viene la base y cuántas
// respuestas trae al reabrir el proyecto, cuando ya no queda la vista previa de
// la subida. La lectura publica su estado: "leyendo" y "error" no son "no hay
// registro" (C-01), y la marca de readiness de Carga espera a que termine.

import { useCallback, useEffect, useState } from "react";
import { apiEstudioGet, type EstudioBase } from "../../../../api/estudio";
import { NOMBRE_BASE_UNICA, type LecturaDeRegistro } from "./basesModel";

export type LecturaDeBaseUnica = "inactiva" | LecturaDeRegistro;

export type BaseUnicaRegistrada = {
  /** La base del estudio; se conserva la anterior mientras se vuelve a leer. */
  base: EstudioBase | null;
  lectura: LecturaDeBaseUnica;
  /** El mensaje del fallo, solo con `lectura = "error"`. */
  error: string;
  reintentar: () => void;
};

export function baseUnicaDelEstudio(bases: Record<string, EstudioBase> | null | undefined): EstudioBase | null {
  const todas = Object.values(bases ?? {});
  return bases?.[NOMBRE_BASE_UNICA] ?? (todas.length === 1 ? todas[0] : null);
}

export function useBaseUnicaRegistrada(activo: boolean, firma: string): BaseUnicaRegistrada {
  const [base, setBase] = useState<EstudioBase | null>(null);
  const [lectura, setLectura] = useState<LecturaDeBaseUnica>(activo ? "leyendo" : "inactiva");
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!activo) {
      setBase(null);
      setLectura("inactiva");
      setError("");
      return;
    }
    let vigente = true;
    setLectura("leyendo");
    setError("");
    apiEstudioGet()
      .then((estudio) => {
        if (!vigente) return;
        setBase(baseUnicaDelEstudio(estudio.bases));
        setLectura("lista");
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        setBase(null);
        setError(e instanceof Error ? e.message : "");
        setLectura("error");
      });
    return () => {
      vigente = false;
    };
  }, [activo, firma, intento]);
  const reintentar = useCallback(() => setIntento((n) => n + 1), []);
  return { base, lectura, error, reintentar };
}
