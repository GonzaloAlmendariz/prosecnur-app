/**
 * El territorio con que se dibujan los mapas cuando el tablero no declaró uno: la pregunta de lugar del estudio, que se
 * marca una vez en Formularios o en Procesamiento (`GET /api/territorio/estudio`). Es la misma regla que aplica el motor
 * (`.tablero_territorio_del_estudio` en `api/R/dashboard_tablero_geo_estudio.R`): una sola pregunta de lugar con algún
 * ubigeo. Con dos o más, el tablero sigue pidiendo que se elija en Datos, Territorio.
 *
 * La usan el lienzo de Diseño, la Vista previa y Recorridos, por medio de `useGeoDelTablero`.
 */

import { useEffect, useMemo, useState } from "react";
import { apiTerritorioDelEstudio, type TerritorioDelEstudio } from "../../../../api/territorio";
import { fuenteDeBase } from "../modelo/bases";
import type { Territorio } from "../modelo/tipos";
import { useTableroStore } from "./useTableroStore";

/**
 * El territorio que sale de las preguntas de lugar del estudio, o `null` si no hay una sola con ubigeos. Con
 * `disponibles`, solo cuentan las preguntas que la base trae como columna, como en el motor.
 */
export function territorioDeLugares(estudio: Pick<TerritorioDelEstudio, "lugares"> | null | undefined, disponibles?: ReadonlySet<string> | null): Territorio | null {
  const conUbigeo = (estudio?.lugares ?? []).filter((l) => (!disponibles || disponibles.has(l.variable)) && l.opciones.some((o) => !!o.ubigeo));
  if (conUbigeo.length !== 1) return null;
  const l = conUbigeo[0];
  return {
    variable: l.variable,
    nivel: l.nivel,
    ambitos: l.opciones.flatMap((o) => (o.ubigeo ? [{ codigo: o.codigo, ubigeo: o.ubigeo }] : [])),
  };
}

const leidos = new Map<string, Promise<TerritorioDelEstudio | null>>();

/**
 * Lee una vez por base las preguntas de lugar del estudio. Un error se lee como "sin lugares" y no se guarda. Al salir
 * del Dashboard se olvida (`TableroModulo`): los lugares se marcan en Formularios o en Procesamiento.
 */
export function pedirTerritorioDelEstudio(base: string | null): Promise<TerritorioDelEstudio | null> {
  const clave = base ?? "";
  const ya = leidos.get(clave);
  if (ya) return ya;
  const p = apiTerritorioDelEstudio(clave).catch(() => {
    leidos.delete(clave);
    return null;
  });
  leidos.set(clave, p);
  return p;
}

/** Olvida lo leído (otro proyecto, otra sesión o un lugar marcado de nuevo). */
export function olvidarTerritorioDelEstudio(): void {
  leidos.clear();
}

/**
 * El territorio guardado del tablero o, sin él y si `hace_falta`, el del estudio. `undefined` mientras se lee.
 */
export function useTerritorioEfectivo(territorio: Territorio | null | undefined, base: string | null, haceFalta: boolean): Territorio | null | undefined {
  const pedir = !territorio && haceFalta;
  const clave = pedir ? base ?? "" : null;
  const fuente = useTableroStore((s) => s.fuente);
  const variables = (base ? fuenteDeBase(fuente, base) : fuente)?.variables;
  const disponibles = useMemo(() => (variables ? new Set(variables.map((v) => v.variable)) : null), [variables]);
  const [leido, setLeido] = useState<{ clave: string; estudio: TerritorioDelEstudio | null } | null>(null);
  useEffect(() => {
    if (clave === null) return undefined;
    let vigente = true;
    void pedirTerritorioDelEstudio(clave || null).then((estudio) => {
      if (vigente) setLeido({ clave, estudio });
    });
    return () => {
      vigente = false;
    };
  }, [clave]);
  const delEstudio = useMemo(() => (leido ? territorioDeLugares(leido.estudio, disponibles) : null), [leido, disponibles]);
  if (territorio) return territorio;
  if (clave === null) return null;
  return leido && leido.clave === clave ? delEstudio : undefined;
}
