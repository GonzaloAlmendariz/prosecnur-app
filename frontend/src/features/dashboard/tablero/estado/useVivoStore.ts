/**
 * Estado de "responder en vivo" en Presentar (contrato de escenas, 4.1): lo hecho sobre la escena que está en
 * pantalla para contestar una pregunta del público. Es estado de la interfaz: no se escribe en el documento, no marca
 * el proyecto como modificado y no va en la dirección. Solo "Guardar como escena" escribe, con un cambio normal del
 * documento (`useTableroStore.editar`).
 *
 * Lo hecho es un hilo de pasos por escena (`modelo/exploracion.ts`, diseño del gráfico en foco): lo que se ve es el paso del
 * cursor (`pasoVigente`), sin copia aparte. "Volver al guion" y pasar a otra escena ponen el cursor en cero y no borran el
 * hilo: se puede retomar. Se empieza limpio en cada presentación (`reiniciar`, `useLimpiarLoEnVivo.ts`).
 *
 * Una respuesta no se muestra hasta tener todas sus cifras: se propone, se piden sus consultas (`fuente.useCargas`,
 * la misma caché que usa el escenario, así no se pide dos veces) y solo entonces pasa a la vista. Si el motor responde
 * con un error, o la cifra llega sin uno de sus filtros (tope de dos preguntas), la escena se queda como estaba y un
 * aviso dice la causa: nunca se presenta una cifra vieja como si fuera la nueva.
 *
 * `usarVivo` es el hook que Presentar recibe en la capacidad en vivo de la fuente (`useCargasEnVivo.ts`).
 */

import { useCallback, useEffect, useMemo } from "react";
import { create } from "zustand";

import { claveDeEntrada, conCargasPorPartes, resolverEscena, type GrupoDeCarga } from "../escenas/entradas";
import { opcionesDeLaFuente, type ControlDelVivo, type EntradaDelVivo, type FuenteDeEscenas, type MensajeDelVivo, type ResultadoDeGuardar, type UsarTarjetaDeEscena } from "../escenas/fuente";
import { rotuloPropioDelFiltro, rotulosDelBloque } from "../modelo/bases";
import {
  limpioDeVivo,
  preguntasEnVivo,
  type ContextoEnVivo,
  type PreguntaEnVivo,
} from "../modelo/consultasEnVivo";
import { textoDeDeclarar } from "../modelo/escenaDeLoEnVivo";
import { escenaDelPaso } from "../escenas/escenaDelPaso";
import { eleccionesDeLaEscena, guardarPaso, notaDeLoQueNoSeGuarda, SIN_NADA_QUE_GUARDAR } from "../escenas/guardarPaso";
import { graficoTraidoDeDiseno } from "./graficoTraido";
import { alGuion, alternarAncla, crearHilo, enElGuion, hiloCoherente, mismoPaso, nivelDelHilo, pasoActual, PASO_DEL_GUION, poner, type Condiciones, type Disposicion, type Hilo, type Paso } from "../modelo/exploracion";
import { pedidoDeLaEscena } from "../modelo/tarjetaGuardada";
import type { Bloque, Escena, Pagina } from "../modelo/tipos";
import { tituloCortoDelBloque } from "../recorridos/laminasDePartida";
import { accionesDelBuscador, type HechoEnVivo } from "../vista/accionesDelBuscador";
import type { ComparacionDeTarjeta, OpcionDelMenu } from "../vista/opcion/modeloDelMenu";
import type { EleccionDeForma } from "../vista/fichas/modeloDeForma";
import { CAUSA_GENERAL } from "./causaDeError";
import { useExploracion } from "./useExploracion";
import { useRespuestas } from "./useRespuestas";
import { AVISO_SIN_SEGUNDO_FILTRO } from "./resolverConTope";
import { useTableroStore } from "./useTableroStore";
import { usarOpcionEnVivo } from "./useOpcionEnVivo";
import { claveDeLaTarjeta, sembrarTarjeta } from "./useTarjetasDeEscena";

/**
 * Lo que un cambio trae además de las condiciones: otra disposición o el grupo de la tarjeta. Lo que no trae, sigue igual.
 * `cohere` deja el paso coherente con su escena antes de entrar al hilo (lo pone `usarVivo`, que conoce la escena).
 */
export type CambioDePaso = { disposicion?: Disposicion; comparacion?: ComparacionDeTarjeta | null; cohere?: (p: Paso) => Paso };

