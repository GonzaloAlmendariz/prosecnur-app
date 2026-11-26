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
 * van en un solo pedido. La excepción es la consulta suelta: el motor no conoce su
 * página, así que el fijo de la página viaja en su corte (el del bloque ya va dentro
 * de la consulta).
 *
 * La caché de aquí es por firma de las cifras guardadas (`firmaDeCifras`: el documento
 * sin sus recorridos), bloque y corte: cambiar de página y volver no vuelve a pedir
 * nada, guardar una escena tampoco, y guardar un cambio de página invalida lo viejo
 * porque la clave cambia. Un bloque con la consulta a medio armar no se pide
 * (`faltaEnLaConsulta`), y dos vistas que piden lo mismo a la vez comparten el pedido. La parte que decide (qué pedir y por dónde) es pura y la prueba
 * `useResultados.test.ts`.
 *
 * Lo que la revisión no ve: la base activa o la configuración de Analítica cambian
 * sin tocar el documento, y la misma revisión pasa a dar otras cifras. El motor no
 * manda la firma de la base en sus respuestas, así que la caché se vacía con los
 * avisos que la app ya emite (`EVENTOS_QUE_OLVIDAN_RESULTADOS`) y lo que llega de
 * un pedido anterior al aviso se descarta.
 *
 * Varias bases (contrato E3, sección 15): un bloque va por su id solo si su consulta
 * y su base son las guardadas; si no, va como consulta suelta con su base escrita,
 * porque el motor no conoce la página de una consulta suelta.
 */

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { apiTableroResolver, type PedidoResolver } from "../../../../api/dashboardTablero";
import type { CargaDeBloque, FiltroActivo } from "../modelo/contratoVista";
import { baseDeBloque, baseDePagina, basesComparadas } from "../modelo/bases";
import { claveDeCorte, corteDelBloque } from "../modelo/corteDeBloque";
import { faltaEnLaConsulta } from "../modelo/consultaIncompleta";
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
  /** Base de la página, para la ficha sin guardar (contrato E3, 15.4). Solo con `opciones.documento`. */
  base?: string;
  /**
   * Bloques cuya consulta está a medio armar (`faltaEnLaConsulta`): no se piden, porque el motor los rechazaría, y
   * el bloque dibuja lo que le falta. Solo aparece cuando hay alguno.
   */
  incompletos?: string[];
};

/** Con qué documento y qué base activa se decide la base de cada bloque. Sin ellos, todo es de una sola base. */
export type BasesDelPedido = { documento?: Tablero | null; activa?: string | null };

const esFicha = (b: { tipo: string; consulta: Consulta | null }) => b.tipo === "ficha_tecnica" && b.consulta === null;

function mismaConsulta(a: Consulta, b: Consulta | null | undefined): boolean {
  return b !== null && b !== undefined && JSON.stringify(a) === JSON.stringify(b);
}

