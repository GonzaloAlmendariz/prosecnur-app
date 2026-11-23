/**
 * Estado de "responder en vivo" en Presentar (contrato de escenas, 4.1): lo hecho sobre la escena que está en
 * pantalla para contestar una pregunta del público. Es estado de la interfaz: no se escribe en el documento, no marca
 * el proyecto como modificado y no va en la dirección. "Volver al guion" lo borra y pasar a otra escena lo descarta.
 * Solo "Guardar como escena" escribe, con un cambio normal del documento (`useTableroStore.editar`).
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

import { resolverEscena, type GrupoDeCarga } from "../escenas/entradas";
import type { ControlDelVivo, EntradaDelVivo, FuenteDeEscenas, MensajeDelVivo, ResultadoDeGuardar } from "../escenas/fuente";
import { rotuloPropioDelFiltro, rotulosDelBloque } from "../modelo/bases";
import {
  conectar,
  escenaEnVivo,
  excedeElTope,
  hayVivo,
  preguntasEnVivo,
  rotuloDeFiltroEnVivo,
  SIN_VIVO,
  type ContextoEnVivo,
  type EstadoEnVivo,
  type PreguntaEnVivo,
} from "../modelo/consultasEnVivo";
import { guardarLoEnVivo, textoDeDeclarar } from "../modelo/escenaDeLoEnVivo";
import type { Bloque, Escena, Pagina } from "../modelo/tipos";
import { tituloCortoDelBloque } from "../recorridos/laminasDePartida";
import { accionesDelBuscador, type HechoEnVivo } from "../vista/accionesDelBuscador";
import { CAUSA_GENERAL } from "./causaDeError";
import { AVISO_SIN_SEGUNDO_FILTRO } from "./resolverConTope";
import { useTableroStore } from "./useTableroStore";

const igual = (a: EstadoEnVivo, b: EstadoEnVivo): boolean => JSON.stringify(a) === JSON.stringify(b);

type VivoState = {
  /** Escena del guion a la que pertenece lo hecho en vivo. */
  escena: string | null;
  /** Lo que se ve. */
  vigente: EstadoEnVivo;
  /** Sube con cada respuesta que pasa a la vista: el escenario viaja cuando cambia. */
  version: number;
  /** Respuesta que espera sus cifras. */
  propuesta: EstadoEnVivo | null;
  buscador: boolean;
  mensaje: MensajeDelVivo | null;
  /** Otra escena: lo hecho en vivo en la anterior se descarta. El aviso, si lo hay, se queda. */
  entrarEn: (escena: string) => void;
  proponer: (escena: string, estado: EstadoEnVivo) => void;
  confirmar: () => void;
  rechazar: (causa: string) => void;
  volver: () => void;
  abrirBuscador: () => void;
  cerrarBuscador: () => void;
  avisar: (tipo: MensajeDelVivo["tipo"], texto: string) => void;
  callar: () => void;
  reiniciar: () => void;
};

const INICIAL = { escena: null, vigente: SIN_VIVO, version: 0, propuesta: null, buscador: false, mensaje: null };

let avisos = 0;

export const useVivoStore = create<VivoState>((set, get) => ({
  ...INICIAL,
  entrarEn: (escena) => {
    if (get().escena === escena) return;
    set({ escena, vigente: SIN_VIVO, propuesta: null, buscador: false });
  },
  proponer: (escena, estado) => {
    const s = get();
    const vigente = s.escena === escena ? s.vigente : SIN_VIVO;
    if (igual(estado, vigente)) {
      set({ escena, propuesta: null });
      return;
    }
    // Volver a la escena del guion no espera: sus cifras son las del guion.
    if (!hayVivo(estado)) {
      set({ escena, vigente: SIN_VIVO, propuesta: null, version: s.version + 1 });
      return;
    }
    set({ escena, propuesta: estado, mensaje: s.mensaje?.tipo === "error" ? null : s.mensaje });
  },
  confirmar: () => {
    const s = get();
    if (!s.propuesta) return;
    set({ vigente: s.propuesta, propuesta: null, version: s.version + 1 });
  },
  rechazar: (causa) => {
    avisos += 1;
    set({ propuesta: null, mensaje: { id: avisos, tipo: "error", texto: causa } });
  },
  volver: () => {
    const s = get();
    if (!hayVivo(s.vigente) && !s.propuesta) return;
    set({ vigente: SIN_VIVO, propuesta: null, version: s.version + 1, buscador: false });
  },
  abrirBuscador: () => set({ buscador: true }),
  cerrarBuscador: () => set({ buscador: false }),
  avisar: (tipo, texto) => {
    avisos += 1;
    set({ mensaje: { id: avisos, tipo, texto } });
  },
  callar: () => set({ mensaje: null }),
  reiniciar: () => set({ ...INICIAL }),
}));

