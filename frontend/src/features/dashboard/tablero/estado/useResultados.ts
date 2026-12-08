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
 * La caché de aquí es por bloque y solo con lo que decide sus cifras (`claveDeCifras.ts`): su consulta, su base, el
 * filtro de su página y lo que el documento guardado declara para el cálculo, más el corte. Mover un bloque, cambiarle
 * el tamaño o el título, cambiar el tema o guardar una escena no vuelve a pedir nada; cambiar de página y volver,
 * tampoco. Un bloque con la consulta a medio armar no se pide (`faltaEnLaConsulta`). Dos vistas que necesitan la misma
 * cifra comparten el pedido, y el que ya nadie espera se cancela (`pedidosEnVuelo.ts`). La parte que decide (qué pedir
 * y por dónde) es pura y la prueba `useResultados.test.ts`.
 *
 * Lo que la clave no ve: la base o la configuración de Analítica cambian
 * sin tocar el documento, y la misma clave pasa a dar otras cifras. El motor no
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
import type { Bloque, Consulta, Filtro, Pagina, RespuestaResolver, Resultado, Tablero, Territorio } from "../modelo/tipos";
import { causaEnLlano, type CausaDeError } from "./causaDeError";
import { calculaIgualSuelto, consultaSuelta, estable, firmaDeCalculo, parteDeBloque } from "./claveDeCifras";
import { despegar, soltar, sumarse, vueloDe, type FinDeVuelo, type Vuelo } from "./pedidosEnVuelo";
import { resolverConTope } from "./resolverConTope";
import { cifrasQueFallan, filaSinLasQueFallan } from "./cifrasQueFallan";

/** Quien resuelve un pedido. Con `signal` el pedido se cancela cuando ya nadie lo espera. */
export type Resolver = (pedido: PedidoResolver, opciones?: { signal?: AbortSignal }) => Promise<RespuestaResolver>;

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

/**
 * La parte de la clave de caché de cada bloque de un pedido (sin la firma del documento ni el corte): la deja
 * `pedidoDePagina` y la lee `claveDeResultado`. Va aparte del pedido para que este siga siendo lo que se manda.
 */
const PARTES = new WeakMap<PedidoDePagina, Record<string, string>>();

const parteSuelta = (id: string, consulta: Consulta | null): string => `c|${id}|${estable(consulta)}`;

