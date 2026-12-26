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
  compararSinCruce,
  conComparar,
  conFiltro,
  conTraido,
  daGrupos,
  escenaEnVivo,
  etiquetaDeRespuesta,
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
import { accionesDeTraer, CAUSA_BASE, causaDelTope, nombreEnElBuscador, preguntasParaCortar, textosDistintos } from "./preguntasParaCortar";
import { nombresDistintos, recodificadasPrimero } from "./fichas/nombresDistintos";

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

export { CAUSA_BASE, LARGO_EN_DOS_LINEAS, nombreEnElBuscador, preguntasParaCortar, textosDistintos } from "./preguntasParaCortar";

const minuscula = (t: string): string => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);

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
    salida.push({ clave: "volver", grupo: "Guion", texto: "Volver a la escena", pista: "Esc", causa: null, hecho: { tipo: "volver" } });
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
  // Dos preguntas con el mismo enunciado se distinguen en la segunda línea (D2).
  const distintos = new Map(nombresDistintos(cortables, nombreEnElBuscador).map((t, i) => [cortables[i].variable, t]));
  for (const p of cortables) {
    const prueba = p.opciones.find((o) => !filtroActual.some((f) => f.variable === p.variable && f.codigo === o.codigo));
    if (!prueba) continue;
    const fuera = excede(conFiltro(vivo, { variable: p.variable, codigo: prueba.codigo }));
    const causa = fuera ? causaDelTope("filtrar", vivo.comparar !== null) : null;
    // Sin rótulo propio, el recorte del enunciado puede quedar a media frase: el enunciado completo va debajo.
    const distinto = distintos.get(p.variable) ?? nombreEnElBuscador(p);
    const detalle = distinto !== nombreEnElBuscador(p) ? distinto : !p.propio && p.enunciado.trim() && p.enunciado.trim() !== p.nombre ? p.enunciado.trim() : undefined;
    for (const o of p.opciones) {
      if (filtroActual.some((f) => f.variable === p.variable && f.codigo === o.codigo)) continue;
      const f = { variable: p.variable, codigo: o.codigo };
      salida.push({ clave: `filtrar:${p.variable}=${o.codigo}`, grupo: "Filtrar", texto: rotulo(f), detalle, causa, hecho: { tipo: "estado", estado: conFiltro(vivo, f) } });
    }
  }

  // Comparar por: solo si algún gráfico de la escena se puede partir y no por su propia pregunta.
  if (hayComparables(ctx, actual.escena, actual.recorrido)) {
    const fueraDeLaActiva = compararSinCruce(ctx, actual.escena, actual.recorrido);
    const propias = new Set(
      actual.escena.encuadre.bloques.flatMap((x) => {
        const b = [...ctx.tablero.paginas.flatMap((pg) => pg.bloques), ...actual.recorrido.graficos].find((y) => y.id === x.bloque);
        return b?.consulta?.variables ?? [];
      }),
    );
    // Una que ya filtra la escena guardada tampoco: ese filtro no se quita en vivo y dejaría un solo grupo (falla 09-F5).
    const filtroDelGuion = new Set(escena.estado.filtro.map((f) => f.variable));
    // Sin la que ya compara, la propia pregunta ni una con todos sus casos en una opción (sería un solo grupo). La
    // recodificada va delante de la que se llama igual y cada una dice lo que la distingue (D2).
    const paraComparar = recodificadasPrimero(
      cortables.filter((p) => p.variable !== actual.escena.estado.comparar && !filtroDelGuion.has(p.variable) && !(propias.size === 1 && propias.has(p.variable)) && daGrupos(p)),
      nombreEnElBuscador,
    );
    const nombres = textosDistintos(nombresDistintos(paraComparar, nombreEnElBuscador));
    paraComparar.forEach((p, i) => {
      // En foco comparar quita la tarjeta y la raya del total, como su ficha.
      const v: Condiciones = enFoco ? { ...conComparar(vivo, p.variable), tarjeta: null, conTotal: false } : conComparar(vivo, p.variable);
      const causa = fueraDeLaActiva ? CAUSA_BASE : excede(v) ? causaDelTope("comparar") : null;
      // La que filtra en vivo compara su opción con las demás: el filtro se quita con la misma acción (`conComparar`).
      const suFiltro = vivo.filtro.find((f) => f.variable === p.variable);
      const detalle = suFiltro ? `${etiquetaDeRespuesta(ctx, p.variable, suFiltro.codigo)} frente a las demás opciones, sin el filtro` : undefined;
      salida.push({ clave: `comparar:${p.variable}`, grupo: "Comparar por", texto: nombres[i], ...(detalle ? { detalle } : {}), causa, hecho: { tipo: "estado", estado: v } });
    });
  }

  // Traer un gráfico: cualquier pregunta del estudio, con la consulta de partida de Diseño.
  for (const t of accionesDeTraer(ctx, escena, vivo, disposicion)) {
    salida.push({ clave: t.clave, grupo: "Traer un gráfico", texto: t.texto, ...(t.detalle ? { detalle: t.detalle } : {}), causa: t.causa, hecho: { tipo: "estado", estado: t.estado, ...(t.disposicion ? { disposicion: t.disposicion } : {}) } });
  }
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
