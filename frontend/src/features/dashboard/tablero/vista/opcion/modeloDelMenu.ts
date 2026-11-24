/**
 * Menú de una opción en Presentar (diseño `docs/qa/diseno-menu-de-opcion-2026-11-23.md`, "Menú de una opción";
 * prototipo aprobado, `presentar.js`, `abrirMenu`): lo que se puede hacer con la respuesta que se pulsó en un gráfico de
 * la escena, en el orden del diseño, con cada acción que no aplica apagada y su causa.
 *
 * - Comparar por: los cortes declarados del tablero (decisión 2a), sin la pregunta de la propia opción; en un gráfico
 *   partido por grupos, su propio grupo va primero. Con el total y Con otra respuesta debajo.
 * - Filtrar los demás gráficos (o Quitar el filtro), Resaltar (o Quitar el resaltado), Traer un gráfico y Ver la base.
 * - Guardar como escena, solo fuera del guion.
 *
 * Tope de dos preguntas por cifra (ADR 0151 §7): para un grupo se cuentan los filtros de la escena (los fijos del
 * bloque y de la página, los del guion y los de en vivo) sin el de la propia pregunta ni el del grupo, más el grupo.
 *
 * Ninguna cifra se calcula: la cabecera y "Ver la base" escriben lo que el motor publicó en la celda pulsada.
 *
 * Archivo puro: lo prueba `modeloDelMenu.test.ts`.
 */

import { territorioDePagina } from "../../modelo/bases";
import {
  causaDeNoGuardar,
  conectar,
  conResaltada,
  entradaDeLaTarjeta,
  escenaEnVivo,
  excedeElTope,
  filtroEnVivo,
  hayVivo,
  puedeTraer,
  rotuloDeFiltroEnVivo,
  ubicar,
  type ContextoEnVivo,
  type EstadoEnVivo,
} from "../../modelo/consultasEnVivo";
import { fijosDe } from "../../modelo/corteDeBloque";
import type { ComparacionDeTarjeta, Disposicion } from "../../modelo/exploracion";
import { ESCENA_COMPLETA } from "../../modelo/exploracion";
import { formatoCasos, formatoConteoYPorcentaje, formatoPorcentaje } from "../../modelo/formato";
import { filtrosDelLado } from "../../modelo/maquetas";
import { POR_EL_TOTAL } from "../../modelo/tarjetaDeDiferencias";
import type { Escena, Filtro } from "../../modelo/tipos";
import { accionesDelBuscador } from "../accionesDelBuscador";

// --- Entrada -------------------------------------------------------------------------------------

/** La opción pulsada, con lo que el motor publicó en su celda. */
export type OpcionDelMenu = {
  /** Id del bloque (o del gráfico propio o traído) donde se pulsó. */
  bloque: string;
  /** En una comparación, el lado del gráfico pulsado. */
  lado: "a" | "b" | null;
  variable: string;
  codigo: string;
  /** Rótulo de la opción tal como lo dibuja el gráfico (sin el del grupo). */
  etiqueta: string;
  /** Grupo de la celda en un gráfico partido por grupos (escala apilada, mapa de calor). */
  segmento: Filtro | null;
  etiquetaSegmento: string | null;
  /** Proporción publicada en la celda (0 a 1), o `null`. */
  valor: number | null;
  /** Casos de la celda, si el motor los publica. */
  n: number | null;
  /** Base de la cifra: la del grupo en un gráfico partido, la del gráfico en los demás. */
  base: number | null;
  /** La fila reúne varias opciones ("Otros", un extremo): no se compara ni sirve como filtro. */
  agrupacion?: boolean;
};

export type { ComparacionDeTarjeta } from "../../modelo/exploracion";

export type EntradaDelMenu = {
  ctx: ContextoEnVivo;
  /** La escena del guion. */
  escena: Escena;
  /** Lo hecho en vivo que se ve. */
  vivo: EstadoEnVivo;
  /** Comparación de la tarjeta abierta, si hay una. */
  comparacion: ComparacionDeTarjeta | null;
  opcion: OpcionDelMenu;
  /** Qué se ve: en foco, filtrar o traer vuelve a la escena completa, donde están los demás gráficos. */
  disposicion?: Disposicion;
  /** Claves de los gráficos enfocables de la escena y la del pulsado. */
  enfocables?: readonly string[];
  clave?: string;
};

// --- Salida --------------------------------------------------------------------------------------

/** Ícono de cada acción (el componente lo traduce al del shim de íconos). */
export type IconoDelMenu = "foco" | "comparar" | "total" | "otra" | "filtro" | "resaltar" | "grafico" | "base" | "guardar";

