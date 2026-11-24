/**
 * Lo que ofrece el buscador "Preguntar" de Presentar (diseño, "Responder en vivo"; prototipo aprobado,
 * `presentar.js`, `accionesEnVivo`): filtrar por una opción ("mujer" ofrece "Sexo: Mujer"), comparar por una
 * pregunta, traer un gráfico y, ya fuera del guion, quitar lo hecho, volver al guion o guardar la respuesta.
 *
 * El buscador no ofrece lo que no se puede calcular (contrato de escenas, 4.1). Una acción fuera de alcance aparece
 * desactivada con su causa: pasar el tope de dos preguntas por cifra, comparar en otra base que la activa, un quinto
 * gráfico. Filtrar y comparar solo usan preguntas de respuesta única; en modo estricto, solo los filtros declarados.
 *
 * Escribir no pide nada al motor: las acciones se arman una vez por escena y la búsqueda solo filtra texto.
 *
 * Archivo puro: lo prueba `accionesDelBuscador.test.ts`.
 */

import {
  causaDeNoGuardar,
  compararFueraDeLaActiva,
  conComparar,
  conFiltro,
  conTraido,
  escenaEnVivo,
  excedeElTope,
  hayComparables,
  hayVivo,
  puedeTraer,
  rotuloDeFiltroEnVivo,
  sinFiltro,
  sinResaltada,
  sinTarjeta,
  sinTraido,
  ubicar,
  type ContextoEnVivo,
  type EstadoEnVivo,
  type PreguntaEnVivo,
} from "../modelo/consultasEnVivo";
import { escenaDelPaso } from "../escenas/escenaDelPaso";
import { claveDeEntrada } from "../escenas/entradas";
import { disposicionAlLado, ESCENA_COMPLETA, type Condiciones, type Disposicion } from "../modelo/exploracion";
import type { Escena, Filtro } from "../modelo/tipos";
import { recortesDistintos } from "../bloques/recorteDistintivo";

export type GrupoDelBuscador = "Guion" | "Filtrar" | "Comparar por" | "Traer un gráfico";

/** Lo que hace una acción del buscador. */
export type HechoEnVivo =
  | { tipo: "estado"; estado: EstadoEnVivo; disposicion?: Disposicion }
  | { tipo: "volver" }
  | { tipo: "guardar" };

export type AccionDelBuscador = {
  clave: string;
  grupo: GrupoDelBuscador;
  texto: string;
  /** Segunda línea tenue: el enunciado de una pregunta. */
  detalle?: string;
  /** Tecla que la hace sin abrir el buscador. */
  pista?: string;
  /** Desactivada: por qué no se puede. */
  causa: string | null;
  hecho: HechoEnVivo;
};

const CAUSA_TOPE = "una cifra admite dos preguntas entre filtros y comparación";
/**
 * Causas del tope, iguales para todas las filas de su grupo: si todo el grupo está apagado por ella, el buscador la dice
 * una vez en el encabezado del grupo y no en cada fila.
 */
const causaDelTope = (que: "filtrar" | "comparar" | "traer un gráfico", conComparar = false) => `Para ${que} quita un filtro${conComparar ? " o la comparación" : ""}: ${CAUSA_TOPE}`;

/** Largo que entra en dos líneas del buscador: más largo, la hoja lo corta con puntos suspensivos al final. */
export const LARGO_EN_DOS_LINEAS = 110;

/**
 * El nombre de una pregunta en el buscador: el rótulo que le puso el tablero o, sin él, su enunciado completo (el
 * recorte corto de un enunciado puede quedar a media frase o igual al de otra pregunta).
 */
export const nombreEnElBuscador = (p: PreguntaEnVivo): string => (p.propio ? p.nombre : p.enunciado.trim() || p.nombre);

/**
 * Textos de un grupo sin dos iguales a la vista: si dos se cortarían igual en dos líneas, se recortan por el medio hasta
 * distinguirse (`recorteDistintivo.ts`). Los que ya se distinguen quedan enteros.
 */