type VivoState = {
  /** Escena del guion a la que pertenece lo hecho en vivo. */
  escena: string | null;
  /** El hilo de pasos de cada escena explorada. */
  hilos: Readonly<Record<string, Hilo>>;
  /** Sube con cada respuesta que pasa a la vista: el escenario viaja cuando cambia. */
  version: number;
  /** El hilo como quedará cuando el paso que espera sus cifras pase a la vista. */
  propuesta: { escena: string; hilo: Hilo } | null;
  buscador: boolean;
  /** La opción pulsada cuyo menú está abierto (menú de una opción). */
  menu: OpcionDelMenu | null;
  mensaje: MensajeDelVivo | null;
  /** Una respuesta que se reabre al llegar a su escena. */
  porReabrir: { escena: string; paso: Paso } | null;
  /**
   * "Ver como": la forma y los grupos que eligió el lector, por escena y por la clave de cada gráfico comparado. Se
   * superponen a los guardados en la entrada (una elección sin forma ni grupos vuelve a la automática aunque la entrada
   * guarde otra) y "Guardar como escena" los escribe. Volver al guion, pasar a otra escena o guardarla los olvida.
   */
  formas: Readonly<Record<string, Readonly<Record<string, EleccionDeForma>>>>;
  elegirForma: (escena: string, clave: string, eleccion: EleccionDeForma | null) => void;
  /** Ancla (o suelta) un paso de la escena en "Respuestas". */
  anclar: (escena: string, paso: Paso) => void;
  pedirReabrir: (escena: string, paso: Paso) => void;
  olvidarReabrir: () => void;
  /** Otra escena: la anterior vuelve a su guion, con su hilo retomable. El aviso, si lo hay, se queda. */
  entrarEn: (escena: string) => void;
  proponer: (escena: string, condiciones: Condiciones, cambio?: CambioDePaso) => void;
  /** Va a otro lugar del hilo (atrás, rehacer, retomar, un paso). */
  mover: (escena: string, hilo: Hilo) => void;
  /** Deja en el hilo de la escena solo pasos coherentes con ella. */
  reparar: (hilo: Hilo) => void;
  /** Deja de esperar la respuesta propuesta. */
  desistir: () => void;
  confirmar: () => void;
  rechazar: (causa: string) => void;
  volver: () => void;
  abrirBuscador: () => void;
  cerrarBuscador: () => void;
  /** El menú y el buscador no se abren a la vez. */
  abrirMenu: (opcion: OpcionDelMenu) => void;
  cerrarMenu: () => void;
  /** Otro grupo u otra respuesta en la tarjeta abierta: no recompone la escena. */
  fijarComparacion: (c: ComparacionDeTarjeta) => void;
  avisar: (tipo: MensajeDelVivo["tipo"], texto: string) => void;
  callar: () => void;
  reiniciar: () => void;
};

const INICIAL = { escena: null, hilos: {}, version: 0, propuesta: null, buscador: false, menu: null, mensaje: null, porReabrir: null, formas: {} };
const SIN_HILO = crearHilo("");

/** El hilo de una escena (nuevo, en el guion, si todavía no se exploró). */
export const hiloDe = (s: Pick<VivoState, "hilos">, escena: string): Hilo => s.hilos[escena] ?? { ...SIN_HILO, escena };
/** El paso que se ve de una escena; otra que no es la de la pantalla está en su guion. */
export const pasoVigente = (s: Pick<VivoState, "hilos" | "escena">, escena: string | null = s.escena): Paso => (escena !== null && s.escena === escena ? pasoActual(hiloDe(s, escena)) : PASO_DEL_GUION);
/** El paso propuesto, si espera sus cifras. */
export const pasoPropuesto = (s: Pick<VivoState, "propuesta">): Paso | null => (s.propuesta ? pasoActual(s.propuesta.hilo) : null);

const mismaTarjeta = (a: Paso, b: Paso): boolean => {
  const x = a.condiciones.tarjeta;
  const y = b.condiciones.tarjeta;
  return !!x && !!y && x.bloque === y.bloque && x.lado === y.lado && x.variable === y.variable && x.codigo === y.codigo;
};

let avisos = 0;

