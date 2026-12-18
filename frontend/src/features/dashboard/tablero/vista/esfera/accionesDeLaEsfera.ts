/**
 * Las herramientas de la esfera sobre un gráfico en foco o en dos gráficos. Son todos los mandos del gráfico: entre el
 * título y el gráfico ya no hay fila de fichas (indicación del dueño del producto del 2026-11-25, "la esfera peca de tener
 * demasiados botones" y "los botones entre el gráfico y el título no deberían estar allí porque ya están en la esfera").
 *
 * En el primer nivel hay cinco, siempre las mismas y en el mismo orden; lo demás va en el segundo nivel de la que
 * corresponde:
 *
 * - Comparar: las preguntas con que se compara, Quitar la comparación y Grupos (cuáles se ven).
 * - Filtro: los puestos (cambiar o quitar) y el lugar del siguiente.
 * - Forma: las formas del gráfico comparado, Reparto (Gráfico, Ambos, Tabla) y Ordenar.
 * - Dos gráficos (prototipo, `segundo()`): Mismo gráfico comparado, otro gráfico (los demás de la escena o, sin ellos, el
 *   vecino en la página) y Traer un gráfico con los demás. Si solo queda traer, abre directo la lista de los que se traen.
 *   Con dos a la vista, Un solo gráfico.
 * - Más: Resaltar el mayor, Frente al total, Diferencias, Guardar como escena (solo la app), Volver al total y Escena
 *   completa.
 *
 * El prototipo aprobado (`acciones.js`, `acciones`) ponía hasta trece en el primer nivel y la última usada primero. Con
 * cinco fijas el orden es estable y esa regla se retiró.
 *
 * Todo sale de lo que el foco ya sabe hacer: las fichas del paso (`fichas/modeloDeFichas.ts`, con sus listas y sus causas),
 * "Ver como" y los grupos del gráfico comparado (`fichas/modeloDeForma.ts`) y las cifras del gráfico para hallar su opción
 * mayor. Una herramienta que no se puede no desaparece: se ve apagada dentro de su grupo y dice su causa. Un grupo en el
 * que nada se puede queda apagado en su sitio con la causa.
 *
 * "Resaltar el mayor" usa la regla de la cifra de la app (`bloques/opcionDeLaCifra.ts`, `masFrecuenteDelTotal`): la
 * opción con más casos entre las que son respuesta, sin las no sustantivas, con la protección del tablero y, en un
 * empate, la primera del cuestionario. Si alguna opción sin cifra podría superarla, se apaga con la causa de la cifra.
 * En un gráfico comparado se decide sobre el total y lo dice el rótulo. Solo se resalta una fila que se dibuja: si la
 * mayor quedó dentro de "Otros" (una suma de opciones, no una opción), se apaga con su causa.
 *
 * Archivo puro: no toca nodos ni pide cifras. Lo prueba `accionesDeLaEsfera.test.ts`.
 */

import { filasDeBarras } from "../../bloques/Barras";
import { situacionDelResultado } from "../../bloques/causas";
import { NOMBRE_DEL_REPARTO, REPARTOS, type Reparto } from "../../bloques/comparado/reparto/reparto";
import { filasConGrupos, ID_OTROS } from "../../bloques/grupos";
import { CAUSA_SIN_RESPUESTAS, masFrecuenteDelTotal } from "../../bloques/opcionDeLaCifra";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import { conOrden, conResaltada, sinResaltada, type ResaltadaEnVivo } from "../../modelo/consultasEnVivo";
import { condicionesAlTotal, hayAlgoQueQuitar, type NivelDePresentar } from "../../modelo/exploracion";
import type { Bloque, Celda, Resultado } from "../../modelo/tipos";
import { CAUSA_NO_SE_COMPARA, CAUSA_SIN_PREGUNTA, condicionesDeLasFichas, type FichaDeFoco } from "../fichas/modeloDeFichas";
import {
  alternarGrupo,
  eleccionConForma,
  eleccionConGrupos,
  formasDeLaLista,
  gruposDeLaLista,
  gruposDePartida,
  gruposLlenos,
  textoDeLosGrupos,
  type EleccionDeForma,
  type OfertaDeForma,
} from "../fichas/modeloDeForma";
import type { AccionDelMenu, HechoDelMenu, IconoDelMenu, ModeloDelMenu } from "../opcion/modeloDelMenu";
import type { AccionDeEsfera, IconoDeEsfera } from "./tiposDeLaEsfera";