export function textosDistintos(enteros: readonly string[]): string[] {
  const corte = (t: string) => (t.length > LARGO_EN_DOS_LINEAS ? t.slice(0, LARGO_EN_DOS_LINEAS) : t);
  const cortes = enteros.map(corte);
  // El corte solo sirve para saber qué textos se verían iguales: los que no se tocan van enteros y la hoja los corta
  // al final de la segunda línea con sus puntos suspensivos (nunca a media palabra sin aviso).
  return recortesDistintos(enteros, cortes, (_i, t) => t.length <= LARGO_EN_DOS_LINEAS).map((t, i) => (t === cortes[i] ? enteros[i] : t));
}
export const CAUSA_BASE = "Esta base no permite comparar: los cruces se calculan en la base activa";
const CAUSAS_TRAER = {
  pagina: "La vista general de la página no recibe gráficos traídos",
  comparacion: "Una comparación muestra dos gráficos",
  lleno: "Una escena muestra hasta cuatro gráficos",
} as const;

const minuscula = (t: string): string => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);

/** Las preguntas que el buscador puede usar para filtrar o comparar: de respuesta única y, en modo estricto, declaradas. */
export function preguntasParaCortar(ctx: ContextoEnVivo): PreguntaEnVivo[] {
  const estricto = ctx.tablero.proteccion === "estricta";
  const declaradas = new Set(ctx.tablero.cortes.variables);
  return [...ctx.preguntas.values()].filter((p) => p.corte && p.opciones.length > 0 && (!estricto || declaradas.has(p.variable)));
}

/**
 * Todas las acciones del buscador para la escena del guion `escena` con lo hecho en vivo `vivo`. Primero las del guion
 * (quitar, volver, guardar), después filtrar, comparar y traer, con las preguntas declaradas como filtro del tablero
 * delante. Con un gráfico en foco o dos a la vista (`disposicion`) cuentan los que se ven, y el que se trae se pone al lado.
 */