export const useVivoStore = create<VivoState>((set, get) => ({
  ...INICIAL,
  entrarEn: (escena) => {
    const s = get();
    if (s.escena === escena) return;
    // Al volver a una escena explorada se ve su guion, con su hilo retomable (decisión 2 del dueño).
    const hilos = Object.fromEntries(Object.entries(s.hilos).map(([k, h]) => [k, alGuion(h)]));
    set({ escena, hilos, propuesta: null, buscador: false, menu: null, formas: {} });
  },
  proponer: (escena, condiciones, cambio = {}) => {
    const s = get();
    const hilo = hiloDe(s, escena);
    const actual = s.escena === escena ? pasoActual(hilo) : PASO_DEL_GUION;
    const limpias: Condiciones = { ...limpioDeVivo(condiciones), ...(condiciones.conTotal ? { conTotal: true } : {}) };
    const pedido: Paso = {
      disposicion: cambio.disposicion ?? actual.disposicion,
      condiciones: limpias,
      comparacion: limpias.tarjeta ? (cambio.comparacion === undefined ? actual.comparacion : cambio.comparacion) : null,
    };
    const nuevo = cambio.cohere ? cambio.cohere(pedido) : pedido;
    if (mismoPaso(nuevo, actual)) {
      set({ escena, propuesta: null });
      return;
    }
    get().mover(escena, poner(s.escena === escena ? hilo : alGuion(hilo), nuevo));
  },
  mover: (escena, hilo) => {
    const s = get();
    // Volver a la escena del guion no espera: sus cifras son las del guion.
    if (enElGuion(hilo)) set({ escena, hilos: { ...s.hilos, [escena]: hilo }, propuesta: null, version: s.version + 1, buscador: false, menu: null, formas: sinFormasDe(s.formas, escena) });
    else set({ escena, propuesta: { escena, hilo }, mensaje: s.mensaje?.tipo === "error" ? null : s.mensaje });
  },
  reparar: (hilo) => set((s) => ({ hilos: { ...s.hilos, [hilo.escena]: hilo }, version: s.version + 1 })),
  anclar: (escena, paso) => set((s) => ({ hilos: { ...s.hilos, [escena]: alternarAncla(hiloDe(s, escena), paso) } })),
  pedirReabrir: (escena, paso) => set({ porReabrir: { escena, paso } }),
  olvidarReabrir: () => set({ porReabrir: null }),
  desistir: () => set({ propuesta: null }),
  confirmar: () => {
    const s = get();
    if (!s.propuesta) return;
    // Lo anclado mientras se esperaba sigue anclado.
    const anclados = s.hilos[s.propuesta.escena]?.anclados ?? s.propuesta.hilo.anclados;
    set({ hilos: { ...s.hilos, [s.propuesta.escena]: { ...s.propuesta.hilo, ...(anclados ? { anclados } : {}) } }, propuesta: null, version: s.version + 1 });
  },
  rechazar: (causa) => {
    avisos += 1;
    set({ propuesta: null, mensaje: { id: avisos, tipo: "error", texto: causa } });
  },
  volver: () => {
    const s = get();
    if (s.escena === null) return;
    const hilo = hiloDe(s, s.escena);
    if (enElGuion(hilo)) set({ propuesta: null, formas: sinFormasDe(s.formas, s.escena) });
    else get().mover(s.escena, alGuion(hilo));
  },
  abrirBuscador: () => set({ buscador: true, menu: null }),
  cerrarBuscador: () => set({ buscador: false }),
  abrirMenu: (opcion) => set({ menu: opcion, buscador: false }),
  cerrarMenu: () => set({ menu: null }),
  fijarComparacion: (comparacion) => {
    const s = get();
    if (s.escena === null) return;
    const h = hiloDe(s, s.escena);
    const actual = pasoActual(h);
    if (enElGuion(h) || !actual.condiciones.tarjeta) return;
    // Es un cambio en el paso que se ve: lo que se había deshecho después ya no se rehace.
    const editado: Hilo = { ...h, pasos: [...h.pasos.slice(0, h.cursor), { ...actual, comparacion }], retomar: h.cursor };
    // La respuesta que espera sus cifras se armó con la tarjeta de antes: lleva también el grupo nuevo.
    const p = s.propuesta?.escena === s.escena ? s.propuesta : null;
    const deLaMisma = (x: Paso) => x === actual || (mismaTarjeta(x, actual) && x === (p ? pasoActual(p.hilo) : null));
    const propuesta = p ? { ...p, hilo: { ...p.hilo, pasos: p.hilo.pasos.map((x) => (deLaMisma(x) ? { ...x, comparacion } : x)) } } : s.propuesta;
    set({ hilos: { ...s.hilos, [s.escena]: editado }, propuesta });
  },
  avisar: (tipo, texto) => {
    avisos += 1;
    set({ mensaje: { id: avisos, tipo, texto } });
  },
  callar: () => set({ mensaje: null }),
  elegirForma: (escena, clave, eleccion) =>
    set((s) => {
      const { [clave]: _previa, ...resto } = s.formas[escena] ?? {};
      return { formas: { ...s.formas, [escena]: eleccion ? { ...resto, [clave]: eleccion } : resto } };
    }),
  reiniciar: () => set({ ...INICIAL }),
}));

