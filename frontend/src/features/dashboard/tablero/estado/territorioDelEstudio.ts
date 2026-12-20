/**
 * El territorio con que se dibujan los mapas cuando el tablero no declaró uno: la pregunta de lugar del estudio, que se
 * marca una vez en Formularios o en Procesamiento (`GET /api/territorio/estudio`). Es la misma regla que aplica el motor
 * (`.tablero_territorio_del_estudio` en `api/R/dashboard_tablero_geo_estudio.R`): una sola pregunta de lugar con algún
 * ubigeo. Con dos o más, el tablero sigue pidiendo que se elija en Datos, Territorio.
 *
 * La usan el lienzo de Diseño, la Vista previa y Recorridos, por medio de `useGeoDelTablero`.
 */

import { useEffect, useState } from "react";
import { apiTerritorioDelEstudio, type TerritorioDelEstudio } from "../../../../api/territorio";
import type { Territorio } from "../modelo/tipos";

/** El territorio que sale de las preguntas de lugar del estudio, o `null` si no hay una sola con ubigeos. */
export function territorioDeLugares(estudio: Pick<TerritorioDelEstudio, "lugares"> | null | undefined): Territorio | null {
  const conUbigeo = (estudio?.lugares ?? []).filter((l) => l.opciones.some((o) => !!o.ubigeo));
  if (conUbigeo.length !== 1) return null;
  const l = conUbigeo[0];
  return {
    variable: l.variable,
    nivel: l.nivel,
    ambitos: l.opciones.flatMap((o) => (o.ubigeo ? [{ codigo: o.codigo, ubigeo: o.ubigeo }] : [])),
  };
}

const leidos = new Map<string, Promise<Territorio | null>>();

/** Lee una vez por base el territorio del estudio. Un error se lee como "sin territorio" y no se guarda. */
export function pedirTerritorioDelEstudio(base: string | null): Promise<Territorio | null> {
  const clave = base ?? "";
  const ya = leidos.get(clave);
  if (ya) return ya;
  const p = apiTerritorioDelEstudio(clave).then(territorioDeLugares, () => {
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
  const [leido, setLeido] = useState<{ clave: string; territorio: Territorio | null } | null>(null);
  useEffect(() => {
    if (clave === null) return undefined;
    let vigente = true;
    void pedirTerritorioDelEstudio(clave || null).then((t) => {
      if (vigente) setLeido({ clave, territorio: t });
    });
    return () => {
      vigente = false;
    };
  }, [clave]);
  if (territorio) return territorio;
  if (clave === null) return null;
  return leido && leido.clave === clave ? leido.territorio : undefined;
}