export function accionesDelBuscador(ctx: ContextoEnVivo, escena: Escena, vivo: EstadoEnVivo, disposicion: Disposicion = ESCENA_COMPLETA): AccionDelBuscador[] {
  if (escena.clase !== null) return [];
  const enFoco = disposicion.tipo !== "escena";
  const ver = (v: EstadoEnVivo, d: Disposicion = disposicion) => (d.tipo === "escena" ? escenaEnVivo(ctx, escena, v) : escenaDelPaso(ctx, escena, { disposicion: d, condiciones: v, comparacion: null }, 1));
  const completa = escenaEnVivo(ctx, escena, vivo);
  const actual = enFoco ? ver(vivo) : completa;
  const declaradas = new Set(ctx.tablero.cortes.variables);
  const orden = (a: PreguntaEnVivo, b: PreguntaEnVivo) => Number(declaradas.has(b.variable)) - Number(declaradas.has(a.variable));
  const cortables = preguntasParaCortar(ctx).sort(orden);
  const excede = (v: EstadoEnVivo, d: Disposicion = disposicion) => excedeElTope(ctx, ver(v, d));
  const salida: AccionDelBuscador[] = [];
  const rotulo = (f: Filtro) => rotuloDeFiltroEnVivo(ctx.tablero, ctx.preguntas, f);

  // Guion: quitar lo hecho en vivo, volver y guardar; la tarjeta que se ve, abierta en vivo o guardada, se puede cerrar.
  const cerrarLaTarjeta: AccionDelBuscador[] =
    vivo.tarjeta || actual.escena.estado.diferencias
      ? [{ clave: "cerrar-tarjeta", grupo: "Guion", texto: "Cerrar la tarjeta de diferencias", causa: null, hecho: { tipo: "estado", estado: sinTarjeta(vivo, escena) } }]
      : [];
  if (!hayVivo(vivo) && !enFoco) salida.push(...cerrarLaTarjeta);
  else {
    salida.push({ clave: "volver", grupo: "Guion", texto: "Volver al guion", pista: "Esc", causa: null, hecho: { tipo: "volver" } });
    salida.push({ clave: "guardar", grupo: "Guion", texto: "Guardar como escena", causa: causaDeNoGuardar(actual.escena, vivo), hecho: { tipo: "guardar" } });
    salida.push(...cerrarLaTarjeta);
    if (vivo.resaltada) {
      const u = ubicar(ctx.tablero, actual.recorrido.graficos, vivo.resaltada.bloque);
      const nombre = u ? ctx.nombreDe(u.bloque, u.pagina) : "";
      salida.push({ clave: "quitar-resaltado", grupo: "Guion", texto: `Quitar el resaltado en ${nombre}`.trim(), causa: null, hecho: { tipo: "estado", estado: sinResaltada(vivo) } });
    }
    for (const f of vivo.filtro) {
      salida.push({ clave: `quitar-filtro:${f.variable}`, grupo: "Guion", texto: `Quitar el filtro ${rotulo(f)}`, causa: null, hecho: { tipo: "estado", estado: sinFiltro(vivo, f.variable) } });
    }
    if (vivo.comparar) {
      const p = ctx.preguntas.get(vivo.comparar);
      salida.push({ clave: "quitar-comparar", grupo: "Guion", texto: `Quitar la comparación por ${minuscula(p?.nombre ?? "esa pregunta")}`, causa: null, hecho: { tipo: "estado", estado: conComparar(vivo, null) } });
    }
    for (const t of vivo.traidos) {
      const p = ctx.preguntas.get(t.variable);
      salida.push({ clave: `quitar-traido:${t.id}`, grupo: "Guion", texto: `Quitar el gráfico ${p?.nombre ?? ""}`.trim(), causa: null, hecho: { tipo: "estado", estado: sinTraido(vivo, t.id) } });
    }
  }

  // Filtrar: una opción de una pregunta de respuesta única. La causa del tope es la misma para todas sus opciones.
  const filtroActual = actual.escena.estado.filtro;
  for (const p of cortables) {
    const prueba = p.opciones.find((o) => !filtroActual.some((f) => f.variable === p.variable && f.codigo === o.codigo));
    if (!prueba) continue;
    const fuera = excede(conFiltro(vivo, { variable: p.variable, codigo: prueba.codigo }));
    const causa = fuera ? causaDelTope("filtrar", vivo.comparar !== null) : null;
    // Sin rótulo propio, el recorte del enunciado puede quedar a media frase: el enunciado completo va debajo.
    const detalle = !p.propio && p.enunciado.trim() && p.enunciado.trim() !== p.nombre ? p.enunciado.trim() : undefined;
    for (const o of p.opciones) {
      if (filtroActual.some((f) => f.variable === p.variable && f.codigo === o.codigo)) continue;
      const f = { variable: p.variable, codigo: o.codigo };
      salida.push({ clave: `filtrar:${p.variable}=${o.codigo}`, grupo: "Filtrar", texto: rotulo(f), detalle, causa, hecho: { tipo: "estado", estado: conFiltro(vivo, f) } });
    }
  }

  // Comparar por: solo si algún gráfico de la escena se puede partir y no por su propia pregunta.
  if (hayComparables(ctx, actual.escena, actual.recorrido)) {
    const fueraDeLaActiva = compararFueraDeLaActiva(ctx, actual.escena, actual.recorrido);
    const propias = new Set(
      actual.escena.encuadre.bloques.flatMap((x) => {
        const b = [...ctx.tablero.paginas.flatMap((pg) => pg.bloques), ...actual.recorrido.graficos].find((y) => y.id === x.bloque);
        return b?.consulta?.variables ?? [];
      }),
    );
    const paraComparar = cortables.filter((p) => p.variable !== actual.escena.estado.comparar && !(propias.size === 1 && propias.has(p.variable)));
    const nombres = textosDistintos(paraComparar.map(nombreEnElBuscador));
    paraComparar.forEach((p, i) => {
      // En foco comparar quita la tarjeta y la raya del total, como su ficha.
      const v: Condiciones = enFoco ? { ...conComparar(vivo, p.variable), tarjeta: null, conTotal: false } : conComparar(vivo, p.variable);
      const causa = fueraDeLaActiva ? CAUSA_BASE : excede(v) ? causaDelTope("comparar") : null;
      salida.push({ clave: `comparar:${p.variable}`, grupo: "Comparar por", texto: nombres[i], causa, hecho: { tipo: "estado", estado: v } });
    });
  }

  // Traer un gráfico: cualquier pregunta del estudio, con la consulta de partida de Diseño.
  const traer = puedeTraer(completa.escena);
  const enEscena = new Set(
    [...completa.escena.encuadre.bloques.map((x) => x.bloque)].flatMap((id) => {
      const b = [...ctx.tablero.paginas.flatMap((pg) => pg.bloques), ...completa.recorrido.graficos].find((y) => y.id === id);
      return b?.consulta?.variables.length === 1 ? [b.consulta.variables[0]] : [];
    }),
  );
  const paraTraer = [...ctx.preguntas.values()].filter((p) => !enEscena.has(p.variable));
  const traibles = textosDistintos(paraTraer.map(nombreEnElBuscador));
  paraTraer.forEach((p, i) => {
    const v = conTraido(enFoco && vivo.tarjeta ? sinTarjeta(vivo, escena) : vivo, p.variable);
    const suya = enFoco ? disposicionAlLado(disposicion, claveDeEntrada({ bloque: v.traidos[v.traidos.length - 1].id, lado: null })) : undefined;
    const causa = traer !== "si" ? CAUSAS_TRAER[traer] : excede(v, suya) ? causaDelTope("traer un gráfico") : null;
    // Con rótulo propio, el enunciado va debajo; sin él, el texto ya es el enunciado.
    const detalle = p.propio && p.enunciado.trim() && p.enunciado.trim() !== p.nombre ? p.enunciado.trim() : undefined;
    salida.push({ clave: `traer:${p.variable}`, grupo: "Traer un gráfico", texto: traibles[i], detalle, causa, hecho: { tipo: "estado", estado: v, ...(suya ? { disposicion: suya } : {}) } });
  });
  return salida;
}

