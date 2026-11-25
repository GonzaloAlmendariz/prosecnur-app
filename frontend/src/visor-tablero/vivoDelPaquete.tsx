/**
 * La capacidad en vivo del tablero publicado: la misma sala de la app (`vista/SalaEnVivo.tsx`) con el gráfico en foco, el
 * hilo de pasos, deshacer y rehacer, sus fichas y el menú de esfera, pero con las cifras del paquete y no del motor.
 *
 * - El hilo de cada escena vive aquí, en el estado del componente (el visor no tiene store): se empieza limpio en cada
 *   presentación, como en la app.
 * - Todo lo que se ofrece se pregunta primero al catálogo del paquete (`catalogoDelPaquete.ts`): un filtro declarado, una
 *   comparación que alguna escena guardó, un gráfico de la página. Lo que pediría una cifra nueva se ve apagado con su
 *   causa (`fichasDelPaquete.ts`); nada se calcula ni se deriva.
 * - Una respuesta pasa a la vista cuando sus cifras se leyeron del paquete, igual que en la app cuando llegan del motor.
 * - No se pregunta, no se abre el menú de una opción ni se guarda: no hay motor ni documento.
 *
 * No importa `src/api`, `src/lib`, `src/components` ni un store (contrato `visorSinApp`).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { clavesDeLaRepisa } from "../features/dashboard/tablero/escenas/disposicion";
import { claveDeEntrada, conCargasPorPartes, resolverEscena, type GrupoDeCarga, type OpcionesDeEscena } from "../features/dashboard/tablero/escenas/entradas";
import { escenaDelPaso, type EscenaDelPaso } from "../features/dashboard/tablero/escenas/escenaDelPaso";
import type {
  CapacidadEnVivo,
  ControlDeExploracion,
  ControlDelVivo,
  EntradaDelVivo,
  FocoDeEscena,
  FuenteDeEscenas,
  MensajeDelVivo,
  UsarCargasDeEscena,
  UsarTarjetaDeEscena,
} from "../features/dashboard/tablero/escenas/fuente";
import { etiquetaDeRespuesta, limpioDeVivo, ubicar, type ContextoEnVivo, type PreguntaEnVivo } from "../features/dashboard/tablero/modelo/consultasEnVivo";
import {
  alGuion,
  crearHilo,
  disposicionAlLado,
  enElGuion,
  ESCENA_COMPLETA,
  hiloCoherente,
  irAlPaso,
  mismoPaso,
  nivelDelHilo,
  PASO_DEL_GUION,
  pasoActual,
  pasoAtras,
  pasosDelHilo,
  poner,
  puedeRehacer,
  puedeRetomar,
  rehacer,
  retomar,
  vecinoDeFoco,
  type Condiciones,
  type Disposicion,
  type Hilo,
  type NombresDelHilo,
  type Paso,
} from "../features/dashboard/tablero/modelo/exploracion";
import { escenaDelGuion } from "../features/dashboard/tablero/modelo/idDeEscenaViva";
import { POR_EL_TOTAL } from "../features/dashboard/tablero/modelo/tarjetaDeDiferencias";
import type { Escena } from "../features/dashboard/tablero/modelo/tipos";
import { AtajosDeSala } from "../features/dashboard/tablero/vista/AtajosDeSala";
import { alternandoTotal, causaDelTotal, modeloDeFichas, sinTarjetaDe } from "../features/dashboard/tablero/vista/fichas/modeloDeFichas";
import { eleccionDeLaEntrada, type EleccionDeForma } from "../features/dashboard/tablero/vista/fichas/modeloDeForma";
import { SalaEnVivo } from "../features/dashboard/tablero/vista/SalaEnVivo";
import {
  CAUSA_GRUPO_PUBLICADO,
  CAUSA_GUARDAR_PUBLICADO,
  CAUSA_TOTAL_PUBLICADO,
  causaDeLaFalta,
  faltaDeLaEscena,
  gruposConSuOrigen,
  gruposDelCatalogo,
  panelesDelCatalogo,
  type CatalogoDelPaquete,
} from "./catalogoDelPaquete";
import { causaDelPaquete, fichasDelPaquete } from "./fichasDelPaquete";

/** Lo que dice la sala si una respuesta no se pudo leer del paquete: la escena queda como estaba. */
export const CAUSA_SIN_LEER = "Esta respuesta no viene en el tablero publicado. La escena sigue como estaba.";