/** Lo que cambia al elegir una herramienta: hacia ahí viaja. */
export type LugarDelCambio = "comparar" | "filtro" | "total" | "lado" | "forma" | "grafico";
type Rect = { left: number; top: number; right: number; bottom: number };

/** La opción mayor del gráfico, o por qué no la hay. `delTotal`: el gráfico está comparado y la mayor es la del total. */
export type MayorDelGrafico = { resaltada: ResaltadaEnVivo; etiqueta: string; delTotal?: boolean } | { causa: string };

/** El reparto entre gráfico y tabla del gráfico sobre el que se abrió. */
export type RepartoDeLaEsfera = { pedido: Reparto | null; motivo: string | null; elegir: (r: Reparto) => void };

/** La tarjeta de diferencias de la opción mayor (o de la resaltada): abrirla, cerrarla o por qué no. */
export type DiferenciasDeLaEsfera = { abierta: boolean; hacer: (() => void) | null; causa: string | null };

/** "Ver como" y los grupos del gráfico comparado sobre el que se abrió. */
export type FormaDeLaEsfera = {
  oferta: OfertaDeForma;
  eleccion: EleccionDeForma | null;
  elegir: (e: EleccionDeForma | null) => void;
  /** La elección en este momento: con la esfera abierta, los grupos se marcan uno tras otro. Sin ella, la de apertura. */
  ahora?: () => EleccionDeForma | null;
  /** Por qué no se puede elegir eso (el tablero publicado no trae esas cifras), o `null`. Sin ella, todo se puede. */
  causaDe?: (e: EleccionDeForma | null) => string | null;
};

export type EntradaDeAcciones = {
  nivel: NivelDePresentar;
  fichas: readonly FichaDeFoco[];
  hacer: (h: HechoDelMenu) => void;
  /** "Ver como" y los grupos del gráfico comparado sobre el que se abrió; `null` si no está comparado. */
  forma: FormaDeLaEsfera | null;
  mayor: MayorDelGrafico;
  /** La clave del gráfico sobre el que se abrió (para el mismo gráfico comparado y para volver a uno solo). */
  clave?: string | null;
  /** La pregunta con que compara la escena del guion (el gemelo también sirve con ella), o `null`. */
  comparaLaEscena?: string | null;
  /** Por qué el gráfico no se ordena (`escenas/ordenEnVivo.ts`); `null` si se ordena. Sin dato, no se ordena. */
  causaSinOrdenar?: string | null;
  /** El reparto del gráfico comparado; `null` o ausente si no está comparado. */
  reparto?: RepartoDeLaEsfera | null;
  /** La tarjeta de diferencias; ausente, apagada. */
  diferencias?: DiferenciasDeLaEsfera | null;
  /** En dos gráficos, volver a uno solo. */
  unSolo: (() => void) | null;
  escenaCompleta: () => void;
  /** Guardar lo que se ve como escena, con su nombre; `null` donde no se guarda (el tablero publicado). */
  guardar: { rotulo: string; hacer: () => void; causa: string | null } | null;
  /** Dónde queda en pantalla lo que cambia (para el viaje de la herramienta elegida). */
  lugarDe?: (l: LugarDelCambio) => Rect | null;
};

/** Las cinco del primer nivel, en su orden. */
export const PRIMER_NIVEL = ["comparar", "filtro", "forma", "dos", "otras"] as const;

