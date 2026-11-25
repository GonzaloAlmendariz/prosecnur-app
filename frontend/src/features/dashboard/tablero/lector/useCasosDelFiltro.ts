/**
 * Casos con el filtro del lector en la cabecera de la Vista previa, aunque la página no tenga un bloque de conteo
 * (QA desde el disco, 2026-11-24, defecto D1).
 *
 * Si la página trae un bloque de conteo con el corte del lector, la cifra sale de ahí (`casosDelFiltro`). Si no, se
 * pide al motor la misma consulta que publica el paquete en `indice.resumen.casos_por_estado`
 * (`.tablero_paquete_casos_del_corte`): `{medida: "conteo", variables: []}` con el corte, en la base de la página. Es
 * una cifra del motor, no una cuenta del navegador.
 *
 * Con varias bases, si el filtro no aplica a la base de la página el motor lo quita, avisa `filtro_no_aplica` y
 * publica el total: eso no es la cifra del filtro. Sin cifra, entonces, como el paquete (revisión metodológica del
 * 2026-11-24, M7); y un estado sin ningún caso en modo aviso dice 0, también como el paquete.
 *
 * Solo para la app: pide al motor por `src/api`.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { apiTableroResolver } from "../../../../api/dashboardTablero";
import type { FiltroActivo } from "../modelo/contratoVista";
import type { Consulta, RespuestaResolver } from "../modelo/tipos";
import { casosDelConteo, corteEsElFiltro, type CasosConFiltro } from "./publicado/casosDelLector";

export const CLAVE_CASOS_DEL_FILTRO = "casos_del_filtro";

/** La consulta del conteo del estudio con el corte del lector, en la base de la página si el estudio tiene varias. */
export function consultaDeCasos(base: string | null): Consulta {
  return { medida: "conteo", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: base };
}

/**
 * Los casos de la respuesta con el filtro `filtro`: `null` si la cifra no se publica, si no llegó, si el motor avisa
 * que el filtro no aplica a la base o si el corte de la respuesta no es el filtro pedido. 0 con el aviso `sin_casos`.
 */
export function casosDeLaRespuesta(r: Pick<RespuestaResolver, "consultas">, filtro: FiltroActivo): number | null {
  const resultado = r.consultas[CLAVE_CASOS_DEL_FILTRO];
  if (!resultado) return null;
  if (resultado.avisos.some((a) => a.codigo === "filtro_no_aplica") || !corteEsElFiltro(resultado, filtro)) return null;
  return casosDelConteo(resultado);
}

/**
 * Casos con `filtro` en la base `base`, con el estado del paquete (`CasosConFiltro`): `sin_filtro`, `cargando`
 * mientras llegan y `listo` con la cifra o `null` sin cifra. Si `deLaPagina` ya los trae, no se pide nada.
 * `revision` vuelve a pedir cuando el documento cambia.
 */
export function useCasosDelFiltro(filtro: FiltroActivo, base: string | null, deLaPagina: number | null, revision: number | null): CasosConFiltro {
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
        if (vigente) setLeido({ clave: llave, casos: casosDeLaRespuesta(r, corte) });
      })
      .catch(() => {
        // Sin respuesta la cabecera dice solo los casos del estudio, como antes: no inventa una cifra.
        if (vigente) setLeido({ clave: llave, casos: null });
      });
    return () => {
      vigente = false;
    };
  }, [pedir, llave]);
  if (!clave) return { estado: "sin_filtro" };
  if (deLaPagina !== null) return { estado: "listo", casos: deLaPagina };
  return leido?.clave === llave ? { estado: "listo", casos: leido.casos } : { estado: "cargando" };
}