export type DatosDelVivoDelPaquete = {
  catalogo: CatalogoDelPaquete;
  preguntas: ReadonlyMap<string, PreguntaEnVivo>;
  nombreDe: ContextoEnVivo["nombreDe"];
  activa: string | null;
  /** Las cifras del paquete (`crearUseCargasDeOrigen`) y su tarjeta guardada (`crearUseTarjetaDeOrigen`). */
  useCargas: UsarCargasDeEscena;
  useTarjeta?: UsarTarjetaDeEscena;
  /** Lo hecho en la sala sobrevive a cerrarla (explorar el tablero y volver); sin él, cada presentación empieza limpia. */
  recuerdo?: RecuerdoDeLaSala;
};

/** Lo que la sala deja guardado al cerrarse: sus hilos de pasos. `olvidar` lo borra (terminar la presentación). */
export type RecuerdoDeLaSala = { leer: () => Estado | null; guardar: (e: Estado) => void; olvidar: () => void };

/** Un recuerdo en memoria, para quien abre y cierra la sala sobre la página. */
export function crearRecuerdoDeLaSala(): RecuerdoDeLaSala {
  let guardado: Estado | null = null;
  return {
    leer: () => guardado,
    guardar: (e) => {
      guardado = e;
    },
    olvidar: () => {
      guardado = null;
    },
  };
}

// --- Estado de la sala -------------------------------------------------------------------------------------------------

export type Estado = {
  escena: string | null;
  hilos: Readonly<Record<string, Hilo>>;
  /** Sube con cada respuesta que pasa a la vista: el escenario viaja cuando cambia. */
  version: number;
  /** El hilo como quedará cuando el paso que espera sus cifras pase a la vista. */
  propuesta: { escena: string; hilo: Hilo } | null;
  mensaje: MensajeDelVivo | null;
  /** La forma y los grupos elegidos, por escena y por la clave de cada gráfico comparado. */
  formas: Readonly<Record<string, Readonly<Record<string, EleccionDeForma>>>>;
};

const INICIAL: Estado = { escena: null, hilos: {}, version: 0, propuesta: null, mensaje: null, formas: {} };

const hiloDe = (s: Pick<Estado, "hilos">, escena: string): Hilo => s.hilos[escena] ?? crearHilo(escena);

function sinFormasDe(formas: Estado["formas"], escena: string): Estado["formas"] {
  if (!(escena in formas)) return formas;
  const { [escena]: _fuera, ...resto } = formas;
  return resto;
}

/** Otra escena: la anterior vuelve a su guion, con su hilo retomable. */
export function entrarEn(s: Estado, escena: string): Estado {
  if (s.escena === escena) return s;
  return { ...s, escena, hilos: Object.fromEntries(Object.entries(s.hilos).map(([k, h]) => [k, alGuion(h)])), propuesta: null, formas: {} };
}

/** Ir a otro lugar del hilo. Volver al guion no espera: sus cifras son las del guion. */
export function mover(s: Estado, escena: string, hilo: Hilo): Estado {
  if (enElGuion(hilo)) return { ...s, escena, hilos: { ...s.hilos, [escena]: hilo }, propuesta: null, version: s.version + 1, formas: sinFormasDe(s.formas, escena) };
  return { ...s, escena, propuesta: { escena, hilo }, mensaje: s.mensaje?.tipo === "error" ? null : s.mensaje };
}

