// Los indicadores de una base, para elegirlos en una lámina (F3.2 de la reforma de indicadores, ADR 0153 §5). Lee el
// mismo documento que la pestaña Indicadores de Analítica y guarda una copia por base durante 30 segundos: abrir el
// selector diez veces seguidas no pide diez veces el documento, y un indicador creado en Analítica aparece al volver.

import { useEffect, useState } from "react";
import { apiIndicadoresLeer, mensajeDeError, type TipoIndicador } from "../../api/indicadores";

export type IndicadorDeLamina = {
  id: string;
  nombre: string;
  tipo: TipoIndicador;
  unidad: string;
};

export type EstadoIndicadores =
  | { fase: "inactivo" }
  | { fase: "cargando" }
  | { fase: "error"; mensaje: string }
  | { fase: "lista"; indicadores: IndicadorDeLamina[] };

const VIGENCIA_MS = 30_000;
const copias = new Map<string, { p: Promise<IndicadorDeLamina[]>; desde: number }>();

/** Los indicadores de `base`, con la misma copia de 30 segundos que el hook. */
export function leerIndicadoresDeBase(base: string): Promise<IndicadorDeLamina[]> {
  const copia = copias.get(base);
  let p = copia && Date.now() - copia.desde < VIGENCIA_MS ? copia.p : null;
  if (!p) {
    p = apiIndicadoresLeer(base).then((doc) => doc.indicadores.map((i) => ({
      id: i.id, nombre: i.nombreCorto || i.nombre || i.id, tipo: i.tipo, unidad: i.unidad,
    })));
    // Un error no se guarda: el siguiente intento vuelve a pedir.
    p.catch(() => copias.delete(base));
    copias.set(base, { p, desde: Date.now() });
  }
  return p;
}

/** Indicadores de `base`; con `activo` en falso no pide nada. */
export function useIndicadoresDeBase(base: string | null, activo: boolean): EstadoIndicadores {
  const [estado, setEstado] = useState<EstadoIndicadores>({ fase: "inactivo" });
  useEffect(() => {
    if (!activo || !base) {
      setEstado({ fase: "inactivo" });
      return;
    }
    let vivo = true;
    setEstado({ fase: "cargando" });
    leerIndicadoresDeBase(base).then(
      (indicadores) => { if (vivo) setEstado({ fase: "lista", indicadores }); },
      (e: unknown) => { if (vivo) setEstado({ fase: "error", mensaje: mensajeDeError(e) }); },
    );
    return () => { vivo = false; };
  }, [base, activo]);
  return estado;
}