export type HechoDelMenu =
  /** Abre (o cambia) la tarjeta de diferencias de la opción. */
  | { tipo: "tarjeta"; por: string; otra: string | null }
  /** Otra respuesta en vivo (filtrar, resaltar, traer un gráfico). */
  | { tipo: "estado"; estado: EstadoEnVivo; disposicion?: Disposicion }
  /** Pone el gráfico pulsado en foco. */
  | { tipo: "foco"; clave: string }
  | { tipo: "guardar" };

export type SubmenuDelMenu = { titulo: string; acciones?: AccionDelMenu[]; datos?: [string, string][] };

export type AccionDelMenu = {
  clave: string;
  texto: string;
  icono?: IconoDelMenu;
  /** Apagada: por qué no se puede. */
  causa: string | null;
  /** Elegida (fichas de grupo y Con el total con la tarjeta abierta). */
  pulsada?: boolean;
  hecho?: HechoDelMenu;
  sub?: SubmenuDelMenu;
};

export type GrupoDelMenu = {
  clave: string;
  rotulo?: string;
  /** El grupo de comparar: va primero y con más peso. */
  principal?: boolean;
  fichas?: AccionDelMenu[];
  acciones: AccionDelMenu[];
  /** Causa común dicha una vez bajo las fichas (ningún grupo cabe). */
  aviso?: string | null;
};

export type CabeceraDelMenu = { titulo: string; valor: string; detalle: string; extra: string | null };

export type ModeloDelMenu = { cabecera: CabeceraDelMenu; grupos: GrupoDelMenu[] };

// --- Causas --------------------------------------------------------------------------------------

export const CAUSA_DEL_TOPE = "Con dos filtros no cabe otra pregunta.";
export const CAUSA_FILTRO_DEL_GUION = "La escena ya tiene ese filtro.";
export const CAUSA_CUATRO_GRAFICOS = "La escena ya tiene cuatro gráficos.";
export const CAUSA_SIN_FILTRO = "Solo una pregunta de respuesta única sirve como filtro.";
export const CAUSA_AGRUPACION = "Una agrupación de opciones no se compara.";
export const CAUSA_AGRUPACION_FILTRO = "Una agrupación de opciones no sirve como filtro.";
export const CAUSA_SIN_OTRO_GRAFICO = "No hay otro gráfico en la escena.";
export const CAUSA_SIN_FOCO = "Una cifra o un texto no se pone en foco.";
export const CAUSA_PAGINA = "La vista general de la página no recibe gráficos traídos.";
export const CAUSA_COMPARACION = "Una comparación muestra dos gráficos.";

// --- Reglas --------------------------------------------------------------------------------------

/** Medidas cuyo gráfico muestra las opciones de una pregunta: una opción se compara entre grupos. */
const MEDIDAS_DE_OPCIONES = new Set(["frecuencia", "multiple", "cruce"]);

/** ¿La opción pulsada es la respuesta a una pregunta del gráfico (y no un distrito de un mapa o un grupo)? */
export function seCompara(ctx: ContextoEnVivo, viva: { recorrido: EscenaViva["recorrido"] }, opcion: Pick<OpcionDelMenu, "bloque" | "variable">): boolean {
  const u = ubicar(ctx.tablero, viva.recorrido.graficos, opcion.bloque);
  const c = u?.bloque.consulta;
  return !!c && MEDIDAS_DE_OPCIONES.has(c.medida) && c.variables.includes(opcion.variable);
}

type EscenaViva = ReturnType<typeof escenaEnVivo>;

/** Variables de los filtros que pesan sobre la cifra de la opción: los fijos del bloque y de su página, los de la escena y los de en vivo. */
export function variablesDelCorte(ctx: ContextoEnVivo, viva: EscenaViva, bloque: string, lado: "a" | "b" | null): Set<string> {
  const u = ubicar(ctx.tablero, viva.recorrido.graficos, bloque);
  const deLaEscena = corteDeLaTarjeta(viva, bloque, lado);
  const fijos = u ? fijosDe(u.bloque, u.pagina, territorioDePagina(ctx.tablero, u.pagina, ctx.activa)) : [];
  return new Set([...fijos, ...deLaEscena].map((f) => f.variable));
}

/** Los filtros de la escena y de en vivo con que se pide la tarjeta (los fijos los pone el motor con el bloque). */
export function corteDeLaTarjeta(viva: EscenaViva, bloque: string, lado: "a" | "b" | null): Filtro[] {
  return filtrosDelLado(viva.escena.estado.filtro, entradaDeLaTarjeta(viva.escena, { bloque, lado })?.filtro ?? []);
}

/** Por qué no se puede comparar la opción por `grupo`, o `null`. */
export function causaDelGrupo(corte: ReadonlySet<string>, propia: string, grupo: string): string | null {
  const otras = [...corte].filter((v) => v !== propia && v !== grupo).length;
  return otras + 1 > 2 ? CAUSA_DEL_TOPE : null;
}

