/**
 * Resultados de los bloques de una página (plan de construcción, sección 3.5).
 *
 * Ninguna cifra se calcula aquí: se piden a R. Un bloque cuya consulta ya está
 * guardada tal cual se pide por su id (`bloques[]`), que R resuelve con su caché
 * y solo con los filtros que el tablero declara. Uno nuevo o con la consulta
 * cambiada todavía no existe en R y va como consulta suelta (`consultas{}`).
 *
 * Cada bloque pide su propio corte (`corteDelBloque`, `modelo/corteDeBloque.ts`): un
 * bloque con `consulta.cortes = false`, o uno cuya propia pregunta es la del filtro,
 * pide el total y marca la categoría elegida; R no quita esa variable del corte por
 * su cuenta. Solo viajan los filtros del lector que el bloque aplica: los fijos de
 * página y de bloque los suma R desde la etapa E3. Los bloques con el mismo corte
 * van en un solo pedido.
 *
 * La caché de aquí es por revisión guardada, bloque y corte: cambiar de página y
 * volver no vuelve a pedir nada, y guardar invalida lo de la revisión vieja porque
 * la clave cambia. La parte que decide (qué pedir y por dónde) es pura y la prueba
 * `useResultados.test.ts`.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { apiTableroResolver, type PedidoResolver } from "../../../../api/dashboardTablero";
import type { CargaDeBloque, FiltroActivo } from "../modelo/contratoVista";
import { claveDeCorte, corteDelBloque } from "../modelo/corteDeBloque";
import type { Consulta, Filtro, Pagina, RespuestaResolver, Resultado, Tablero, Territorio } from "../modelo/tipos";
import { causaEnLlano, type CausaDeError } from "./causaDeError";
import { resolverConTope } from "./resolverConTope";

/** Qué pedir para una página: por id lo guardado tal cual, como consulta suelta lo demás. */
export type PedidoDePagina = {
  bloques: string[];
  consultas: Record<string, Consulta>;
  /**
   * Fichas técnicas que todavía no están guardadas (contrato E4, 10.1): no tienen consulta y R las arma
   * con `{ficha: true}`. Una ficha guardada va por su id en `bloques`, como cualquier bloque. Solo
   * aparece cuando hay alguna.
   */
  fichas?: string[];
};

const esFicha = (b: { tipo: string; consulta: Consulta | null }) => b.tipo === "ficha_tecnica" && b.consulta === null;

function mismaConsulta(a: Consulta, b: Consulta | null | undefined): boolean {
  return b !== null && b !== undefined && JSON.stringify(a) === JSON.stringify(b);
}

export function pedidoDePagina(pagina: Pagina, guardado: Tablero | null): PedidoDePagina {
  const guardados = new Map<string, Consulta | null>();
  const fichasGuardadas = new Set<string>();
  for (const p of guardado?.paginas ?? []) {
    for (const b of p.bloques) {
      guardados.set(b.id, b.consulta);
      if (esFicha(b)) fichasGuardadas.add(b.id);
    }
  }
  const salida: PedidoDePagina = { bloques: [], consultas: {} };
  for (const b of pagina.bloques) {
    if (esFicha(b)) {
      if (fichasGuardadas.has(b.id)) salida.bloques.push(b.id);
      else salida.fichas = [...(salida.fichas ?? []), b.id];
      continue;
    }
    if (!b.consulta) continue;
    if (mismaConsulta(b.consulta, guardados.get(b.id))) salida.bloques.push(b.id);
    else salida.consultas[b.id] = b.consulta;
  }
  return salida;
}

/**
 * El corte que pide cada bloque con consulta: los filtros del lector que aplica, sin
 * los fijos (R los suma desde la etapa E3) y sin los que caen sobre su propia pregunta.
 */
export function cortesDePagina(
  pagina: Pagina,
  filtro: FiltroActivo,
  territorio: Territorio | null = null,
  /** Filtro del lector propio de un bloque: el de un clic que lo filtra (`lector/publicado/Resaltado.ts`, E5). */
  filtroPorBloque: Readonly<Record<string, FiltroActivo>> = {},
): Record<string, Filtro[]> {
  const salida: Record<string, Filtro[]> = {};
  for (const b of pagina.bloques) {
    if (!b.consulta) continue;
    const corte = corteDelBloque(b, pagina, filtroPorBloque[b.id] ?? filtro, territorio);
    const fijos = new Set(corte.fijos.map((f) => f.variable));
    salida[b.id] = corte.aplica.filter((f) => !fijos.has(f.variable));
  }
  return salida;
}