export const CAUSA_SIN_COMPARACION_FORMA = "Sin comparación no hay otra forma.";
export const CAUSA_UNA_FORMA = "Solo tiene una forma.";
export const CAUSA_SIN_MAYOR = "Este gráfico no tiene una opción mayor.";
export const CAUSA_UNA_RESPUESTA = "Tiene una sola respuesta.";
export const CAUSA_CIFRAS_EN_CAMINO = "Las cifras del gráfico todavía no llegan.";
export const CAUSA_NADA_QUE_QUITAR = "No hay comparación, filtro, resaltado ni orden que quitar.";
export const CAUSA_LADO_CON_TARJETA = "Con la tarjeta de diferencias no cabe otro gráfico.";
export const CAUSA_SIN_TRAER = "No hay otro gráfico que traer.";
export const CAUSA_MAYOR_EN_OTROS = "La opción con más casos está dentro de Otros.";
export const CAUSA_MAYOR_SIN_DIBUJAR = "La opción con más casos no está entre las filas del gráfico.";
export const CAUSA_SIN_REPARTO = "Sin comparación no hay tabla al lado.";
export const CAUSA_DIFERENCIAS_SIN_DATO = "Este gráfico no tiene diferencias que mostrar.";
export const CAUSA_SIN_GRUPOS_QUE_ELEGIR = "Sin comparación no hay grupos que elegir.";
export const CAUSA_UN_GRUPO = "La pregunta tiene un solo grupo.";

/** Rótulos que cambian con el estado. */
export const ROTULO_ORDENAR = "Ordenar";
export const ROTULO_ORDEN_ORIGINAL = "Orden original";
export const ROTULO_MAYOR = "Resaltar el mayor";
export const ROTULO_MAYOR_DEL_TOTAL = "Resaltar el mayor del total";
export const ROTULO_GEMELO = "Mismo gráfico comparado";
export const ROTULO_DOS = "Dos gráficos";
export const ROTULO_UN_SOLO = "Un solo gráfico";
export const ROTULO_TRAER = "Traer un gráfico";
export const ROTULO_COMPARAR = "Comparar";
export const ROTULO_QUITAR_LA_COMPARACION = "Quitar la comparación";
export const ROTULO_GRUPOS = "Grupos";
export const ROTULO_OTRA_FORMA = "Otra forma";
export const ROTULO_REPARTO = "Reparto";
/** El grupo del resto. Se llama como el "Más" de la esfera: si las herramientas no caben, los dos se unen (`resto`). */
export const ROTULO_MAS_DEL_GRAFICO = "Más";

const ICONO_DEL_MENU: Readonly<Record<IconoDelMenu, IconoDeEsfera>> = {
  foco: "escena",
  comparar: "comparar",
  total: "total",
  otra: "comparar",
  filtro: "filtro",
  resaltar: "resaltar",
  grafico: "grafico",
  base: "punto",
  guardar: "guardar",
  quitar: "quitar",
};

/** Medidas que dicen opciones de una pregunta (las que tienen una mayor). */
const CON_OPCIONES = new Set(["frecuencia", "multiple"]);
/** Tipos cuyas filas son las de `filasDeBarras` (orden y recorte de "primeras"); los demás, las opciones con "Otros". */
const FILAS_DE_BARRAS = new Set<string>(["barras", "multiple", "ranking", "tabla"]);

/** Las filas que dibuja un gráfico con este resultado: sus opciones, con "Otros" y el recorte del formato. */
export function filasDibujadas(bloque: Bloque, r: Resultado): Celda[] {
  return FILAS_DE_BARRAS.has(bloque.tipo) ? filasDeBarras(bloque, r, situacionDelResultado(r)) : filasConGrupos(r).opciones;
}

/**
 * La opción que resalta "Resaltar el mayor": la de la cifra de la app (`masFrecuenteDelTotal`) sobre el resultado del
 * gráfico (comparado, el de su total), si se dibuja como fila. `bloque`: con el que se dibuja (sus filas); `id`: el de la
 * entrada, que es el que se resalta. Elige entre lo publicado: no calcula ninguna cifra.
 */