const SIN_GRUPOS: GrupoDeCarga[] = [];
const SIN_VARIABLES: never[] = [];
const NADA_ESPERA: ReadonlySet<string> = new Set();

/**
 * La causa que dice el aviso de una respuesta que el motor no pudo calcular. La de un error conocido la traduce
 * `causaDeError.ts`; un fallo sin causa conocida (un error interno del motor, sin conexión) no tiene más que decir que
 * eso, y el aviso lo dice junto con lo que pasa con la escena.
 */
export const CAUSA_INTERNA_EN_VIVO = "Esta respuesta no se pudo calcular por un error interno. La escena sigue como estaba.";
export const causaEnVivo = (mensaje: string | undefined): string => (!mensaje || mensaje === CAUSA_GENERAL ? CAUSA_INTERNA_EN_VIVO : mensaje);

/** Bloques (por id) de la respuesta propuesta que todavía esperan sus cifras. */
export function bloquesQueEsperan(fuente: FuenteDeEscenas, viva: { escena: Escena; recorrido: FuenteDeEscenas["recorrido"] }, sonda: ReturnType<FuenteDeEscenas["useCargas"]>): Set<string> {
  const r = resolverEscena(fuente.tablero, viva.recorrido, viva.escena);
  const out = new Set<string>();
  for (const x of [...r.entradas, ...r.restoDePagina]) {
    if (!x.carga) continue;
    const c = sonda.porGrupo[x.carga.grupo]?.[x.carga.bloque];
    if (!c || c.estado === "cargando" || (c.estado === "listo" && c.esperando)) out.add(x.entrada.bloque);
  }
  for (const c of r.cifras) {
    if (!c.carga || !c.entrada) continue;
    const k = sonda.porGrupo[c.carga.grupo]?.[c.carga.bloque];
    if (!k || k.estado === "cargando" || (k.estado === "listo" && k.esperando)) out.add(c.entrada.entrada.bloque);
  }
  return out;
}