/** Texto sin tildes ni mayúsculas, para buscar. */
export const normalizar = (t: string): string => t.toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Lo que se ve sin escribir nada: lo del guion y unas pocas de cada grupo, empezando por los filtros del tablero. */
const SIN_CONSULTA: Readonly<Record<GrupoDelBuscador, number>> = { Guion: 20, Filtrar: 12, "Comparar por": 4, "Traer un gráfico": 4 };

/**
 * Las acciones que coinciden con lo escrito: cada palabra debe aparecer en el grupo, el texto o el detalle ("traer
 * seguridad", "comparar nivel", "mujer"). Hasta `tope` resultados, en el orden de los grupos.
 */
export function buscarAcciones(acciones: readonly AccionDelBuscador[], consulta: string, tope = 40): AccionDelBuscador[] {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  if (!palabras.length) {
    const cuenta = new Map<GrupoDelBuscador, number>();
    return acciones.filter((a) => {
      const n = (cuenta.get(a.grupo) ?? 0) + 1;
      cuenta.set(a.grupo, n);
      return n <= SIN_CONSULTA[a.grupo];
    });
  }
  return acciones.filter((a) => palabras.every((p) => normalizar(`${a.grupo} ${a.texto} ${a.detalle ?? ""}`).includes(p))).slice(0, tope);
}

/** La primera acción activa desde `desde` en el sentido `paso` (el cursor salta las desactivadas). */
export function siguienteActiva(lista: readonly AccionDelBuscador[], desde: number, paso: 1 | -1): number {
  const n = lista.length;
  if (!n) return -1;
  for (let k = 1; k <= n; k += 1) {
    const i = (((desde + paso * k) % n) + n) % n;
    if (lista[i].causa === null) return i;
  }
  return -1;
}

/** La primera activa de la lista, o -1. */
export const primeraActiva = (lista: readonly AccionDelBuscador[]): number => lista.findIndex((a) => a.causa === null);