/** Un paso nuevo con estas condiciones; el mismo que se ve no hace nada. */
export function proponer(s: Estado, escena: string, condiciones: Condiciones, disposicion: Disposicion | undefined, cohere: (p: Paso) => Paso): Estado {
  const hilo = hiloDe(s, escena);
  const actual = s.escena === escena ? pasoActual(hilo) : PASO_DEL_GUION;
  const limpias: Condiciones = { ...limpioDeVivo(condiciones), ...(condiciones.conTotal ? { conTotal: true } : {}) };
  const nuevo = cohere({ disposicion: disposicion ?? actual.disposicion, condiciones: limpias, comparacion: null });
  if (mismoPaso(nuevo, actual)) return { ...s, escena, propuesta: null };
  return mover(s, escena, poner(s.escena === escena ? hilo : alGuion(hilo), nuevo));
}

let avisos = 0;
const conAviso = (s: Estado, tipo: MensajeDelVivo["tipo"], texto: string): Estado => {
  avisos += 1;
  return { ...s, mensaje: { id: avisos, tipo, texto } };
};

/** Estado del componente que se lee sin esperar al próximo dibujo (el teclado y los gestos deciden con él). */
function useEstadoDeLaSala(recuerdo?: RecuerdoDeLaSala): [Estado, (f: (s: Estado) => Estado) => void, () => Estado] {
  // Al volver de explorar el tablero, la escena sigue en el paso donde quedó.
  const [estado, setEstado] = useState<Estado>(() => recuerdo?.leer() ?? INICIAL);
  const ref = useRef(estado);
  const cambiar = useCallback((f: (s: Estado) => Estado) => {
    const n = f(ref.current);
    if (n === ref.current) return;
    ref.current = n;
    recuerdo?.guardar(n);
    setEstado(n);
  }, [recuerdo]);
  const leer = useCallback(() => ref.current, []);
  return [estado, cambiar, leer];
}

// --- Nombres y cifras --------------------------------------------------------------------------------------------------

/** Los nombres con que se rotulan los pasos de una escena (como `useExploracion.nombresDelHilo` de la app). */
function nombresDelHilo(ctx: ContextoEnVivo, vista: EscenaDelPaso): NombresDelHilo {
  const bloque = (id: string): string => {
    const g = vista.enfocables.find((x) => x.bloque === id);
    if (g) return g.nombre;
    const u = ubicar(ctx.tablero, vista.completa.recorrido.graficos, id);
    return u ? ctx.nombreDe(u.bloque, u.pagina) : "gráfico";
  };
  const pregunta = (v: string) => ctx.preguntas.get(v)?.nombre ?? "otra pregunta";
  return {
    grafico: (clave) => vista.enfocables.find((g) => g.clave === clave)?.nombre ?? bloque(clave.slice(clave.indexOf("~") + 1)),
    pregunta,
    opcion: (v, c) => etiquetaDeRespuesta(ctx, v, c),
    grupo: (por) => (por === POR_EL_TOTAL ? null : pregunta(por)),
  };
}

/** ¿La respuesta ya tiene sus cifras? `null` si todavía se leen; si no, la causa del rechazo o "". */
function veredicto(r: ReturnType<typeof resolverEscena>, sonda: ReturnType<UsarCargasDeEscena>): string | null {
  if (sonda.calculando) return null;
  const porGrupo = conCargasPorPartes(r, sonda.porGrupo);
  const lugares = [...r.entradas, ...r.restoDePagina].map((x) => x.carga).concat(r.cifras.map((c) => c.carga));
  let causa = "";
  for (const l of lugares) {
    if (!l) continue;
    const c = porGrupo[l.grupo]?.[l.bloque];
    if (!c || c.estado === "cargando" || (c.estado === "listo" && c.esperando)) return null;
    // Un gráfico que el paquete no trae con este estado tampoco es una respuesta (revisión metodológica, F9).
    if (c.estado === "error" || c.estado === "no_publicado") causa = CAUSA_SIN_LEER;
  }
  return causa;
}

const SIN_GRUPOS: GrupoDeCarga[] = [];
const NADA_ESPERA: ReadonlySet<string> = new Set();
const SIN_ELECCIONES: Readonly<Record<string, EleccionDeForma>> = {};
const SIN_NADA = (): void => undefined;