export function pedidoDePagina(pagina: Pagina, guardado: Tablero | null, bases: BasesDelPedido = {}): PedidoDePagina {
  const { documento = null, activa = null } = bases;
  const guardados = new Map<string, { pagina: Pagina; bloque: Bloque }>();
  const basesGuardadas = new Map<string, string | null>();
  for (const p of guardado?.paginas ?? []) {
    for (const b of p.bloques) {
      guardados.set(b.id, { pagina: p, bloque: b });
      if (guardado) basesGuardadas.set(b.id, baseDeBloque(guardado, p, b, activa) ?? baseDePagina(guardado, p, activa));
    }
  }
  const basePagina = documento ? baseDePagina(documento, pagina, activa) : null;
  const salida: PedidoDePagina = { bloques: [], consultas: {}, ...(basePagina ? { base: basePagina } : {}) };
  const partes: Record<string, string> = {};
  PARTES.set(salida, partes);
  for (const b of pagina.bloques) {
    // La base con que se ve el bloque ahora; si la guardada es otra, lo guardado ya no sirve.
    const base = documento ? baseDeBloque(documento, pagina, b, activa) ?? basePagina : null;
    const mismaBase = !documento || basesGuardadas.get(b.id) === base;
    const previo = guardados.get(b.id);
    // Por su id el motor calcula el bloque guardado, con su página guardada: de ahí sale su clave.
    const porId = () => {
      if (!guardado || !previo) return;
      salida.bloques.push(b.id);
      const suelta = b.consulta && calculaIgualSuelto(previo.bloque, previo.pagina) ? consultaSuelta(b.consulta, base) : null;
      partes[b.id] = suelta ? parteSuelta(b.id, suelta) : `b|${b.id}|${parteDeBloque(guardado, previo.pagina, previo.bloque, base ?? basesGuardadas.get(b.id) ?? null)}`;
    };
    if (esFicha(b)) {
      if (previo && esFicha(previo.bloque) && mismaBase) porId();
      else salida.fichas = [...(salida.fichas ?? []), b.id];
      continue;
    }
    if (!b.consulta) continue;
    if (faltaEnLaConsulta(b)) {
      salida.incompletos = [...(salida.incompletos ?? []), b.id];
      continue;
    }
    if (previo && mismaConsulta(b.consulta, previo.bloque.consulta) && mismaBase) porId();
    else {
      // Una consulta suelta no tiene página en el motor: lleva escrita la base que hereda.
      salida.consultas[b.id] = consultaSuelta(b.consulta, base);
      partes[b.id] = parteSuelta(b.id, salida.consultas[b.id]);
    }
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
 * Firma de lo que decide las cifras de cualquier bloque: lo que el documento guardado declara para el cálculo
 * (`firmaDeCalculo`) y la base activa, que decide la base de un documento que no fija la suya.
 */
export function firmaDelPedido(guardado: Tablero | null, activa: string | null | undefined): string {
  return `${firmaDeCalculo(guardado)}~${activa ?? ""}`;
}

/**
 * Clave de caché de un bloque: lo que decide sus cifras (`claveDeCifras.ts`) y su corte. `firma` es la del pedido
 * (`firmaDelPedido`). Lo suelto también la lleva: el motor lo resuelve con el documento guardado (el territorio de la
 * base, las agrupaciones), y declarar el territorio en Datos dejaba un mapa nuevo en "Sin territorio" hasta recargar.
 * Un bloque guardado que el motor calcula igual suelto (`calculaIgualSuelto`) lleva la clave de su consulta suelta:
 * lo pedido antes de guardar sirve después.
 */
export function claveDeResultado(bloque: string, pedido: PedidoDePagina, firma: number | string, corte: readonly Filtro[]): string {
  const deCorte = claveDeCorte(corte);
  // La ficha sin guardar describe el estudio entero: no depende del bloque, del documento ni del filtro.
  if (pedido.fichas?.includes(bloque)) return claveDeFicha(pedido);
  const parte = PARTES.get(pedido)?.[bloque];
  if (parte !== undefined) return `${parte}|${firma}|${deCorte}`;
  // Un pedido que no armó `pedidoDePagina`: por su id o por su consulta.
  if (pedido.bloques.includes(bloque)) return `b|${bloque}|${firma}|${deCorte}`;
  return `${parteSuelta(bloque, pedido.consultas[bloque] ?? null)}|${firma}|${deCorte}`;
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

type ParaReintentar = {
  pagina: Pagina | null;
  filtro: FiltroActivo;
  territorio: Territorio | null;
  filtroPorBloque: Readonly<Record<string, FiltroActivo>>;
  documento: Tablero | null | undefined;
  activa: string | null | undefined;
};

/**
 * La fila de cifras `id` pedida sin las cifras a las que apunta `error`, con la causa de cada una en
 * `partes_sin_calcular`. `null` si el bloque no es una fila, si la causa no apunta a una cifra o si tampoco así se
 * calcula: entonces el bloque entero muestra la causa. Va como consulta suelta, con su base y con el fijo de su página.
 */
async function filaSinLaQueFalla(
  id: string,
  error: unknown,
  pedir: (p: PedidoResolver) => Promise<RespuestaResolver>,
  { pagina, filtro, territorio, filtroPorBloque, documento, activa }: ParaReintentar,
  rotulo: (variable: string) => string,
): Promise<Resultado | null> {
  const bloque = pagina?.bloques.find((b) => b.id === id);
  if (!pagina || !bloque) return null;
  const fallan = cifrasQueFallan(bloque, error);
  const reducida = filaSinLasQueFallan(bloque, fallan);
  if (!reducida) return null;
  const sola: Pagina = { ...pagina, bloques: [reducida] };
  const pedido = pedidoDePagina(sola, null, { documento: documento ?? null, activa: activa ?? null });
  if (!pedido.consultas[id]) return null;
  const corte = cortesDePagina(sola, filtro, territorio, filtroPorBloque, new Set([id]))[id] ?? [];
  try {
    const { resultados } = await resolverConTope(pedir, { consultas: { [id]: pedido.consultas[id] }, ...(corte.length ? { corte } : {}) }, rotulo);
    const r = resultados[id];
    if (!r) return null;
    const causa = causaEnLlano(error, rotulo).mensaje;
    const sinCalcular = fallan.map((item) => {
      const variable = bloque.consulta?.items.find((it) => it.id === item)?.variables[0] ?? "";
      const etiqueta = variable ? rotulo(variable) : "";
      return [item, etiqueta && etiqueta !== variable ? { causa, etiqueta } : { causa }] as const;
    });
    return { ...r, partes_sin_calcular: Object.fromEntries(sinCalcular) };
  } catch {
    // Sin las cifras que fallan tampoco se calcula: queda la causa del bloque entero.
    return null;
  }
}

/** La misma carga de antes si no cambió: un bloque con `memo` no se vuelve a dibujar por un cambio ajeno. */
function mismaCarga(antes: CargaDeBloque | undefined, ahora: CargaDeBloque): CargaDeBloque {
  if (!antes || antes.estado !== ahora.estado) return ahora;
  if (antes.estado === "cargando") return antes;
  if (antes.estado === "listo" && ahora.estado === "listo") return antes.resultado === ahora.resultado && (antes.esperando ?? false) === (ahora.esperando ?? false) ? antes : ahora;
  if (antes.estado === "error" && ahora.estado === "error") return antes.mensaje === ahora.mensaje && antes.enlace === ahora.enlace ? antes : ahora;
  return ahora;
}

/** Cifras de los bloques de la página, pedidas a R. */
export function useResultados(
  pagina: Pagina | null,
  guardado: Tablero | null,
  filtro: FiltroActivo,
  territorio: Territorio | null = null,
  resolver: Resolver = apiTableroResolver,
  /** Nombre de una pregunta para el lector (el aviso de un bloque pedido sin el segundo filtro lo usa). */
  rotulo: (variable: string) => string = (v) => v,
  /** Filtro propio de los bloques que un clic filtra (E5). Memorizado por quien llama. */
  filtroPorBloque: Readonly<Record<string, FiltroActivo>> = SIN_FILTRO_POR_BLOQUE,
  /** El documento que se edita y la base activa: con ellos cada bloque se pide en su base (sección 15). */
  bases: BasesDelPedido = SIN_BASES,
): ResultadosDePagina {
  const rotuloRef = useRef(rotulo);
  rotuloRef.current = rotulo;
  const { documento, activa } = bases;
  const revision = useMemo(() => firmaDelPedido(guardado, activa), [guardado, activa]);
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
  // Las claves del pedido, como texto: el efecto se repite cuando cambia lo que hay que tener, no con cada documento
  // nuevo (un arrastre trae uno por cuadro y no cambia ninguna cifra).
  const claves = useMemo(() => {
    if (!pedido) return "";
    const ids = [...pedido.bloques, ...Object.keys(pedido.consultas), ...(pedido.fichas ?? [])];
    return ids.map((id) => claveDeResultado(id, pedido, revision, cortes[id] ?? [])).join("\n");
  }, [pedido, revision, cortes]);
  const vigentes = useRef({ pedido, cortes });
  vigentes.current = { pedido, cortes };
  // Lo que hace falta para volver a pedir una fila de cifras sin la cifra que falla (`cifrasQueFallan.ts`).
  const paraReintentar = useRef({ pagina, filtro, territorio, filtroPorBloque, documento, activa });
  paraReintentar.current = { pagina, filtro, territorio, filtroPorBloque, documento, activa };
  // Con algo fallido, cualquier cambio del documento lo vuelve a intentar, como antes de la clave por bloque. El turno
  // sube cuando cambia el pedido y había una causa a la vista, no cuando llega la causa: si llegar la causa contara como
  // cambio, el efecto la borraría y volvería a pedir en bucle, y el bloque quedaría en la espera para siempre.
  const [reintento, setReintento] = useState(0);
  const hayErrores = useRef(false);
  hayErrores.current = errores !== SIN_ERRORES;
  const pedidoAnterior = useRef(pedido);
  useEffect(() => {
    if (pedidoAnterior.current === pedido) return;
    pedidoAnterior.current = pedido;
    if (hayErrores.current) setReintento((n) => n + 1);
  }, [pedido]);

  useEffect(() => {
    // También sin pedido: volver a pedir lo que falló empieza sin la causa anterior.
    setErrores(SIN_ERRORES);
    const { pedido: p, cortes: c } = vigentes.current;
    if (!p) return;
    const claveDe = (id: string) => claveDeResultado(id, p, revision, c[id] ?? []);
    // Lo que llegue después de vaciar la caché es de la base o la configuración anterior: no se guarda.
    const alPedir = epoca;
    const enVuelo = (clave: string) => vueloDe(resolver, `${alPedir}|${clave}`);
    const ids = [...p.bloques, ...Object.keys(p.consultas), ...(p.fichas ?? [])];
    // Lo que ya está en camino, lo pidiera esta vista u otra, no se vuelve a pedir: se espera.
    const vuelos = new Set<Vuelo>();
    for (const id of ids) {
      const v = enVuelo(claveDe(id));
      if (v) vuelos.add(v);
    }
    for (const falta of loQueFalta(p, revision, c, (clave) => CACHE.has(clave) || enVuelo(clave) !== undefined)) {
      if (falta.ficha) {
        // La Ficha técnica sin guardar: R manda solo el objeto `ficha`, que vale para todas las de la página.
        const clave = claveDeFicha(p);
        vuelos.add(despegar(resolver, [`${alPedir}|${clave}`], async (signal) => {
          const r = await resolver(falta, { signal });
          if (alPedir === epoca) guardarEnCache(clave, r.ficha ?? null);
          return { errores: {} };
        }));
        continue;
      }
      const deFalta = [...(falta.bloques ?? []), ...Object.keys(falta.consultas ?? {})];
      const clavePorId = Object.fromEntries(deFalta.map((id) => [id, claveDe(id)]));
      // Un E_TABLERO_CORTE no rompe la página: el bloque que pasa el tope va sin el segundo filtro (resolverConTope).
      vuelos.add(despegar(resolver, deFalta.map((id) => `${alPedir}|${clavePorId[id]}`), async (signal): Promise<FinDeVuelo> => {
        const pedir = (pedidoAlMotor: PedidoResolver) => resolver(pedidoAlMotor, { signal });
        const { resultados, errores: fallidos } = await resolverConTope(pedir, falta, (v) => rotuloRef.current(v));
        // Una fila de cifras con una cifra que falla: las demás se piden sin ella y la que falla lleva su causa.
        for (const [id, error] of Object.entries(fallidos)) {
          const parcial = await filaSinLaQueFalla(id, error, pedir, paraReintentar.current, (v) => rotuloRef.current(v));
          if (!parcial) continue;
          resultados[id] = parcial;
          delete fallidos[id];
        }
        if (alPedir === epoca && !signal.aborted) {
          for (const [id, resultado] of Object.entries(resultados)) if (clavePorId[id] !== undefined) guardarEnCache(clavePorId[id], resultado);
        }
        return { errores: Object.fromEntries(Object.entries(fallidos).map(([id, error]) => [`${alPedir}|${clavePorId[id] ?? id}`, error])) };
      }));
    }
    if (!vuelos.size) return;
    let vigente = true;
    const mias = new Set(ids.map((id) => `${alPedir}|${claveDe(id)}`));
    for (const vuelo of vuelos) {
      sumarse(vuelo);
      void vuelo.promesa.then((fin) => {
        if (!vigente) return;
        const causas: Record<string, CausaDeError> = {};
        for (const [clave, error] of Object.entries(fin.errores)) {
          if (mias.has(clave)) causas[clave.slice(`${alPedir}|`.length)] = causaEnLlano(error, rotuloRef.current);
        }
        if (Object.keys(causas).length) setErrores((previos) => ({ ...previos, ...causas }));
        setVersion((v) => v + 1);
      });
    }
    return () => {
      vigente = false;
      for (const vuelo of vuelos) soltar(vuelo);
    };
  }, [claves, revision, resolver, vigencia, reintento]);

  return useMemo(() => {
    const salida: Record<string, CargaDeBloque> = {};
    const firmas: Record<string, { carga: CargaDeBloque; firma: string }> = {};
    let calculando = false;
    // `version` sube cuando llega una respuesta: la caché es un Map fuera de React.
    if (!pedido || !pagina || version < 0) return { cargas: salida, calculando };
    const incompletos = new Set(pedido.incompletos ?? []);
    for (const b of pagina.bloques) {
      if (!b.consulta && !esFicha(b)) continue;
      const firma = firmaDeDibujo(b);
      const anterior = anteriores.current[b.id];
      const previa = anterior?.firma === firma ? anterior.carga : undefined;
      let carga: CargaDeBloque;
      // A medio armar: no se pidió y no se espera nada; el bloque dibuja lo que le falta.
      if (incompletos.has(b.id)) carga = { estado: "listo", resultado: null };
      else {
        const c = claveDeResultado(b.id, pedido, revision, cortes[b.id] ?? []);
        const causa = errores[c];
        if (causa) carga = { estado: "error", mensaje: causa.mensaje, ...(causa.enlace ? { enlace: causa.enlace } : {}) };
        else if (CACHE.has(c)) carga = { estado: "listo", resultado: CACHE.get(c) ?? null };
        else {
          calculando = true;
          // La cifra anterior sigue a la vista, marcada como en espera: el bloque se atenúa hasta que llega la nueva.
          carga = previa?.estado === "listo" ? { ...previa, esperando: true } : { estado: "cargando" };
        }
      }
      salida[b.id] = mismaCarga(anterior?.carga, carga);
      firmas[b.id] = { carga: salida[b.id], firma };
    }
    anteriores.current = firmas;
    return { cargas: salida, calculando };
  }, [pedido, pagina, revision, cortes, errores, version, vigencia]);
}