/** Los grupos que ofrece "Comparar por": los cortes declarados que sirven como grupo, sin la propia pregunta. */
export function gruposDeComparar(ctx: ContextoEnVivo, propia: string, primero: string | null): string[] {
  const lista = ctx.tablero.cortes.variables.filter((v) => v !== propia && ctx.preguntas.get(v)?.corte === true);
  return primero && lista.includes(primero) ? [primero, ...lista.filter((v) => v !== primero)] : lista;
}

const nombreDe = (ctx: ContextoEnVivo, variable: string): string => ctx.preguntas.get(variable)?.nombre || variable;

// --- Modelo --------------------------------------------------------------------------------------

export function modeloDelMenu({ ctx, escena, vivo, comparacion, opcion, disposicion = ESCENA_COMPLETA, enfocables = [], clave = "" }: EntradaDelMenu): ModeloDelMenu {
  const enFoco = disposicion.tipo !== "escena";
  const viva = escenaEnVivo(ctx, escena, vivo);
  const u = ubicar(ctx.tablero, viva.recorrido.graficos, opcion.bloque);
  const comparable = seCompara(ctx, viva, opcion);
  const pregunta = ctx.preguntas.get(opcion.variable);
  const nombreDelBloque = u ? ctx.nombreDe(u.bloque, u.pagina) : "";
  const cabecera: CabeceraDelMenu = {
    titulo: opcion.etiqueta,
    valor: formatoPorcentaje(opcion.valor),
    detalle: comparable ? (pregunta?.nombre ?? nombreDelBloque) : nombreDelBloque,
    extra: opcion.segmento ? `${nombreDe(ctx, opcion.segmento.variable)}: ${opcion.etiquetaSegmento ?? opcion.segmento.codigo}` : null,
  };
  const grupos: GrupoDelMenu[] = [];

  // Comparar: solo la respuesta a una pregunta del gráfico (una fila de distritos no se compara).
  if (comparable) {
    const corte = variablesDelCorte(ctx, viva, opcion.bloque, opcion.lado);
    const abierta = vivo.tarjeta && vivo.tarjeta.bloque === opcion.bloque && vivo.tarjeta.lado === opcion.lado && vivo.tarjeta.variable === opcion.variable && vivo.tarjeta.codigo === opcion.codigo ? comparacion : null;
    const lista = gruposDeComparar(ctx, opcion.variable, opcion.segmento?.variable ?? null);
    const fichas: AccionDelMenu[] = lista.map((v) => ({
      clave: `por:${v}`,
      texto: nombreDe(ctx, v),
      causa: opcion.agrupacion ? CAUSA_AGRUPACION : causaDelGrupo(corte, opcion.variable, v),
      pulsada: abierta ? abierta.por === v && !abierta.otra : false,
      hecho: { tipo: "tarjeta", por: v, otra: null },
    }));
    const libres = fichas.filter((f) => f.causa === null);
    const ningunoCabe = fichas.length > 0 && libres.length === 0;
    const sinGrupos = fichas.length === 0;
    const causaComun = opcion.agrupacion ? CAUSA_AGRUPACION : ningunoCabe ? CAUSA_DEL_TOPE : sinGrupos ? "El tablero no declara filtros para comparar." : null;
    const porParaOtra = abierta && abierta.por !== POR_EL_TOTAL ? abierta.por : (libres[0]?.hecho?.tipo === "tarjeta" ? libres[0].hecho.por : null);
    const otras = (pregunta?.opciones ?? []).filter((o) => o.codigo !== opcion.codigo);
    grupos.push({
      clave: "comparar",
      rotulo: "Comparar por",
      principal: true,
      fichas,
      aviso: opcion.agrupacion ? CAUSA_AGRUPACION : ningunoCabe ? CAUSA_DEL_TOPE : null,
      acciones: [
        {
          clave: "total",
          texto: "Con el total",
          icono: "total",
          causa: causaComun,
          pulsada: abierta ? abierta.por === POR_EL_TOTAL : undefined,
          hecho: { tipo: "tarjeta", por: POR_EL_TOTAL, otra: null },
        },
        {
          clave: "otra",
          texto: "Con otra respuesta",
          icono: "otra",
          causa: opcion.agrupacion ? CAUSA_AGRUPACION : porParaOtra ? (otras.length ? null : "La pregunta no tiene otra respuesta.") : causaComun,
          sub: {
            titulo: "Con otra respuesta",
            acciones: porParaOtra
              ? otras.map((o) => ({ clave: `otra:${o.codigo}`, texto: o.etiqueta, causa: null, pulsada: abierta?.otra === o.codigo, hecho: { tipo: "tarjeta", por: porParaOtra, otra: o.codigo } }))
              : [],
          },
        },
      ],
    });
  }

  // Filtrar, resaltar, traer un gráfico y ver la base.
  const f: Filtro = { variable: opcion.variable, codigo: opcion.codigo };
  const filtrado = vivo.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo);
  const delGuion = escena.estado.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo);
  const sirve = pregunta?.corte === true && !(ctx.tablero.proteccion === "estricta" && !ctx.tablero.cortes.variables.includes(f.variable));
  const conFiltro = conectar(escena, vivo, f);
  const sinOtro = enFoco && !filtrado && enfocables.length < 2;
  const causaFiltro = opcion.agrupacion ? CAUSA_AGRUPACION_FILTRO : sinOtro ? CAUSA_SIN_OTRO_GRAFICO : delGuion && !filtrado ? CAUSA_FILTRO_DEL_GUION : !sirve ? CAUSA_SIN_FILTRO : !filtrado && excedeElTope(ctx, escenaEnVivo(ctx, escena, conFiltro)) ? CAUSA_DEL_TOPE : null;
  const resaltada = !!vivo.resaltada && vivo.resaltada.bloque === opcion.bloque && vivo.resaltada.variable === opcion.variable && vivo.resaltada.codigo === opcion.codigo;
  const traer = puedeTraer(viva.escena);
  const traibles = accionesDelBuscador(ctx, escena, vivo).filter((a) => a.grupo === "Traer un gráfico" && a.hecho.tipo === "estado");
  const filtroVigente = filtroEnVivo(escena, vivo);
  const rotulos = filtroVigente.map((x) => rotuloDeFiltroEnVivo(ctx.tablero, ctx.preguntas, x));
  const datos: [string, string][] = [];
  if (opcion.base !== null) datos.push([opcion.segmento ? "Base del grupo" : "Base del gráfico", formatoCasos(opcion.base)]);
  // Los casos de la opción solo si el motor los publica (en modo aviso sin "mostrar casos" llega solo el porcentaje).
  const cifra = opcion.n !== null ? formatoConteoYPorcentaje(opcion.n, opcion.valor) : formatoPorcentaje(opcion.valor);
  if (cifra) datos.push([opcion.etiqueta, cifra]);
  datos.push(["Filtro", rotulos.length ? rotulos.join(" y ") : "Ninguno"]);
  grupos.push({
    clave: "escena",
    acciones: [
      {
        clave: "filtrar",
        texto: filtrado ? "Quitar el filtro" : "Filtrar los demás gráficos",
        icono: "filtro",
        causa: causaFiltro,
        // En foco los demás gráficos no están a la vista: filtrarlos vuelve a la escena completa.
        hecho: { tipo: "estado", estado: conFiltro, ...(enFoco && !filtrado ? { disposicion: ESCENA_COMPLETA } : {}) },
      },
      {
        clave: "resaltar",
        texto: resaltada ? "Quitar el resaltado" : "Resaltar",
        icono: "resaltar",
        causa: null,
        hecho: { tipo: "estado", estado: conResaltada(vivo, { bloque: opcion.bloque, variable: opcion.variable, codigo: opcion.codigo }) },
      },
      {
        clave: "traer",
        texto: "Traer un gráfico",
        icono: "grafico",
        causa: traer === "lleno" ? CAUSA_CUATRO_GRAFICOS : traer === "pagina" ? CAUSA_PAGINA : traer === "comparacion" ? CAUSA_COMPARACION : traibles.length ? null : "No hay otro gráfico que traer.",
        sub: {
          titulo: "Traer un gráfico",
          acciones: traibles.map((a) => ({ clave: a.clave, texto: a.texto, causa: a.causa, hecho: a.hecho.tipo === "estado" ? { tipo: "estado", estado: a.hecho.estado, ...(enFoco ? { disposicion: ESCENA_COMPLETA } : {}) } : undefined })),
        },
      },
      { clave: "base", texto: "Ver la base", icono: "base", causa: null, sub: { titulo: "Base", datos } },
      ...(!enFoco && clave ? [{ clave: "foco", texto: "Foco", icono: "foco" as const, causa: enfocables.includes(clave) ? null : CAUSA_SIN_FOCO, hecho: { tipo: "foco" as const, clave } }] : []),
    ],
  });

  if (hayVivo(vivo) || enFoco) {
    grupos.push({
      clave: "guion",
      acciones: [{ clave: "guardar", texto: "Guardar como escena", icono: "guardar", causa: causaDeNoGuardar(viva.escena, vivo), hecho: { tipo: "guardar" } }],
    });
  }
  return { cabecera, grupos };
}

/** Las acciones del menú que se recorren con las flechas, en orden: fichas, acciones y, dentro de un submenú, las suyas. */
export function navegables(m: ModeloDelMenu): AccionDelMenu[] {
  return m.grupos.flatMap((g) => [...(g.fichas ?? []), ...g.acciones]).filter((a) => a.causa === null);
}