/** ¿La respuesta propuesta ya tiene todas sus cifras? `null` si todavía espera; si no, la causa del rechazo o "". */
export function veredictoDeLaSonda(fuente: FuenteDeEscenas, viva: { escena: Escena; recorrido: FuenteDeEscenas["recorrido"] }, sonda: ReturnType<FuenteDeEscenas["useCargas"]>): string | null {
  if (sonda.calculando) return null;
  const r = resolverEscena(fuente.tablero, viva.recorrido, viva.escena);
  const lugares = [...r.entradas, ...r.restoDePagina].map((x) => x.carga).concat(r.cifras.map((c) => c.carga));
  let causa = "";
  for (const l of lugares) {
    if (!l) continue;
    const c = sonda.porGrupo[l.grupo]?.[l.bloque];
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
  const { entrarEn, proponer, confirmar, rechazar, volver, abrirBuscador, cerrarBuscador, avisar, callar } = s;
  useEffect(() => {
    entrarEn(escena.id);
  }, [escena.id, entrarEn]);
  const propia = s.escena === escena.id;
  const vigente = propia ? s.vigente : SIN_VIVO;
  const propuesta = propia ? s.propuesta : null;

  const { tablero, recorrido } = fuente;
  const variables = useTableroStore((x) => x.fuente?.variables) ?? SIN_VARIABLES;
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
    return { tablero, recorrido, activa, preguntas, nombreDe };
  }, [tablero, recorrido, activa, preguntas]);

  const viva = useMemo(() => escenaEnVivo(ctx, escena, vigente, s.version), [ctx, escena, vigente, s.version]);
  const escenasVivas = useMemo(() => (viva.escena === escena ? escenas : escenas.map((e, i) => (i === indice ? viva.escena : e))), [viva, escena, escenas, indice]);
  // Las fichas de un filtro puesto en vivo nombran su opción con las de la fuente de preguntas ("Sexo: Mujer").
  const categorias = useMemo(() => {
    const deLaFuente = Object.fromEntries([...preguntas.values()].map((p) => [p.variable, Object.fromEntries(p.opciones.map((o) => [o.codigo, o.etiqueta]))]));
    return { ...deLaFuente, ...(fuente.categorias ?? {}) };
  }, [preguntas, fuente.categorias]);
  const fuenteViva = useMemo((): FuenteDeEscenas => ({ ...fuente, recorrido: viva.recorrido, categorias }), [viva.recorrido, fuente, categorias]);

  // La respuesta propuesta pide sus cifras con la misma caché que el escenario; pasa a la vista cuando llegan todas.
  const vivaPropuesta = useMemo(() => (propuesta ? escenaEnVivo(ctx, escena, propuesta, s.version + 1) : null), [ctx, escena, propuesta, s.version]);
  const grupos = useMemo(() => (vivaPropuesta ? resolverEscena(tablero, vivaPropuesta.recorrido, vivaPropuesta.escena).grupos : SIN_GRUPOS), [vivaPropuesta, tablero]);
  const sonda = fuente.useCargas(grupos);
  const esperan = useMemo(() => (vivaPropuesta ? bloquesQueEsperan(fuente, vivaPropuesta, sonda) : NADA_ESPERA), [vivaPropuesta, fuente, sonda]);
  useEffect(() => {
    if (!vivaPropuesta) return;
    const veredicto = veredictoDeLaSonda(fuente, vivaPropuesta, sonda);
    if (veredicto === null) return;
    if (veredicto) rechazar(veredicto);
    else confirmar();
  }, [vivaPropuesta, sonda, fuente, rechazar, confirmar]);

  const acciones = useMemo(() => (s.buscador && propia ? accionesDelBuscador(ctx, escena, vigente) : []), [s.buscador, propia, ctx, escena, vigente]);

  const hacer = useCallback(
    (h: HechoEnVivo) => {
      if (escena.clase !== null) return;
      cerrarBuscador();
      if (h.tipo === "volver") volver();
      else if (h.tipo === "estado") proponer(escena.id, h.estado);
    },
    [escena, cerrarBuscador, volver, proponer],
  );

  const alOpcion = useCallback(
    (op: { variable: string; codigo: string }) => {
      if (escena.clase !== null) return;
      const p = preguntas.get(op.variable);
      // Solo una pregunta de respuesta única filtra (en modo estricto, solo un filtro declarado).
      if (!p?.corte || (tablero.proteccion === "estricta" && !tablero.cortes.variables.includes(op.variable))) return;
      const siguiente = conectar(escena, vigente, op);
      if (igual(siguiente, vigente)) return;
      if (excedeElTope(ctx, escenaEnVivo(ctx, escena, siguiente))) {
        avisar("error", `Para filtrar por ${rotuloDeFiltroEnVivo(tablero, preguntas, op)} quita un filtro: una cifra admite dos preguntas entre filtros y comparación.`);
        return;
      }
      proponer(escena.id, siguiente);
    },
    [escena, preguntas, tablero, vigente, ctx, avisar, proponer],
  );

  const ahora = useCallback(() => {
    const v = useVivoStore.getState();
    const suya = v.escena === escena.id;
    return { buscador: suya && v.buscador, fuera: suya && (hayVivo(v.vigente) || v.propuesta !== null) };
  }, [escena.id]);

  const guardar = useCallback(
    (declarar = false): ResultadoDeGuardar => {
      const { documento, editar } = useTableroStore.getState();
      if (!documento || !hayVivo(vigente)) return { tipo: "no_se_puede", causa: "No hay nada respondido en vivo que guardar." };
      const r = guardarLoEnVivo(documento, recorrido.id, escena.id, viva, { declarar, preguntas });
      if (r.tipo === "declarar") return { tipo: "declarar", texto: textoDeDeclarar(r.variables, r.combinar, (v) => preguntas.get(v)?.nombre ?? v, (v) => preguntas.get(v)?.opciones.length ?? 0) };
      if (r.tipo === "no_se_puede") return r;
      editar(r.documento);
      volver();
      avisar("guardada", `Escena guardada en el guion, en el lugar ${r.indice + 1}.`);
      return { tipo: "guardada", indice: r.indice };
    },
    [vigente, recorrido.id, escena.id, viva, preguntas, volver, avisar],
  );

  return {
    escenas: escenasVivas,
    fuente: fuenteViva,
    enVivo: hayVivo(vigente),
    calculando: propuesta !== null,
    disponible: escena.clase === null,
    buscador: s.buscador && propia,
    abrirBuscador,
    cerrarBuscador,
    acciones,
    hacer,
    alOpcion,
    volver,
    guardar,
    mensaje: s.mensaje,
    callar,
    esperan,
    ahora,
  };
}