export function mayorDelGrafico(r: Resultado, bloque: Bloque | null, id: string, contexto: Pick<ContextoDeBloque, "minimo" | "listas">, delTotal = false): MayorDelGrafico {
  if (!CON_OPCIONES.has(r.medida)) return { causa: CAUSA_SIN_MAYOR };
  if (opcionesDelResultado(r) < 2) return { causa: CAUSA_UNA_RESPUESTA };
  const variable = r.variables[0];
  if (!variable) return { causa: CAUSA_SIN_MAYOR };
  const m = masFrecuenteDelTotal(r, variable, contexto);
  if ("causa" in m) return { causa: m.causa === CAUSA_SIN_RESPUESTAS ? CAUSA_SIN_MAYOR : m.causa };
  const otros = r.grupos.find((g) => g.codigo === ID_OTROS);
  if (otros?.codigos?.includes(m.codigo)) return { causa: CAUSA_MAYOR_EN_OTROS };
  if (bloque && !filasDibujadas(bloque, r).some((c) => c.codigo === m.codigo)) return { causa: CAUSA_MAYOR_SIN_DIBUJAR };
  const etiqueta = r.celdas.find((c) => c.codigo === m.codigo && c.segmento_codigo === null)?.etiqueta || m.codigo;
  return { resaltada: { bloque: id, variable, codigo: m.codigo }, etiqueta, ...(delTotal ? { delTotal: true } : {}) };
}

/** Cuántas opciones publicables tiene un resultado (para decir "Tiene una sola respuesta"). */
export const opcionesDelResultado = (r: Resultado | null): number => (r ? r.celdas.filter((c) => c.segmento_codigo === null && c.codigo !== null && c.estado === "publicable").length : 0);

/** La lista de una ficha o de un menú, como herramientas del nivel siguiente. */
export function desdeElMenu(modelo: ModeloDelMenu, prefijo: string, hacer: (h: HechoDelMenu) => void, destino?: AccionDeEsfera["destino"]): AccionDeEsfera[] {
  const una = (a: AccionDelMenu, k: string): AccionDeEsfera => {
    const sub = a.sub;
    return {
      id: `${k}:${a.clave}`,
      rotulo: a.texto,
      ...(a.icono ? { icono: ICONO_DEL_MENU[a.icono] } : {}),
      causa: a.pulsada ? null : a.causa,
      ...(a.pulsada !== undefined ? { marcada: a.pulsada } : {}),
      ...(sub ? { sub: () => (sub.acciones ?? []).map((x) => una(x, `${k}:${a.clave}`)) } : {}),
      ...(a.hecho ? { hacer: () => hacer(a.hecho as HechoDelMenu) } : {}),
      ...(destino ? { destino } : {}),
    };
  };
  return modelo.grupos.flatMap((g) => [...(g.fichas ?? []), ...g.acciones].map((a) => una(a, `${prefijo}:${g.clave}`)));
}

const mismosGrupos = (a: EleccionDeForma | null, b: EleccionDeForma | null): boolean => {
  const x = a?.grupos ?? null;
  const y = b?.grupos ?? null;
  return x === y || (x !== null && y !== null && x.length === y.length && x.every((c, i) => c === y[i]));
};

/** La primera pregunta que "Comparar" ofrece y se puede elegir (la del gemelo cuando nunca se comparó), o `null`. */
export function primeraParaComparar(comparar: FichaDeFoco | null): string | null {
  if (!comparar?.lista || (comparar.causa !== null && !comparar.llena)) return null;
  for (const g of comparar.lista().grupos) for (const a of [...(g.fichas ?? []), ...g.acciones]) if (a.clave.startsWith("por:") && !a.causa && !a.pulsada) return a.clave.slice(4);
  return null;
}