/** Las elecciones de "Ver como" sin las de una escena. */
function sinFormasDe(formas: VivoState["formas"], escena: string): VivoState["formas"] {
  if (!(escena in formas)) return formas;
  const { [escena]: _fuera, ...resto } = formas;
  return resto;
}

// Otro proyecto u otra sesión: los hilos son de las escenas anteriores. No depende de que la sección esté montada (al
// explorar el tablero no lo está).
if (typeof window !== "undefined") window.addEventListener("pulso:session-changed", () => useVivoStore.getState().reiniciar());

const SIN_TARJETA: UsarTarjetaDeEscena = () => null;
const SIN_GRUPOS: GrupoDeCarga[] = [];
const SIN_VARIABLES: never[] = [];
const NADA_ESPERA: ReadonlySet<string> = new Set();
const SIN_ELECCIONES: Readonly<Record<string, EleccionDeForma>> = {};

/**
 * La causa que dice el aviso de una respuesta que el motor no pudo calcular. La de un error conocido la traduce
 * `causaDeError.ts`; un fallo sin causa conocida (un error interno del motor, sin conexión) no tiene más que decir que
 * eso, y el aviso lo dice junto con lo que pasa con la escena.
 */
export const CAUSA_INTERNA_EN_VIVO = "Esta respuesta no se pudo calcular por un error interno. La escena sigue como estaba.";
export const causaEnVivo = (mensaje: string | undefined): string => (!mensaje || mensaje === CAUSA_GENERAL ? CAUSA_INTERNA_EN_VIVO : mensaje);

/** La escena que se pide, con el tablero de sus cifras (frente al total, una copia del documento). */
type VivaQueSePide = { escena: Escena; recorrido: FuenteDeEscenas["recorrido"]; tablero?: FuenteDeEscenas["tablero"] };

/** Cómo se resuelve la escena en vivo: con los grupos que el motor enumera, como la resuelve el escenario. */
const enVivoDe = opcionesDeLaFuente;

/** Bloques (por id) de la respuesta propuesta que todavía esperan sus cifras. */
export function bloquesQueEsperan(fuente: FuenteDeEscenas, viva: VivaQueSePide, sonda: ReturnType<FuenteDeEscenas["useCargas"]>): Set<string> {
  const r = resolverEscena(viva.tablero ?? fuente.tablero, viva.recorrido, viva.escena, enVivoDe(fuente));
  const porGrupo = conCargasPorPartes(r, sonda.porGrupo);
  const out = new Set<string>();
  for (const x of [...r.entradas, ...r.restoDePagina]) {
    if (!x.carga) continue;
    const c = porGrupo[x.carga.grupo]?.[x.carga.bloque];
    if (!c || c.estado === "cargando" || (c.estado === "listo" && c.esperando)) out.add(x.entrada.bloque);
  }
  for (const c of r.cifras) {
    if (!c.carga || !c.entrada) continue;
    const k = porGrupo[c.carga.grupo]?.[c.carga.bloque];
    if (!k || k.estado === "cargando" || (k.estado === "listo" && k.esperando)) out.add(c.entrada.entrada.bloque);
  }
  return out;
}

