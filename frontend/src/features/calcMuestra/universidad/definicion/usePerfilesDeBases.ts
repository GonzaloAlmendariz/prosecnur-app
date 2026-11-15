/**
 * Perfil de las hojas declaradas que traen columnas mapeadas, con explorar-base:
 * una petición por hoja, abortada si cambia el plan o el componente se
 * desmonta. Lo comparten el Inventario de valores (Consistencia) y las
 * tarjetas de Variables, para que las dos superficies lean lo mismo.
 */
import { useEffect, useState } from "react";
import {
  apiCalcMuestraExplorarBase,
  type ExploradorBasePerfil,
} from "../../../../api/calcMuestraExploradorBase";
import type { PeticionInventario, PlanInventarioValores } from "../marco/inventarioUnicosModel";

export type PerfilesDeBases = {
  perfiles: Record<string, ExploradorBasePerfil>;
  cargando: boolean;
  error: string | null;
};

export function usePerfilesDeBases(
  plan: PlanInventarioValores,
  opciones: { top: number; unidad?: "filas" | "estudiantes" },
): PerfilesDeBases {
  // Las peticiones viajan como texto: el plan cambia de identidad en cada
  // render y el efecto solo debe relanzarse si cambia lo que se pide.
  const peticionesJson = JSON.stringify(plan.peticiones);
  const { top, unidad } = opciones;
  const [perfiles, setPerfiles] = useState<Record<string, ExploradorBasePerfil>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(() => plan.peticiones.length > 0);

  useEffect(() => {
    const peticiones = JSON.parse(peticionesJson) as PeticionInventario[];
    if (!peticiones.length) {
      setPerfiles({});
      setError(null);
      setCargando(false);
      return;
    }
    const control = new AbortController();
    setCargando(true);
    setError(null);
    Promise.all(
      peticiones.map((peticion) =>
        apiCalcMuestraExplorarBase(
          { file_id: peticion.fileId, sheet: peticion.sheet, top, ...(unidad ? { unidad } : {}) },
          { signal: control.signal },
        ).then((perfil) => [peticion.clave, perfil] as const),
      ),
    )
      .then((pares) => {
        setPerfiles(Object.fromEntries(pares));
        setCargando(false);
      })
      .catch((e: unknown) => {
        if (control.signal.aborted) return;
        setPerfiles({});
        setCargando(false);
        setError(e instanceof Error ? e.message : "No se pudo leer la base declarada.");
      });
    return () => control.abort();
  }, [peticionesJson, top, unidad]);

  return { perfiles, cargando, error };
}