/** Las cinco herramientas de primer nivel, siempre en el mismo orden (`PRIMER_NIVEL`). */
export function accionesDeLaEsfera(e: EntradaDeAcciones): AccionDeEsfera[] {
  const ficha = (clave: string) => e.fichas.find((f) => f.clave === clave) ?? null;
  const hacia = (l: LugarDelCambio) => (e.lugarDe ? () => e.lugarDe?.(l) ?? null : undefined);
  const lista: AccionDeEsfera[] = [];
  const conDestino = (l: LugarDelCambio) => {
    const d = hacia(l);
    return d ? { destino: d } : {};
  };
  const c = condicionesDeLasFichas(e.fichas);
  const clave = e.clave ?? null;
  const f = e.forma;
  const lado = ficha("lado");

  // --- Comparar: las preguntas, Quitar la comparación, Grupos y Mismo gráfico comparado -----------------------------
  const comparar = ficha("comparar");
  if (comparar) {
    const abre = comparar.lista;
    const sePuede = comparar.llena || comparar.causa === null;
    // Los grupos que se ven: casillas. La esfera sigue abierta y cada vez se leen de la elección de ese momento.
    const deGrupos = (x: FormaDeLaEsfera): AccionDeEsfera[] => {
      const eleccion = x.ahora ? x.ahora() : x.eleccion;
      const vistos = mismosGrupos(eleccion, x.eleccion) ? x.oferta.vistos : (eleccion?.grupos ?? gruposDePartida(x.oferta.grupos));
      const o = { grupos: x.oferta.grupos, vistos };
      return gruposDeLaLista(o).map((g): AccionDeEsfera => {
        const nueva = g.causa ? null : eleccionConGrupos(eleccion, x.oferta.variable, alternarGrupo(o, g.codigo));
        return {
          id: `grupos:${g.codigo}`,
          rotulo: g.etiqueta,
          ...(g.detalle ? { nombre: `${g.etiqueta}, ${g.detalle}`, detalle: g.detalle } : {}),
          casilla: true,
          marcada: g.marcado,
          causa: g.causa ?? x.causaDe?.(nueva) ?? null,
          hacer: () => x.elegir(nueva),
        };
      });
    };
    const variosGrupos = f !== null && f.oferta.grupos.length >= 2;
    const grupos: AccionDeEsfera = {
      id: "grupos",
      rotulo: ROTULO_GRUPOS,
      icono: "grupos",
      prescindible: true,
      causa: !f ? CAUSA_SIN_GRUPOS_QUE_ELEGIR : variosGrupos ? null : CAUSA_UN_GRUPO,
      ...(f && variosGrupos ? { nombre: `${ROTULO_GRUPOS}, ${textoDeLosGrupos(f.oferta)}`, detalle: textoDeLosGrupos(f.oferta), puesta: gruposLlenos(f.oferta), sub: () => deGrupos(f) } : {}),
    };
    const preguntas = (): AccionDeEsfera[] =>
      abre ? desdeElMenu(abre(), "comparar", e.hacer, hacia("comparar")).map((a) => (a.id === "comparar:quitar:quitar" ? { ...a, rotulo: ROTULO_QUITAR_LA_COMPARACION, icono: "quitar" as const } : a)) : [];
    lista.push({
      id: "comparar",
      rotulo: ROTULO_COMPARAR,
      icono: "comparar",
      ...(comparar.valor ? { nombre: `${ROTULO_COMPARAR}, ahora ${comparar.valor.charAt(0).toLocaleLowerCase("es")}${comparar.valor.slice(1)}`, detalle: comparar.valor, puesta: true } : {}),
      causa: sePuede ? null : comparar.causa,
      ...(sePuede ? { sub: () => [...preguntas(), grupos] } : {}),
    });
  } else lista.push({ id: "comparar", rotulo: ROTULO_COMPARAR, icono: "comparar", causa: CAUSA_NO_SE_COMPARA });

  // --- Filtro: los puestos (cambiar o quitar) y el lugar del siguiente ----------------------------------------------
  const puestos = e.fichas.filter((x) => x.clave.startsWith("filtro:"));
  const libre = ficha("filtro") ?? ficha("otro-filtro");
  const subDelLibre = (): AccionDeEsfera[] => (libre?.lista && !libre.causa ? desdeElMenu(libre.lista(), "filtro", e.hacer, hacia("filtro")).map((a) => ({ ...a, icono: a.icono ?? "filtro" })) : []);
  if (puestos.length || libre) {
    const sub = (): AccionDeEsfera[] => {
      if (!puestos.length) return subDelLibre();
      const dePuestos = puestos.map((p): AccionDeEsfera => {
        const abre = p.lista;
        return {
          id: p.clave,
          rotulo: p.valor ?? p.rotulo,
          icono: "filtro",
          causa: p.causa,
          ...(abre && !p.causa ? { sub: () => desdeElMenu(abre(), p.clave, e.hacer, hacia("filtro")) } : {}),
        };
      });
      return libre ? [...dePuestos, { id: "otro-filtro", rotulo: "Otro filtro", icono: "filtro", causa: libre.causa, ...(libre.causa ? {} : { sub: subDelLibre }) }] : dePuestos;
    };
    const valores = puestos.flatMap((p) => (p.valor ? [p.valor] : []));
    lista.push({
      id: "filtro",
      rotulo: "Filtro",
      icono: "filtro",
      ...(valores.length ? { nombre: `Filtro, ahora ${valores.join(" y ")}`, detalle: valores.join(" y "), puesta: true } : {}),
      causa: puestos.length ? null : (libre?.causa ?? null),
      sub,
    });
  } else lista.push({ id: "filtro", rotulo: "Filtro", icono: "filtro", causa: CAUSA_SIN_PREGUNTA });

  // --- Forma: las formas del gráfico comparado, el reparto entre gráfico y tabla y el orden -------------------------
  const formas = f ? formasDeLaLista(f.oferta) : [];
  const sinForma = !f ? CAUSA_SIN_COMPARACION_FORMA : formas.length < 2 ? CAUSA_UNA_FORMA : null;
  // Reparto entre gráfico y tabla (no pide cifras: solo cuánto sitio tiene cada uno)
  const r = e.reparto ?? null;
  const reparto: AccionDeEsfera = {
    id: "reparto",
    rotulo: ROTULO_REPARTO,
    icono: "reparto",
    prescindible: true,
    causa: r ? r.motivo : CAUSA_SIN_REPARTO,
    ...(r && !r.motivo
      ? {
          sub: () =>
            REPARTOS.map((x): AccionDeEsfera => ({
              id: `reparto:${x}`,
              rotulo: NOMBRE_DEL_REPARTO[x],
              icono: x === "tabla" ? "tabla" : x === "grafico" ? "grafico" : "reparto",
              marcada: (r.pedido ?? "ambos") === x,
              causa: null,
              hacer: () => r.elegir(x),
              ...conDestino("grafico"),
            })),
        }
      : {}),
  };
  // Ordenar de mayor a menor, u Orden original (no pide cifras)
  const causaSinOrdenar = !c ? CAUSA_SIN_MAYOR : e.causaSinOrdenar === undefined ? CAUSA_SIN_MAYOR : e.causaSinOrdenar;
  const ordenar: AccionDeEsfera = c?.orden
    ? { id: "ordenar", rotulo: ROTULO_ORDEN_ORIGINAL, icono: "ordenar", causa: null, hacer: () => e.hacer({ tipo: "estado", estado: { ...conOrden(c, false), conTotal: c.conTotal } }), ...conDestino("grafico") }
    : {
        id: "ordenar",
        rotulo: ROTULO_ORDENAR,
        icono: "ordenar",
        prescindible: true,
        causa: causaSinOrdenar,
        ...(c && causaSinOrdenar === null ? { hacer: () => e.hacer({ tipo: "estado", estado: { ...conOrden(c, true), conTotal: c.conTotal } }), ...conDestino("grafico") } : {}),
      };
  const deFormas = (x: FormaDeLaEsfera): AccionDeEsfera[] =>
    formas.map((y): AccionDeEsfera => {
      const nueva = eleccionConForma(x.eleccion, x.oferta.variable, y);
      return {
        id: `forma:${y.forma}`,
        rotulo: y.nombre,
        mini: y.forma,
        marcada: y.marcada,
        causa: y.marcada ? null : (y.causa ?? x.causaDe?.(nueva) ?? null),
        hacer: () => x.elegir(nueva),
        ...conDestino("grafico"),
      };
    });
  const nadaDeForma = sinForma !== null && !!reparto.causa && !!ordenar.causa;
  lista.push({
    id: "forma",
    rotulo: "Forma",
    icono: "forma",
    ...(f ? { mini: f.oferta.dibujada } : {}),
    causa: nadaDeForma ? sinForma : null,
    ...(nadaDeForma ? {} : { sub: () => [...(f && sinForma === null ? deFormas(f) : [{ id: "forma:otra", rotulo: ROTULO_OTRA_FORMA, icono: "forma" as const, causa: sinForma, prescindible: true }]), reparto, ordenar] }),
  });

  // --- Dos gráficos o uno solo ----------------------------------------------------------------------------------------
  if (e.nivel === "dos" && e.unSolo) {
    const uno = e.unSolo;
    lista.push({ id: "dos", rotulo: ROTULO_UN_SOLO, icono: "uno", hacer: uno, ...conDestino("grafico") });
  } else {
    const abre = lado && !lado.causa ? lado.lista : null;
    // El mismo gráfico al lado, comparado (prototipo, `segundo()`): con la pregunta que se compara en vivo, la de la escena
    // o, si no, la primera que se ofrece para comparar (la condición la lleva para que el paso la tenga). Sin pregunta con
    // que comparar, no hay gemelo.
    const porGemelo = (): string | null => c?.comparar ?? e.comparaLaEscena ?? primeraParaComparar(comparar);
    const gemelo = (): AccionDeEsfera | null => {
      const v = c && clave && lado ? porGemelo() : null;
      return c && clave && v
        ? { id: "gemelo", rotulo: ROTULO_GEMELO, icono: "comparar", hacer: () => e.hacer({ tipo: "estado", estado: { ...c, comparar: v, tarjeta: null }, disposicion: { tipo: "gemelo", clave } }), ...conDestino("grafico") }
        : null;
    };
    const segundo = (): AccionDeEsfera[] => {
      const m = abre ? abre() : null;
      const escena = m?.grupos.find((g) => g.clave === "escena");
      const otros = m?.grupos.find((g) => g.clave === "otros");
      const enEscena = m && escena ? desdeElMenu({ ...m, grupos: [escena] }, "lado", e.hacer, hacia("grafico")).map((a) => ({ ...a, icono: "grafico" as const })) : [];
      const traibles = m && otros ? desdeElMenu({ ...m, grupos: [otros] }, "traer", e.hacer, hacia("grafico")).map((a) => ({ ...a, icono: "grafico" as const })) : [];
      // Otro gráfico: los demás de la escena o, sin ellos, el primero que se trae (el vecino en la página); traer, los demás.
      const otro = enEscena.length ? enEscena : traibles.filter((a) => !a.causa).slice(0, 1);
      const resto = enEscena.length ? traibles : traibles.filter((a) => !otro.includes(a));
      const g = gemelo();
      const traer: AccionDeEsfera[] =
        resto.length || !otro.length
          ? [{ id: "traer", rotulo: ROTULO_TRAER, icono: "traer", causa: resto.length ? null : (otros?.aviso ?? CAUSA_SIN_TRAER), ...(resto.length ? { sub: () => resto } : {}) }]
          : [];
      const l = [...(g ? [g] : []), ...otro, ...traer];
      // Solo "Traer un gráfico": se abre directo su lista.
      return l.length === 1 && l[0].id === "traer" && l[0].sub ? [...l[0].sub()] : l;
    };
    const sinNada = !lado ? CAUSA_LADO_CON_TARJETA : !abre && !gemelo() ? (lado.causa ?? CAUSA_SIN_TRAER) : null;
    lista.push({ id: "dos", rotulo: ROTULO_DOS, icono: "lado", causa: sinNada, ...(sinNada ? {} : { sub: segundo }) });
  }

  // --- Más: lo que se usa menos al presentar ------------------------------------------------------------------------
  const otras: AccionDeEsfera[] = [];

  // Resaltar el mayor (o quitar el resaltado)
  if (c?.resaltada) {
    otras.push({ id: "resaltar", rotulo: "Quitar el resaltado", icono: "resaltar", hacer: () => e.hacer({ tipo: "estado", estado: { ...sinResaltada(c), conTotal: c.conTotal } }), ...conDestino("grafico") });
  } else {
    const m = e.mayor;
    const rotulo = "causa" in m || !m.delTotal ? ROTULO_MAYOR : ROTULO_MAYOR_DEL_TOTAL;
    otras.push({
      id: "resaltar",
      rotulo,
      icono: "resaltar",
      ...("causa" in m || !c
        ? { causa: "causa" in m ? m.causa : CAUSA_SIN_MAYOR }
        : { nombre: `${rotulo}, ${m.etiqueta}`, detalle: m.etiqueta, causa: null, hacer: () => e.hacer({ tipo: "estado", estado: { ...conResaltada(c, m.resaltada), conTotal: c.conTotal } }), ...conDestino("grafico") }),
    });
  }

  // Frente al total
  const total = ficha("total");
  if (total) {
    const hecho = total.hecho;
    otras.push({
      id: "total",
      rotulo: total.llena ? "Quitar el total" : "Frente al total",
      icono: "total",
      causa: total.llena ? null : total.causa,
      ...(hecho ? { hacer: () => e.hacer(hecho) } : {}),
      ...conDestino("total"),
    });
  }

  // Diferencias: la tarjeta de la opción mayor o de la resaltada
  const dif = e.diferencias ?? null;
  otras.push({
    id: "diferencias",
    rotulo: dif?.abierta ? "Cerrar las diferencias" : "Diferencias",
    icono: "diferencias",
    causa: dif ? dif.causa : CAUSA_DIFERENCIAS_SIN_DATO,
    ...(dif?.hacer && !dif.causa ? { hacer: dif.hacer } : {}),
  });

  // Guardar como escena
  if (e.guardar) otras.push({ id: "guardar", rotulo: e.guardar.rotulo, icono: "guardar", causa: e.guardar.causa, hacer: e.guardar.hacer });

  // Volver al total: quita comparación, filtro, resaltado, orden y la raya del total de una vez; en dos gráficos, vuelve a uno
  const hay = !!c && hayAlgoQueQuitar(c);
  otras.push({
    id: "alTotal",
    rotulo: "Volver al total",
    icono: "volver",
    causa: hay ? null : CAUSA_NADA_QUE_QUITAR,
    ...(hay && c
      ? {
          hacer: () => e.hacer({ tipo: "estado", estado: { ...condicionesAlTotal(c), conTotal: false }, ...(e.nivel === "dos" && clave ? { disposicion: { tipo: "foco", clave } } : {}) }),
          ...conDestino("grafico"),
        }
      : {}),
  });

  // Escena completa
  otras.push({ id: "escena", rotulo: "Escena completa", icono: "escena", hacer: e.escenaCompleta });

  // En Más, lo que no se puede no se ve: la lista dice solo lo que se puede hacer.
  lista.push({ id: "otras", rotulo: ROTULO_MAS_DEL_GRAFICO, icono: "mas", resto: true, sub: () => otras.map((a) => ({ ...a, prescindible: true })) });
  return lista;
}