/** ¿La respuesta propuesta ya tiene todas sus cifras? `null` si todavía espera; si no, la causa del rechazo o "". */
export function veredictoDeLaSonda(fuente: FuenteDeEscenas, viva: VivaQueSePide, sonda: ReturnType<FuenteDeEscenas["useCargas"]>): string | null {
  if (sonda.calculando) return null;
  const r = resolverEscena(viva.tablero ?? fuente.tablero, viva.recorrido, viva.escena, enVivoDe(fuente));
  const porGrupo = conCargasPorPartes(r, sonda.porGrupo);
  const lugares = [...r.entradas, ...r.restoDePagina].map((x) => x.carga).concat(r.cifras.map((c) => c.carga));
  let causa = "";
  for (const l of lugares) {
    if (!l) continue;
    const c = porGrupo[l.grupo]?.[l.bloque];
    if (!c || c.estado === "cargando" || (c.estado === "listo" && c.esperando)) return null;
    if (causa) continue;
    if (c.estado === "error") causa = causaEnVivo(c.mensaje);
    else if (c.estado === "listo") {
      const aviso = c.resultado?.avisos.find((a) => a.codigo === AVISO_SIN_SEGUNDO_FILTRO);
      if (aviso) causa = aviso.mensaje;
    }
  }
  return causa;
}