/** Las elecciones guardadas en las entradas de una escena comparada. */
function eleccionesGuardadas(e: Escena): Record<string, EleccionDeForma> {
  const out: Record<string, EleccionDeForma> = {};
  for (const x of e.encuadre.bloques) {
    const g = eleccionDeLaEntrada(x, e.estado.comparar);
    if (g) out[claveDeEntrada(x)] = g;
  }
  return out;
}

// --- La capacidad -------------------------------------------------------------------------------------------------------

function AtajosDelPaquete({ conExpositor }: { conExpositor: boolean }) {
  return <AtajosDeSala conExpositor={conExpositor} publicado />;
}

export function crearVivoDelPaquete(d: DatosDelVivoDelPaquete): CapacidadEnVivo {
  const { catalogo, preguntas, nombreDe, activa } = d;
  const gruposDe = gruposDelCatalogo(catalogo);
  const panelesPublicados = panelesDelCatalogo(catalogo);
  const leerCifras = d.useCargas;
  // Una parte comparada de la escena viva se lee del archivo de la escena que la guardó.
  const useCargas: UsarCargasDeEscena = (grupos) => leerCifras(gruposConSuOrigen(catalogo, grupos));
  const leerTarjeta = d.useTarjeta;
  // La tarjeta guardada se busca por la escena del guion: la viva no tiene archivo propio.
  const useTarjeta: UsarTarjetaDeEscena | undefined = leerTarjeta ? (e) => leerTarjeta(e.id === escenaDelGuion(e.id) ? e : { ...e, id: escenaDelGuion(e.id) }) : undefined;

  // Al leerse los archivos de las escenas la capacidad se vuelve a crear con el catálogo completo: todo lo que depende de él
  // lo lleva en sus dependencias, porque los memos de la sala sobreviven a ese cambio.
  function usarVivoDelPaquete({ fuente, escenas, indice }: EntradaDelVivo): ControlDelVivo {
    const escena = escenas[Math.max(0, Math.min(escenas.length - 1, indice))];
    const [s, cambiar, leer] = useEstadoDeLaSala(d.recuerdo);
    useEffect(() => cambiar((x) => entrarEn(x, escena.id)), [escena.id, cambiar]);
    const propia = s.escena === escena.id;
    const clase = escena.clase !== null;
    const { tablero, recorrido } = fuente;
    const ctx = useMemo((): ContextoEnVivo => ({ tablero, recorrido, activa, preguntas, nombreDe }), [tablero, recorrido, preguntas, nombreDe]);

    const cohere = useCallback((p: Paso): Paso => escenaDelPaso(ctx, escena, p, 0).paso, [ctx, escena]);
    const crudo = s.hilos[escena.id];
    const hilo = useMemo(() => (crudo ? hiloCoherente(crudo, cohere) : crearHilo(escena.id)), [crudo, cohere, escena.id]);
    const paso = propia ? pasoActual(hilo) : PASO_DEL_GUION;
    const propuesto = propia && s.propuesta?.escena === escena.id ? s.propuesta.hilo : null;
    const propuesta = propuesto ? pasoActual(propuesto) : null;
    const viva = useMemo(() => escenaDelPaso(ctx, escena, paso, s.version), [ctx, escena, paso, s.version]);
    const escenasVivas = useMemo(() => (viva.escena === escena ? escenas : escenas.map((e, i) => (i === indice ? viva.escena : e))), [viva, escena, escenas, indice]);
    const categorias = useMemo(() => {
      const delPaquete = Object.fromEntries([...preguntas.values()].map((p) => [p.variable, Object.fromEntries(p.opciones.map((o) => [o.codigo, o.etiqueta]))]));
      return { ...delPaquete, ...(fuente.categorias ?? {}) };
    }, [fuente.categorias, preguntas]);

    // La forma y los grupos: lo guardado en cada entrada y, encima, lo elegido en la sala.
    const delLector = (propia ? s.formas[escena.id] : undefined) ?? SIN_ELECCIONES;
    const elecciones = useMemo(() => ({ ...eleccionesGuardadas(viva.escena), ...delLector }), [viva.escena, delLector]);
    const opciones = useMemo((): OpcionesDeEscena => ({ gruposDe, panelesPublicados, elecciones }), [gruposDe, panelesPublicados, elecciones]);
    const comparaPor = viva.escena.estado.comparar;
    const avisar = useCallback((texto: string) => cambiar((x) => conAviso(x, "aviso", texto)), [cambiar]);
    const eleccionPedida = useCallback((e: EleccionDeForma | null) => e ?? (comparaPor ? { variable: comparaPor, forma: null, grupos: null } : null), [comparaPor]);
    // Unos grupos o una forma que el paquete no guardó (un gráfico que se pide grupo por grupo) no se eligen: no hay sus
    // cifras. La esfera lo pregunta antes de ofrecerlo, para verse apagada con esta causa.
    const causaDeLaForma = useCallback(
      (clave: string, e: EleccionDeForma | null): string | null => {
        const nueva = eleccionPedida(e);
        const con = { ...elecciones, ...(nueva ? { [clave]: nueva } : {}) };
        const falta = faltaDeLaEscena(catalogo, resolverEscena(viva.tablero, viva.recorrido, viva.escena, { ...opciones, elecciones: con }));
        return falta && falta !== "cargando" ? (falta === "comparar" ? CAUSA_GRUPO_PUBLICADO : causaDeLaFalta(falta)) : null;
      },
      [eleccionPedida, elecciones, viva, opciones, catalogo],
    );
    const elegirForma = useCallback(
      (clave: string, e: EleccionDeForma | null) => {
        const causa = causaDeLaForma(clave, e);
        if (causa) return avisar(causa);
        const nueva = eleccionPedida(e);
        cambiar((x) => {
          const { [clave]: _previa, ...resto } = x.formas[escena.id] ?? {};
          return { ...x, formas: { ...x.formas, [escena.id]: nueva ? { ...resto, [clave]: nueva } : resto } };
        });
      },
      [causaDeLaForma, eleccionPedida, avisar, cambiar, escena.id],
    );
    const formas = useMemo(() => ({ elecciones, elegir: elegirForma, causaDe: causaDeLaForma }), [elecciones, elegirForma, causaDeLaForma]);
    const fuenteViva = useMemo(
      (): FuenteDeEscenas => ({ ...fuente, tablero: viva.tablero, recorrido: viva.recorrido, categorias, formas, useCargas, ...(useTarjeta ? { useTarjeta } : {}), gruposDe, panelesPublicados }),
      [fuente, viva.tablero, viva.recorrido, categorias, formas, useCargas, useTarjeta, gruposDe, panelesPublicados],
    );

    // Lo que el paquete no trae para un paso: su causa, o `null`.
    const causaDe = useMemo(() => causaDelPaquete(ctx, escena, catalogo, opciones, paso.disposicion), [ctx, escena, catalogo, opciones, paso.disposicion]);

    // La respuesta propuesta lee sus cifras del paquete; pasa a la vista cuando están todas.
    const vivaPropuesta = useMemo(() => (propuesta ? escenaDelPaso(ctx, escena, propuesta, s.version + 1) : null), [ctx, escena, propuesta, s.version]);
    const resueltaPropuesta = useMemo(() => (vivaPropuesta ? resolverEscena(vivaPropuesta.tablero, vivaPropuesta.recorrido, vivaPropuesta.escena, opciones) : null), [vivaPropuesta, opciones]);
    const sonda = useCargas(resueltaPropuesta?.grupos ?? SIN_GRUPOS);
    const esperan = useMemo(() => {
      if (!resueltaPropuesta) return NADA_ESPERA;
      const porGrupo = conCargasPorPartes(resueltaPropuesta, sonda.porGrupo);
      const out = new Set<string>();
      for (const x of [...resueltaPropuesta.entradas, ...resueltaPropuesta.restoDePagina]) {
        const c = x.carga ? porGrupo[x.carga.grupo]?.[x.carga.bloque] : undefined;
        if (x.carga && (!c || c.estado === "cargando" || (c.estado === "listo" && c.esperando))) out.add(x.entrada.bloque);
      }
      return out;
    }, [resueltaPropuesta, sonda]);
    useEffect(() => {
      if (!resueltaPropuesta) return;
      const v = veredicto(resueltaPropuesta, sonda);
      if (v === null) return;
      cambiar((x) => {
        if (!x.propuesta) return x;
        if (v) return conAviso({ ...x, propuesta: null }, "error", v);
        return { ...x, hilos: { ...x.hilos, [x.propuesta.escena]: x.propuesta.hilo }, propuesta: null, version: x.version + 1 };
      });
    }, [resueltaPropuesta, sonda, cambiar]);

    // --- El hilo de pasos ---
    const proponerPaso = useCallback((condiciones: Condiciones, disposicion?: Disposicion) => cambiar((x) => proponer(x, escena.id, condiciones, disposicion, cohere)), [cambiar, escena.id, cohere]);
    const nombres = useMemo(() => nombresDelHilo(ctx, viva), [ctx, viva]);
    const { enfocables, visibles, pareja, titulo } = viva;
    const claves = useMemo(() => enfocables.map((g) => g.clave), [enfocables]);
    const nivel = clase ? "guion" : nivelDelHilo(propuesto ?? hilo);
    const pasos = useMemo(() => pasosDelHilo(hilo, nombres), [hilo, nombres]);
    const foco = useMemo((): FocoDeEscena | null => {
      if (!visibles.length) return null;
      const dd = viva.paso.disposicion;
      const opcionDe = (k: string) => (dd.tipo === "relacion" && k === dd.origen ? etiquetaDeRespuesta(ctx, dd.variable, dd.codigo) : null);
      return {
        claves: visibles,
        relacion: dd.tipo === "relacion" && visibles.length > 1,
        titulo,
        repisa: clavesDeLaRepisa(claves, visibles, pareja).flatMap((k) => enfocables.filter((g) => g.clave === k).map((g) => ({ clave: k, nombre: g.nombre, tipo: g.tipo, opcion: opcionDe(k) }))),
      };
    }, [viva, visibles, pareja, titulo, claves, enfocables, ctx]);
    const fichas = useMemo(() => (visibles.length ? fichasDelPaquete(modeloDeFichas({ ctx, escena, vista: viva }), { ctx, escena, vista: viva, causaDe }) : []), [visibles.length, ctx, escena, viva, causaDe]);
    const ir = useCallback(
      (f: (h: Hilo) => Hilo): boolean => {
        const x = leer();
        if (x.propuesta?.escena === escena.id) return false;
        const actual = hiloDe(x, escena.id);
        const destino = f(actual);
        if (destino !== actual) cambiar((y) => mover(y, escena.id, destino));
        return destino !== actual;
      },
      [leer, cambiar, escena.id],
    );
    const enFoco = paso.disposicion.tipo === "foco" ? paso.disposicion.clave : null;
    const hayVecino = useCallback((sentido: 1 | -1) => enFoco !== null && !viva.escena.estado.diferencias && vecinoDeFoco(claves, enFoco, sentido) !== null, [enFoco, viva.escena.estado.diferencias, claves]);
    const enfocar = useCallback((clave: string) => {
      if (!clase && claves.includes(clave)) proponerPaso(paso.condiciones, { tipo: "foco", clave });
    }, [clase, claves, proponerPaso, paso.condiciones]);
    const volver = useCallback(() => {
      const x = leer();
      if (x.escena === null) return;
      const h = hiloDe(x, x.escena);
      if (enElGuion(h)) cambiar((y) => ({ ...y, propuesta: null, formas: sinFormasDe(y.formas, x.escena ?? "") }));
      else cambiar((y) => mover(y, x.escena ?? "", alGuion(h)));
    }, [leer, cambiar]);

    const exploracion: ControlDeExploracion = {
      nivel,
      pasos,
      foco,
      enfocables: claves,
      fichas,
      hacer: (h) => {
        if (clase) return;
        if (h.tipo === "estado") proponerPaso(h.estado, h.disposicion);
        else if (h.tipo === "foco") proponerPaso(paso.condiciones, { tipo: "foco", clave: h.clave });
      },
      alternarTotal: () => {
        if (clase) return null;
        const causa = paso.condiciones.conTotal ? null : (causaDelTotal(viva) ?? CAUSA_TOTAL_PUBLICADO);
        if (causa === null) proponerPaso(alternandoTotal(paso.condiciones));
        return causa;
      },
      alLado: (clave) => {
        if (clase || !claves.includes(clave)) return;
        // Desde la repisa también se pregunta al paquete: el gráfico puede no viajar con este filtro.
        const estado = sinTarjetaDe(paso.condiciones, escena);
        const disposicion = disposicionAlLado(paso.disposicion, clave);
        const causa = causaDe({ tipo: "estado", estado, disposicion });
        if (causa) avisar(causa);
        else proponerPaso(estado, disposicion);
      },
      puede: propuesto ? { atras: true, rehacer: false, retomar: false } : { atras: hilo.cursor > 0, rehacer: puedeRehacer(hilo), retomar: puedeRetomar(hilo) },
      enfocar,
      escenaCompleta: () => proponerPaso(paso.condiciones, ESCENA_COMPLETA),
      hayVecino,
      otroGrafico: (sentido) => {
        const k = enFoco === null || !hayVecino(sentido) ? null : vecinoDeFoco(claves, enFoco, sentido);
        if (k) enfocar(k);
        return k !== null;
      },
      // Con una respuesta leyéndose, deshacer es dejar de esperarla.
      atras: () => {
        if (leer().propuesta?.escena === escena.id) {
          cambiar((x) => ({ ...x, propuesta: null }));
          return true;
        }
        return ir(pasoAtras);
      },
      rehacer: () => void ir(rehacer),
      retomar: () => void ir(retomar),
      irAlPaso: (i) => void ir((h) => irAlPaso(h, i)),
      volverAlGuion: volver,
    };

    const resaltada = paso.condiciones.resaltada;
    const resaltados = useMemo(() => (resaltada ? { [resaltada.bloque]: { variable: resaltada.variable, codigo: resaltada.codigo } } : {}), [resaltada]);
    const ahora = useCallback((): ReturnType<ControlDelVivo["ahora"]> => {
      const x = leer();
      const suya = x.escena === escena.id;
      const p = suya && x.propuesta ? x.propuesta.hilo : null;
      return { buscador: false, menu: false, nivel: suya ? nivelDelHilo(p ?? hiloDe(x, escena.id)) : "guion" };
    }, [leer, escena.id]);
    const callar = useCallback(() => cambiar((x) => (x.mensaje ? { ...x, mensaje: null } : x)), [cambiar]);

    return {
      escenas: escenasVivas,
      fuente: fuenteViva,
      enVivo: propia && !enElGuion(hilo),
      exploracion,
      respuestas: { total: 0, listar: () => [], abrir: () => null, anclar: SIN_NADA, guardar: () => ({ tipo: "no_se_puede", causa: CAUSA_GUARDAR_PUBLICADO }) },
      calculando: propuesta !== null,
      disponible: !clase,
      buscador: false,
      abrirBuscador: SIN_NADA,
      cerrarBuscador: SIN_NADA,
      acciones: [],
      hacer: (h) => {
        if (clase) return;
        if (h.tipo === "volver") volver();
        else if (h.tipo === "estado") proponerPaso(h.estado, h.disposicion);
      },
      alOpcion: SIN_NADA,
      menu: null,
      elegirDelMenu: SIN_NADA,
      cerrarMenu: SIN_NADA,
      tarjeta: null,
      alFicha: SIN_NADA,
      cerrarTarjeta: SIN_NADA,
      guardada: null,
      opcionDeLaTarjeta: null,
      resaltados,
      causaSinGuardar: CAUSA_GUARDAR_PUBLICADO,
      preguntas,
      volver,
      guardar: () => ({ tipo: "no_se_puede", causa: CAUSA_GUARDAR_PUBLICADO }),
      mensaje: s.mensaje,
      avisar,
      callar,
      esperan,
      ahora,
    };
  }

  return { usar: usarVivoDelPaquete, Componente: SalaEnVivo, Atajos: AtajosDelPaquete, activa };
}
