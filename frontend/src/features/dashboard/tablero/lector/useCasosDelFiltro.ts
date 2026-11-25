/**
 * Casos con el filtro del lector en la cabecera de la Vista previa, aunque la página no tenga un bloque de conteo
 * (QA desde el disco, 2026-11-24, defecto D1).
 *
 * Si la página trae un bloque de conteo con el corte del lector, la cifra sale de ahí (`casosDelFiltro`). Si no, se
 * pide al motor la misma consulta que publica el paquete en `indice.resumen.casos_por_estado`
 * (`.tablero_paquete_casos_del_corte`): `{medida: "conteo", variables: []}` con el corte, en la base de la página. Es
 * una cifra del motor, no una cuenta del navegador.
 *
 * Solo para la app: pide al motor por `src/api`.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { apiTableroResolver } from "../../../../api/dashboardTablero";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { Consulta, RespuestaResolver } from "../modelo/tipos";

export const CLAVE_CASOS_DEL_FILTRO = "casos_del_filtro";

/** La consulta del conteo del estudio con el corte del lector, en la base de la página si el estudio tiene varias. */
export function consultaDeCasos(base: string | null): Consulta {
  return { medida: "conteo", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: base };
}

/** Los casos de la respuesta, o `null` si la cifra no se publica (o no llegó). */
export function casosDeLaRespuesta(r: Pick<RespuestaResolver, "consultas">): number | null {
  const resultado = r.consultas[CLAVE_CASOS_DEL_FILTRO];
  const celda = resultado?.celdas[0];
  return celda && celda.estado === "publicable" && celda.valor !== null ? celda.valor : null;
}

/**
 * Casos con `filtro` en la base `base`: `null` sin filtro, mientras llegan, si el motor no los publica o si
 * `deLaPagina` ya los trae (entonces no se pide nada). `revision` vuelve a pedir cuando el documento cambia.
 */
export function useCasosDelFiltro(filtro: FiltroActivo, base: string | null, deLaPagina: number | null, revision: number | null): number | null {
  const clave = useMemo(() => filtro.map((f) => `${f.variable}=${f.codigo}`).join("+"), [filtro]);
  const [leido, setLeido] = useState<{ clave: string; casos: number | null } | null>(null);
  const pedir = clave !== "" && deLaPagina === null;
  const llave = `${clave}#${base ?? ""}#${revision ?? ""}`;
  // `llave` resume el filtro, la base y la revisión: con los mismos no se vuelve a pedir aunque lleguen objetos nuevos.
  const vigentes = useRef({ filtro, base });
  vigentes.current = { filtro, base };
  useEffect(() => {
    if (!pedir) return undefined;
    let vigente = true;
    const { filtro: corte, base: deLaBase } = vigentes.current;
    apiTableroResolver({ consultas: { [CLAVE_CASOS_DEL_FILTRO]: consultaDeCasos(deLaBase) }, corte, errores_por_bloque: true })
      .then((r) => {
        if (vigente) setLeido({ clave: llave, casos: casosDeLaRespuesta(r) });
      })
      .catch(() => {
        // Sin respuesta la cabecera dice solo los casos del estudio, como antes: no inventa una cifra.
        if (vigente) setLeido({ clave: llave, casos: null });
      });
    return () => {
      vigente = false;
    };
  }, [pedir, llave]);
  if (!clave) return null;
  if (deLaPagina !== null) return deLaPagina;
  return leido?.clave === llave ? leido.casos : null;
}