/** El estado en vivo de la escena `indice` y lo que se puede hacer con él. Lo llama Presentar por la capacidad en vivo. */
export function usarVivo({ fuente, escenas, indice, activa }: EntradaDelVivo): ControlDelVivo {
  const escena = escenas[Math.max(0, Math.min(escenas.length - 1, indice))];
  const s = useVivoStore();
  const { entrarEn, reparar, confirmar, rechazar, volver, abrirBuscador, cerrarBuscador, avisar, callar } = s;
  useEffect(() => {
    entrarEn(escena.id);
  }, [escena.id, entrarEn]);
  const propia = s.escena === escena.id;

  const { tablero, recorrido } = fuente;
  const variables = useTableroStore((x) => x.fuente?.variables) ?? SIN_VARIABLES;
  const basesDelEstudio = useTableroStore((x) => x.fuente?.bases_estudio);
  // Las hijas de repeats que no son la activa no se cruzan; las demás bases sí, con su configuración (ADR 0151).
  const sinCruce = useMemo(
    () => new Set((basesDelEstudio ?? []).filter((b) => b.madre && b.base_datos !== activa).map((b) => b.base_datos)),
    [basesDelEstudio, activa],
  );
  const preguntas = useMemo(
    () => new Map<string, PreguntaEnVivo>(preguntasEnVivo(variables, (v) => rotuloPropioDelFiltro(tablero, v, activa) ?? "").map((p) => [p.variable, p])),
    [variables, tablero, activa],
  );
  const ctx = useMemo((): ContextoEnVivo => {
    const nombreDe = (b: Bloque, pagina: Pagina | null): string => {
      if (pagina) return tituloCortoDelBloque({ pagina, bloque: b }, rotulosDelBloque(tablero, pagina, b));
      const v = b.consulta?.variables[0];
      const propio = typeof b.aspecto.titulo === "string" ? b.aspecto.titulo : "";
      return (v ? rotuloPropioDelFiltro(tablero, v, activa) ?? preguntas.get(v)?.nombre : null) ?? propio;
    };
    return { tablero, recorrido, activa, sinCruce, preguntas, nombreDe, traer: graficoTraidoDeDiseno };
  }, [tablero, recorrido, activa, sinCruce, preguntas]);

  // Todo paso entra al hilo coherente con su escena, y los que ya estaban lo siguen siendo si el tablero cambió mientras se
  // exploraba. Sin las preguntas (la fuente se está cargando) no se puede saber: se espera.
  const cohere = useCallback((p: Paso): Paso => (preguntas.size ? escenaDelPaso(ctx, escena, p, 0).paso : p), [ctx, escena, preguntas.size]);
  const crudo = s.hilos[escena.id];
  const hilo = useMemo(() => (crudo ? hiloCoherente(crudo, cohere) : hiloDe({ hilos: {} }, escena.id)), [crudo, cohere, escena.id]);
  useEffect(() => {
    if (crudo && hilo !== crudo) reparar(hilo);
  }, [crudo, hilo, reparar]);
  const proponer = useCallback((id: string, condiciones: Condiciones, cambio: CambioDePaso = {}) => useVivoStore.getState().proponer(id, condiciones, { ...cambio, cohere }), [cohere]);
  const paso = propia ? pasoActual(hilo) : PASO_DEL_GUION;
  const vigente: Condiciones = paso.condiciones;
  const propuesto = propia && s.propuesta?.escena === escena.id ? s.propuesta.hilo : null;
  const propuesta = propuesto ? pasoActual(propuesto) : null;

  const viva = useMemo(() => escenaDelPaso(ctx, escena, paso, s.version), [ctx, escena, paso, s.version]);
  const escenasVivas = useMemo(() => (viva.escena === escena ? escenas : escenas.map((e, i) => (i === indice ? viva.escena : e))), [viva, escena, escenas, indice]);
  // Las fichas de un filtro puesto en vivo nombran su opción con las de la fuente de preguntas ("Sexo: Mujer").
  const categorias = useMemo(() => {
    const deLaFuente = Object.fromEntries([...preguntas.values()].map((p) => [p.variable, Object.fromEntries(p.opciones.map((o) => [o.codigo, o.etiqueta]))]));
    return { ...deLaFuente, ...(fuente.categorias ?? {}) };
  }, [preguntas, fuente.categorias]);
  // "Ver como": lo elegido en la escena que está en pantalla. La automática y los de partida se recuerdan como elección
  // vacía: así se imponen a la forma y a los grupos que la entrada guarda.
  // Las fichas parten de lo guardado en cada entrada; lo elegido en vivo va encima. Comparando en vivo por otra pregunta,
  // lo guardado no vale (sus códigos son de la del guion): cada entrada parte de la automática y de los de partida.
  const delLector = (propia ? s.formas[escena.id] : undefined) ?? SIN_ELECCIONES;
  const comparaGuion = escena.estado.comparar;
  const elecciones = useMemo(() => {
    const comparar = viva.escena.estado.comparar;
    const base = comparar === comparaGuion ? eleccionesDeLaEscena(viva.escena) : Object.fromEntries(comparar ? viva.escena.encuadre.bloques.map((x) => [claveDeEntrada(x), { variable: comparar, forma: null, grupos: null }]) : []);
    return { ...base, ...delLector };
  }, [viva.escena, delLector, comparaGuion]);
  const comparaPor = viva.escena.estado.comparar;
  const elegirForma = useCallback(
    (clave: string, e: EleccionDeForma | null) => useVivoStore.getState().elegirForma(escena.id, clave, e ?? (comparaPor ? { variable: comparaPor, forma: null, grupos: null } : null)),
    [escena.id, comparaPor],
  );
  const formas = useMemo(() => ({ elecciones, elegir: elegirForma }), [elecciones, elegirForma]);
  // Los grupos de cada pregunta con el corte de cada bloque los da la fuente de la app (`GET /fuente?filtro=`).
  const fuenteViva = useMemo((): FuenteDeEscenas => ({ ...fuente, tablero: viva.tablero, recorrido: viva.recorrido, categorias, formas }), [viva.tablero, viva.recorrido, fuente, categorias, formas]);

  // La respuesta propuesta pide sus cifras con la misma caché que el escenario; pasa a la vista cuando llegan todas.
  const vivaPropuesta = useMemo(() => (propuesta ? escenaDelPaso(ctx, escena, propuesta, s.version + 1) : null), [ctx, escena, propuesta, s.version]);
  const grupos = useMemo(() => (vivaPropuesta ? resolverEscena(vivaPropuesta.tablero, vivaPropuesta.recorrido, vivaPropuesta.escena, enVivoDe(fuenteViva)).grupos : SIN_GRUPOS), [vivaPropuesta, fuenteViva]);
  const sonda = fuente.useCargas(grupos);
  const esperan = useMemo(() => (vivaPropuesta ? bloquesQueEsperan(fuenteViva, vivaPropuesta, sonda) : NADA_ESPERA), [vivaPropuesta, fuenteViva, sonda]);
  useEffect(() => {
    if (!vivaPropuesta) return;
    const veredicto = veredictoDeLaSonda(fuenteViva, vivaPropuesta, sonda);
    if (veredicto === null) return;
    if (veredicto) rechazar(veredicto);
    else confirmar();
  }, [vivaPropuesta, sonda, fuenteViva, rechazar, confirmar]);

  const acciones = useMemo(() => (s.buscador && propia ? accionesDelBuscador(ctx, escena, vigente, paso.disposicion) : []), [s.buscador, propia, ctx, escena, vigente, paso.disposicion]);

  const hacer = useCallback(
    (h: HechoEnVivo) => {
      if (escena.clase !== null) return;
      cerrarBuscador();
      if (h.tipo === "volver") volver();
      else if (h.tipo === "estado") proponer(escena.id, h.estado, h.disposicion ? { disposicion: h.disposicion } : {});
    },
    [escena, cerrarBuscador, volver, proponer],
  );

  // Menú de una opción y tarjeta de diferencias: un clic en una opción abre su menú; filtrar es una de sus acciones.
  // La tarjeta guardada de la escena del guion (la misma caché que el escenario: no se pide dos veces).
  const useTarjeta = fuente.useTarjeta ?? SIN_TARJETA;
  const guardada = useTarjeta(escena);
  const opcion = usarOpcionEnVivo({ ctx, escena, paso, vista: viva, propia, proponer, guardada });
  const exploracion = useExploracion({ ctx, escena, hilo, propuesto, vista: viva, proponer });

  const ahora = useCallback((): ReturnType<ControlDelVivo["ahora"]> => {
    const v = useVivoStore.getState();
    const suya = v.escena === escena.id;
    const propuesto = suya && v.propuesta ? v.propuesta.hilo : null;
    return { buscador: suya && v.buscador, menu: suya && v.menu !== null, nivel: suya ? nivelDelHilo(propuesto ?? hiloDe(v, escena.id)) : "guion" };
  }, [escena.id]);

  const { causaSinGuardar, pedida } = opcion;
  const guardar = useCallback(
    (declarar = false): ResultadoDeGuardar => {
      const { documento, editar } = useTableroStore.getState();
      if (!documento) return { tipo: "no_se_puede", causa: SIN_NADA_QUE_GUARDAR };
      // La forma y los grupos elegidos en "Ver como" se guardan en cada entrada comparada.
      const r = guardarPaso({ ctx, documento, escena, paso, declarar, elecciones: useVivoStore.getState().formas[escena.id] });
      if (r.tipo === "declarar") return { tipo: "declarar", texto: textoDeDeclarar(r.variables, r.combinar, (v) => preguntas.get(v)?.nombre ?? v, (v) => preguntas.get(v)?.opciones.length ?? 0) };
      if (r.tipo === "no_se_puede") return r;
      editar(r.documento);
      // La tarjeta guardada es la misma consulta que la de la pantalla: no se vuelve a pedir.
      const nueva = r.documento.recorridos.find((x) => x.id === recorrido.id)?.pasos[r.indice]?.escena;
      const suPedido = nueva ? pedidoDeLaEscena(nueva) : null;
      if (pedida && suPedido && pedida.pedido.bloque === suPedido.bloque) sembrarTarjeta(claveDeLaTarjeta(suPedido, r.documento, useTableroStore.getState().guardado, activa), pedida.tarjeta);
      volver();
      avisar("guardada", `Escena guardada en el guion, en el lugar ${r.indice + 1}.${r.sin ? notaDeLoQueNoSeGuarda(r.sin) : ""}`);
      return { tipo: "guardada", indice: r.indice };
    },
    [paso, recorrido.id, escena, preguntas, volver, avisar, pedida, activa, ctx],
  );

  const respuestas = useRespuestas({ ctx, escenas, escena, propia, cohere });

  return {
    escenas: escenasVivas,
    fuente: fuenteViva,
    enVivo: propia && !enElGuion(hilo),
    exploracion,
    respuestas,
    calculando: propuesta !== null,
    disponible: escena.clase === null,
    buscador: s.buscador && propia,
    abrirBuscador,
    cerrarBuscador,
    acciones,
    hacer,
    alOpcion: opcion.alOpcion,
    menu: opcion.menu,
    elegirDelMenu: opcion.elegirDelMenu,
    cerrarMenu: opcion.cerrarMenu,
    tarjeta: opcion.tarjeta,
    alFicha: opcion.alFicha,
    cerrarTarjeta: opcion.cerrarTarjeta,
    guardada: opcion.guardada,
    opcionDeLaTarjeta: opcion.opcionDeLaTarjeta,
    resaltados: opcion.resaltados,
    causaSinGuardar,
    volver,
    guardar,
    mensaje: s.mensaje,
    avisar: useCallback((texto: string) => avisar("aviso", texto), [avisar]),
    callar,
    esperan,
    ahora,
    // Con ellas "Ordenar" sabe si una lista es ordinal (la escala no se ordena), como en el tablero publicado.
    preguntas,
  };
}