/** Clave de caché de un bloque: lo guardado por revisión; lo suelto por su consulta. Con su corte. */
export function claveDeResultado(bloque: string, pedido: PedidoDePagina, revision: number, corte: readonly Filtro[]): string {
  const deCorte = claveDeCorte(corte);
  // La ficha sin guardar describe el estudio entero: no depende del bloque, de la revisión ni del filtro.
  if (pedido.fichas?.includes(bloque)) return "f|ficha";
  if (pedido.bloques.includes(bloque)) return `b|${revision}|${bloque}|${deCorte}`;
  return `c|${bloque}|${JSON.stringify(pedido.consultas[bloque] ?? null)}|${deCorte}`;
}

/**
 * Lo que falta en la caché, listo para mandar a R: un pedido por corte. Vacío si no
 * hay nada que pedir (sin bloques ni consultas R resolvería TODO el documento).
 */
export function loQueFalta(
  pedido: PedidoDePagina,
  revision: number,
  cortes: Readonly<Record<string, readonly Filtro[]>>,
  enCache: (clave: string) => boolean,
): PedidoResolver[] {
  const grupos = new Map<string, { corte: Filtro[]; bloques: string[]; consultas: Record<string, Consulta> }>();
  const grupo = (id: string) => {
    const corte = [...(cortes[id] ?? [])];
    const clave = claveDeCorte(corte);
    let g = grupos.get(clave);
    if (!g) {
      g = { corte, bloques: [], consultas: {} };
      grupos.set(clave, g);
    }
    return g;
  };
  for (const id of pedido.bloques) {
    if (!enCache(claveDeResultado(id, pedido, revision, cortes[id] ?? []))) grupo(id).bloques.push(id);
  }
  for (const [id, consulta] of Object.entries(pedido.consultas)) {
    if (!enCache(claveDeResultado(id, pedido, revision, cortes[id] ?? []))) grupo(id).consultas[id] = consulta;
  }
  const fichas = (pedido.fichas ?? []).some((id) => !enCache(claveDeResultado(id, pedido, revision, [])));
  return [...grupos.values()].map((g): PedidoResolver => ({
    ...(g.bloques.length ? { bloques: g.bloques } : {}),
    ...(Object.keys(g.consultas).length ? { consultas: g.consultas } : {}),
    ...(g.corte.length ? { corte: g.corte } : {}),
  })).concat(fichas ? [{ ficha: true }] : []);
}

/** Resultados de la respuesta de R por id de bloque, vengan por `bloques` o por `consultas`. */
export function resultadosDeRespuesta(respuesta: RespuestaResolver): Record<string, Resultado | null> {
  return { ...respuesta.resultados, ...respuesta.consultas };
}

const CACHE = new Map<string, Resultado | null>();
const TOPE_CACHE = 400;

function guardarEnCache(clave: string, resultado: Resultado | null): void {
  CACHE.set(clave, resultado);
  if (CACHE.size > TOPE_CACHE) {
    const vieja = CACHE.keys().next().value;
    if (vieja !== undefined) CACHE.delete(vieja);
  }
}

/** Otro proyecto: lo resuelto antes no vale. */
export function olvidarResultados(): void {
  CACHE.clear();
}


export type ResultadosDePagina = {
  /** Estado de cada bloque con consulta y de la Ficha técnica. Un bloque sin cifras (texto, imagen) no aparece. */
  cargas: Record<string, CargaDeBloque>;
  /**
   * Falta alguna cifra del pedido vigente. Va aparte de `cargas` porque un bloque
   * sigue mostrando la cifra del filtro anterior mientras llega la nueva: la
   * readiness de la vista se decide con esto, no con lo que se ve.
   */
  calculando: boolean;
};

const SIN_FILTRO_POR_BLOQUE: Readonly<Record<string, FiltroActivo>> = {};