export function pedidoDePagina(pagina: Pagina, guardado: Tablero | null, bases: BasesDelPedido = {}): PedidoDePagina {
  const { documento = null, activa = null } = bases;
  const guardados = new Map<string, Consulta | null>();
  const basesGuardadas = new Map<string, string | null>();
  const fichasGuardadas = new Set<string>();
  for (const p of guardado?.paginas ?? []) {
    for (const b of p.bloques) {
      guardados.set(b.id, b.consulta);
      if (guardado && documento) basesGuardadas.set(b.id, baseDeBloque(guardado, p, b, activa) ?? baseDePagina(guardado, p, activa));
      if (esFicha(b)) fichasGuardadas.add(b.id);
    }
  }
  const basePagina = documento ? baseDePagina(documento, pagina, activa) : null;
  const salida: PedidoDePagina = { bloques: [], consultas: {}, ...(basePagina ? { base: basePagina } : {}) };
  for (const b of pagina.bloques) {
    // La base con que se ve el bloque ahora; si la guardada es otra, lo guardado ya no sirve.
    const base = documento ? baseDeBloque(documento, pagina, b, activa) ?? basePagina : null;
    const mismaBase = !documento || basesGuardadas.get(b.id) === base;
    if (esFicha(b)) {
      if (fichasGuardadas.has(b.id) && mismaBase) salida.bloques.push(b.id);
      else salida.fichas = [...(salida.fichas ?? []), b.id];
      continue;
    }
    if (!b.consulta) continue;
    if (faltaEnLaConsulta(b)) {
      salida.incompletos = [...(salida.incompletos ?? []), b.id];
      continue;
    }
    if (mismaConsulta(b.consulta, guardados.get(b.id)) && mismaBase) salida.bloques.push(b.id);
    // Una consulta suelta no tiene página en el motor: lleva escrita la base que hereda.
    else salida.consultas[b.id] = base && !b.consulta.base_datos && !basesComparadas(b).length ? { ...b.consulta, base_datos: base } : b.consulta;
  }
  return salida;
}

/**
 * El corte que pide cada bloque con consulta: los filtros del lector que aplica, sin
 * los fijos (R los suma desde la etapa E3) y sin los que caen sobre su propia pregunta.
 * Un bloque de `sueltos` va como consulta suelta y R no sabe de qué página es: su corte
 * conserva el fijo de la página, en el orden de `corte.aplica`. El fijo del bloque se
 * quita igual, porque viaja dentro de su consulta (`consulta.filtro`).
 */
export function cortesDePagina(
  pagina: Pagina,
  filtro: FiltroActivo,
  territorio: Territorio | null = null,
  /** Filtro del lector propio de un bloque: el de un clic que lo filtra (`lector/publicado/Resaltado.ts`, E5). */
  filtroPorBloque: Readonly<Record<string, FiltroActivo>> = {},
  /** Ids de los bloques que van como consulta suelta (`pedidoDePagina(...).consultas`). */
  sueltos: ReadonlySet<string> = new Set(),
): Record<string, Filtro[]> {
  const salida: Record<string, Filtro[]> = {};
  for (const b of pagina.bloques) {
    if (!b.consulta) continue;
    const corte = corteDelBloque(b, pagina, filtroPorBloque[b.id] ?? filtro, territorio);
    const quitar = sueltos.has(b.id) ? corte.fijos.filter((f) => f.nivel === "bloque") : corte.fijos;
    const fijos = new Set(quitar.map((f) => f.variable));
    salida[b.id] = corte.aplica.filter((f) => !fijos.has(f.variable));
  }
  return salida;
}

/**
 * Lo que decide las cifras de un bloque guardado, como firma corta: el documento guardado sin sus recorridos ni su
 * número de revisión. Editar una escena (titular, composición, encuadre, elementos) guarda el tablero y sube la
 * revisión, pero no cambia ninguna cifra de las páginas: con la revisión en la clave, cada guardado de una escena
 * volvía a pedir todo lo que el guion y el escenario mostraban. Cambiar una página, una agrupación, un rótulo o la
 * base sí cambia la firma. Se calcula una vez por documento.
 */
const FIRMAS = new WeakMap<Tablero, string>();
export function firmaDeCifras(guardado: Tablero | null): string {
  if (!guardado) return "0";
  const hecha = FIRMAS.get(guardado);
  if (hecha !== undefined) return hecha;
  const resto: Partial<Tablero> = { ...guardado };
  delete resto.recorridos;
  delete resto.revision;
  const texto = JSON.stringify(resto);
  // djb2 en dos mitades de 32 bits: corta y suficiente para distinguir documentos de una misma sesión.
  let a = 5381;
  let b = 52711;
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto.charCodeAt(i);
    a = ((a << 5) + a + c) | 0;
    b = ((b << 5) + b + (c ^ 0x5f)) | 0;
  }
  const firma = `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${texto.length.toString(36)}`;
  FIRMAS.set(guardado, firma);
  return firma;
}

/**
 * Clave de caché de un bloque: lo guardado por la firma de sus cifras; lo suelto por su consulta. Con su corte. Lo
 * suelto también lleva la firma de lo guardado: el motor lo resuelve con el documento guardado (el territorio de la
 * base, los rótulos, las agrupaciones), y declarar el territorio en Datos dejaba un mapa nuevo en "Sin territorio"
 * hasta recargar.
 */
export function claveDeResultado(bloque: string, pedido: PedidoDePagina, revision: number | string, corte: readonly Filtro[]): string {
  const deCorte = claveDeCorte(corte);
  // La ficha sin guardar describe el estudio entero: no depende del bloque, de la revisión ni del filtro.
  if (pedido.fichas?.includes(bloque)) return claveDeFicha(pedido);
  if (pedido.bloques.includes(bloque)) return `b|${revision}|${bloque}|${deCorte}`;
  return `c|${revision}|${bloque}|${JSON.stringify(pedido.consultas[bloque] ?? null)}|${deCorte}`;
}

/** La ficha sin guardar es del estudio en la base de su página. */
function claveDeFicha(pedido: PedidoDePagina): string {
  return pedido.base ? `f|ficha|${pedido.base}` : "f|ficha";
}

/**
 * Lo que falta en la caché, listo para mandar a R: un pedido por corte. Vacío si no
 * hay nada que pedir (sin bloques ni consultas R resolvería TODO el documento).
 */
export function loQueFalta(
  pedido: PedidoDePagina,
  revision: number | string,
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
  })).concat(fichas ? [{ ficha: true, ...(pedido.base ? { base_datos: pedido.base } : {}) }] : []);
}

/** Resultados de la respuesta de R por id de bloque, vengan por `bloques` o por `consultas`. */
export function resultadosDeRespuesta(respuesta: RespuestaResolver): Record<string, Resultado | null> {
  return { ...respuesta.resultados, ...respuesta.consultas };
}

const CACHE = new Map<string, Resultado | null>();

/**
 * Pedidos en camino, por quien resuelve y por su cuerpo: el escenario y la miniatura de la escena elegida piden lo
 * mismo a la vez, y el segundo espera la respuesta del primero en lugar de mandar otro igual.
 */
type Tope = Awaited<ReturnType<typeof resolverConTope>>;
const EN_CAMINO = new WeakMap<(pedido: PedidoResolver) => Promise<RespuestaResolver>, Map<string, Promise<Tope>>>();

function resolverUnaVez(
  resolver: (pedido: PedidoResolver) => Promise<RespuestaResolver>,
  falta: PedidoResolver,
  rotulo: (variable: string) => string,
): Promise<Tope> {
  let mapa = EN_CAMINO.get(resolver);
  if (!mapa) {
    mapa = new Map();
    EN_CAMINO.set(resolver, mapa);
  }
  const clave = `${epoca}|${JSON.stringify(falta)}`;
  const ya = mapa.get(clave);
  if (ya) return ya;
  const camino = mapa;
  const promesa = resolverConTope(resolver, falta, rotulo).finally(() => camino.delete(clave));
  camino.set(clave, promesa);
  return promesa;
}
const TOPE_CACHE = 400;

function guardarEnCache(clave: string, resultado: Resultado | null): void {
  CACHE.set(clave, resultado);
  if (CACHE.size > TOPE_CACHE) {
    const vieja = CACHE.keys().next().value;
    if (vieja !== undefined) CACHE.delete(vieja);
  }
}

/**
 * Avisos de la app tras los que una cifra ya resuelta puede ser otra: cambió la base activa, la base o la
 * configuración de Analítica, o lo codificado. La revisión del tablero no cambia con ninguno.
 */