/** Cifras de los bloques de la página, pedidas a R. */
export function useResultados(
  pagina: Pagina | null,
  guardado: Tablero | null,
  filtro: FiltroActivo,
  territorio: Territorio | null = null,
  resolver: (pedido: PedidoResolver) => Promise<RespuestaResolver> = apiTableroResolver,
  /** Nombre de una pregunta para el lector (el aviso de un bloque pedido sin el segundo filtro lo usa). */
  rotulo: (variable: string) => string = (v) => v,
  /** Filtro propio de los bloques que un clic filtra (E5). Memorizado por quien llama. */
  filtroPorBloque: Readonly<Record<string, FiltroActivo>> = SIN_FILTRO_POR_BLOQUE,
): ResultadosDePagina {
  const rotuloRef = useRef(rotulo);
  rotuloRef.current = rotulo;
  const revision = guardado?.revision ?? 0;
  const pedido = useMemo(() => (pagina ? pedidoDePagina(pagina, guardado) : null), [pagina, guardado]);
  const cortes = useMemo(
    () => (pagina ? cortesDePagina(pagina, filtro, territorio, filtroPorBloque) : {}),
    [pagina, filtro, territorio, filtroPorBloque],
  );
  const [version, setVersion] = useState(0);
  const [errores, setErrores] = useState<Record<string, CausaDeError>>({});
  // Lo último que se mostró de cada bloque: mientras llega la cifra de otro filtro se
  // sigue viendo la anterior, en vez de pasar por la espera en cada cambio.
  const anteriores = useRef<Record<string, CargaDeBloque>>({});

  useEffect(() => {
    if (!pedido) return;
    const pedidos = loQueFalta(pedido, revision, cortes, (c) => CACHE.has(c));
    setErrores({});
    if (!pedidos.length) return;
    let vigente = true;
    for (const falta of pedidos) {
      if (falta.ficha) {
        // La Ficha técnica sin guardar: R manda solo el objeto `ficha`, que vale para todas las de la página.
        resolver(falta)
          .then((r) => {
            guardarEnCache("f|ficha", r.ficha ?? null);
            if (vigente) setVersion((v) => v + 1);
          })
          .catch((error: unknown) => {
            if (!vigente) return;
            const causa = causaEnLlano(error, rotuloRef.current);
            setErrores((previos) => ({ ...previos, ...Object.fromEntries((pedido.fichas ?? []).map((id) => [id, causa])) }));
          });
        continue;
      }
      // Un E_TABLERO_CORTE no rompe la página: el bloque que pasa el tope va sin el segundo filtro (resolverConTope).
      resolverConTope(resolver, falta, (v) => rotuloRef.current(v))
        .then(({ resultados, errores: fallidos }) => {
          for (const [id, resultado] of Object.entries(resultados)) {
            guardarEnCache(claveDeResultado(id, pedido, revision, cortes[id] ?? []), resultado);
          }
          if (!vigente) return;
          if (Object.keys(fallidos).length) {
            const causas = Object.fromEntries(Object.entries(fallidos).map(([id, e]) => [id, causaEnLlano(e, rotuloRef.current)]));
            setErrores((previos) => ({ ...previos, ...causas }));
          }
          setVersion((v) => v + 1);
        })
        .catch((error: unknown) => {
          if (!vigente) return;
          const causa = causaEnLlano(error, rotuloRef.current);
          const ids = [...(falta.bloques ?? []), ...Object.keys(falta.consultas ?? {})];
          setErrores((previos) => ({ ...previos, ...Object.fromEntries(ids.map((id) => [id, causa])) }));
        });
    }
    return () => {
      vigente = false;
    };
  }, [pedido, revision, cortes, resolver]);

  return useMemo(() => {
    const salida: Record<string, CargaDeBloque> = {};
    let calculando = false;
    // `version` sube cuando llega una respuesta: la caché es un Map fuera de React.
    if (!pedido || !pagina || version < 0) return { cargas: salida, calculando };
    for (const b of pagina.bloques) {
      if (!b.consulta && !esFicha(b)) continue;
      const c = claveDeResultado(b.id, pedido, revision, cortes[b.id] ?? []);
      const previa = anteriores.current[b.id];
      const causa = errores[b.id];
      if (causa) salida[b.id] = { estado: "error", mensaje: causa.mensaje, ...(causa.enlace ? { enlace: causa.enlace } : {}) };
      else if (CACHE.has(c)) salida[b.id] = { estado: "listo", resultado: CACHE.get(c) ?? null };
      else {
        calculando = true;
        salida[b.id] = previa?.estado === "listo" ? previa : { estado: "cargando" };
      }
    }
    anteriores.current = salida;
    return { cargas: salida, calculando };
  }, [pedido, pagina, revision, cortes, errores, version]);
}