export const EVENTOS_QUE_OLVIDAN_RESULTADOS = ["pulso:active-base-changed", "pulso:analitica-source-changed", "pulso:codif-source-changed"] as const;

/** Sube cada vez que se vacía la caché: lo pedido antes no se guarda y las vistas vuelven a pedir. */
let epoca = 0;
const atentos = new Set<() => void>();
const suscribir = (alCambiar: () => void) => {
  atentos.add(alCambiar);
  return () => {
    atentos.delete(alCambiar);
  };
};
const leerEpoca = () => epoca;

/** La época de la caché, para quien guarda respuestas fuera del hook (pruebas). */
export function epocaDeResultados(): number {
  return epoca;
}

/** Otro proyecto, otra base activa u otra configuración de Analítica: lo resuelto antes no vale. */
export function olvidarResultados(): void {
  CACHE.clear();
  epoca += 1;
  for (const avisar of [...atentos]) avisar();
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

/**
 * Lo que decide qué dibuja un bloque con sus cifras: el tipo y la pregunta, no el filtro. Mientras llega otra consulta del
 * mismo bloque (comparado por otra pregunta, otra medida) su resultado anterior no sirve: se vería con los rótulos de una y
 * las cifras o la base de la otra.
 */
export function firmaDeDibujo(b: Pagina["bloques"][number]): string {
  const c = b.consulta;
  return JSON.stringify([b.tipo, c?.medida ?? null, c?.variables ?? [], c?.cruce ?? null, c?.items ?? [], c?.base_datos ?? null, c?.comparar_bases ?? []]);
}

const SIN_FILTRO_POR_BLOQUE: Readonly<Record<string, FiltroActivo>> = {};
const SIN_BASES: BasesDelPedido = {};
const SIN_ERRORES: Record<string, CausaDeError> = {};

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
  /** El documento que se edita y la base activa: con ellos cada bloque se pide en su base (sección 15). */
  bases: BasesDelPedido = SIN_BASES,
): ResultadosDePagina {
  const rotuloRef = useRef(rotulo);
  rotuloRef.current = rotulo;
  const revision = useMemo(() => firmaDeCifras(guardado), [guardado]);
  const { documento, activa } = bases;
  const pedido = useMemo(() => (pagina ? pedidoDePagina(pagina, guardado, { documento, activa }) : null), [pagina, guardado, documento, activa]);
  // Vaciar la caché (otra base activa, otra configuración de Analítica) vuelve a pedir.
  const vigencia = useSyncExternalStore(suscribir, leerEpoca, leerEpoca);
  const cortes = useMemo(
    () => (pagina && pedido ? cortesDePagina(pagina, filtro, territorio, filtroPorBloque, new Set(Object.keys(pedido.consultas))) : {}),
    [pagina, pedido, filtro, territorio, filtroPorBloque],
  );
  const [version, setVersion] = useState(0);
  // Por clave de resultado (bloque, consulta y corte): la causa de un pedido no vale para otro del mismo bloque.
  const [errores, setErrores] = useState<Record<string, CausaDeError>>(SIN_ERRORES);
  // Lo último que se mostró de cada bloque: mientras llega la cifra de otro filtro se sigue viendo la anterior, atenuada y con
  // su base, en vez de pasar por la espera en cada cambio. Con otra consulta (`firmaDeDibujo`) se espera.
  const anteriores = useRef<Record<string, { carga: CargaDeBloque; firma: string }>>({});

  useEffect(() => {
    // También sin pedido: volver a pedir lo que falló empieza sin la causa anterior.
    setErrores(SIN_ERRORES);
    if (!pedido) return;
    const pedidos = loQueFalta(pedido, revision, cortes, (c) => CACHE.has(c));
    const conClave = (ids: readonly string[], causaDe: (id: string) => CausaDeError) => Object.fromEntries(ids.map((id) => [claveDeResultado(id, pedido, revision, cortes[id] ?? []), causaDe(id)]));
    if (!pedidos.length) return;
    let vigente = true;
    // Lo que llegue después de vaciar la caché es de la base o la configuración anterior: no se guarda.
    const alPedir = epoca;
    for (const falta of pedidos) {
      if (falta.ficha) {
        // La Ficha técnica sin guardar: R manda solo el objeto `ficha`, que vale para todas las de la página.
        resolver(falta)
          .then((r) => {
            if (alPedir !== epoca) return;
            guardarEnCache(claveDeFicha(pedido), r.ficha ?? null);
            if (vigente) setVersion((v) => v + 1);
          })
          .catch((error: unknown) => {
            if (!vigente) return;
            const causa = causaEnLlano(error, rotuloRef.current);
            setErrores((previos) => ({ ...previos, [claveDeFicha(pedido)]: causa }));
          });
        continue;
      }
      // Un E_TABLERO_CORTE no rompe la página: el bloque que pasa el tope va sin el segundo filtro (resolverConTope).
      resolverUnaVez(resolver, falta, (v) => rotuloRef.current(v))
        .then(({ resultados, errores: fallidos }) => {
          if (alPedir !== epoca) return;
          for (const [id, resultado] of Object.entries(resultados)) {
            guardarEnCache(claveDeResultado(id, pedido, revision, cortes[id] ?? []), resultado);
          }
          if (!vigente) return;
          if (Object.keys(fallidos).length) {
            const causas = conClave(Object.keys(fallidos), (id) => causaEnLlano(fallidos[id], rotuloRef.current));
            setErrores((previos) => ({ ...previos, ...causas }));
          }
          setVersion((v) => v + 1);
        })
        .catch((error: unknown) => {
          if (!vigente) return;
          const causa = causaEnLlano(error, rotuloRef.current);
          const ids = [...(falta.bloques ?? []), ...Object.keys(falta.consultas ?? {})];
          setErrores((previos) => ({ ...previos, ...conClave(ids, () => causa) }));
        });
    }
    return () => {
      vigente = false;
    };
  }, [pedido, revision, cortes, resolver, vigencia]);

  return useMemo(() => {
    const salida: Record<string, CargaDeBloque> = {};
    const firmas: Record<string, { carga: CargaDeBloque; firma: string }> = {};
    let calculando = false;
    // `version` sube cuando llega una respuesta: la caché es un Map fuera de React.
    if (!pedido || !pagina || version < 0) return { cargas: salida, calculando };
    const incompletos = new Set(pedido.incompletos ?? []);
    for (const b of pagina.bloques) {
      if (!b.consulta && !esFicha(b)) continue;
      // A medio armar: no se pidió y no se espera nada; el bloque dibuja lo que le falta.
      if (incompletos.has(b.id)) {
        salida[b.id] = { estado: "listo", resultado: null };
        continue;
      }
      const c = claveDeResultado(b.id, pedido, revision, cortes[b.id] ?? []);
      const firma = firmaDeDibujo(b);
      const anterior = anteriores.current[b.id];
      const previa = anterior?.firma === firma ? anterior.carga : undefined;
      const causa = errores[c];
      if (causa) salida[b.id] = { estado: "error", mensaje: causa.mensaje, ...(causa.enlace ? { enlace: causa.enlace } : {}) };
      else if (CACHE.has(c)) salida[b.id] = { estado: "listo", resultado: CACHE.get(c) ?? null };
      else {
        calculando = true;
        // La cifra anterior sigue a la vista, marcada como en espera: el bloque se atenúa hasta que llega la nueva.
        salida[b.id] = previa?.estado === "listo" ? (previa.esperando ? previa : { ...previa, esperando: true }) : { estado: "cargando" };
      }
      firmas[b.id] = { carga: salida[b.id], firma };
    }
    anteriores.current = firmas;
    return { cargas: salida, calculando };
  }, [pedido, pagina, revision, cortes, errores, version, vigencia]);
}
