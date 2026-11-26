/**
 * Gráfico en foco: el hilo de pasos de una escena (`docs/qa/diseno-grafico-en-foco-2026-11-24.md`, sección 2; prototipo,
 * `hilo.js`).
 *
 * Lo que se ve al presentar es un paso: la disposición (la escena, un gráfico en foco, dos a la vista o una relación), las
 * condiciones (lo respondido en vivo: `EstadoEnVivo`) y el grupo de la tarjeta de diferencias. Cada escena tiene su hilo:
 * el paso 0 es el guion y los demás, lo que se hizo encima. Un paso guarda estados y nunca cifras: volver a él las pide
 * otra vez (o las toma de la caché).
 *
 * - Un cambio que da el paso anterior es paso atrás; uno que da el guion, volver al guion (que no borra el hilo).
 * - Cambiar la categoría de un filtro, la pregunta con que se compara, el grupo de la misma tarjeta o la opción resaltada
 *   del mismo gráfico reemplaza el último paso. Otra opción de la fuente de una relación suma un paso.
 * - Hasta `TOPE_DE_PASOS` pasos: al pasarlo se olvida el más antiguo.
 *
 * Los rótulos de los pasos se leen de la diferencia entre un paso y el anterior (`rotuloDelCambio`), con los nombres de
 * quien monta: no se guardan.
 *
 * Archivo puro, sin store: lo comparten la app y el visor publicado. Lo prueba `exploracion.test.ts`.
 */

import { hayVivo, limpioDeVivo, SIN_VIVO, type EstadoEnVivo, type RepartoEnVivo, type TraidoEnVivo } from "./consultasEnVivo";
import type { Filtro } from "./tipos";

// --- Pasos -----------------------------------------------------------------------------------------

/** Qué gráficos se ven. Las claves son las de las entradas de la escena (`claveDeEntrada`): lado e id del bloque. */
export type Disposicion =
  | { tipo: "escena" }
  | { tipo: "foco"; clave: string }
  | { tipo: "dos"; a: string; b: string }
  /**
   * El mismo gráfico dos veces, lado a lado: a la izquierda sin comparar y a la derecha comparado por la pregunta de
   * `condiciones.comparar` (prototipo, `segundo()`, "Mismo gráfico comparado"). Sin esa pregunta no hay gemelo.
   */
  | { tipo: "gemelo"; clave: string }
  | { tipo: "relacion"; origen: string; variable: string; codigo: string; destino: string };

/** Grupo con que se compara la tarjeta abierta y la otra respuesta, si la hay. */
export type ComparacionDeTarjeta = { por: string; otra: string | null };

/** Lo respondido en vivo y la marca del total, que solo existe en vivo. */
export type Condiciones = EstadoEnVivo & { conTotal?: boolean };

export type Paso = { disposicion: Disposicion; condiciones: Condiciones; comparacion: ComparacionDeTarjeta | null };

export type Hilo = {
  /** Escena del guion. */
  escena: string;
  /** El paso 0 es el guion. */
  pasos: readonly Paso[];
  /** El paso que se ve. */
  cursor: number;
  /** El paso al que vuelve "Retomar". */
  retomar: number;
  /** Pasos anclados: quedan en "Respuestas" aunque después se haga otra cosa. */
  anclados?: readonly Paso[];
};

/** Pasos que guarda un hilo, sin contar el guion. */
export const TOPE_DE_PASOS = 20;

export const ESCENA_COMPLETA: Disposicion = { tipo: "escena" };
export const PASO_DEL_GUION: Paso = { disposicion: ESCENA_COMPLETA, condiciones: SIN_VIVO, comparacion: null };

// --- Comparación de pasos --------------------------------------------------------------------------

type Canonico = string | number | boolean | null | Canonico[] | { [k: string]: Canonico };

const canonico = (x: unknown): Canonico => {
  if (Array.isArray(x)) return x.map(canonico);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, canonico(v)]));
  return typeof x === "string" || typeof x === "number" || typeof x === "boolean" ? x : null;
};

const firma = (x: unknown): string => JSON.stringify(canonico(x));

/** Los filtros en un orden fijo: dos filtros puestos en otro orden son el mismo estado. */
const ordenados = (f: readonly Filtro[]): Filtro[] => [...f].sort((a, b) => a.variable.localeCompare(b.variable));

const firmaDeCondiciones = (c: Condiciones): string => firma({ ...limpioDeVivo(c), filtro: ordenados(c.filtro), conTotal: c.conTotal === true });

export function mismoPaso(a: Paso, b: Paso): boolean {
  return (
    firma(a.disposicion) === firma(b.disposicion) &&
    firmaDeCondiciones(a.condiciones) === firmaDeCondiciones(b.condiciones) &&
    // El grupo de la tarjeta solo cuenta con una tarjeta abierta.
    (!a.condiciones.tarjeta || firma(a.comparacion) === firma(b.comparacion))
  );
}

/** ¿El paso es el guion tal cual? */
export const esElGuion = (p: Paso): boolean => p.disposicion.tipo === "escena" && !hayVivo(p.condiciones);

/** Dónde se está: el guion, la escena con cambios, un gráfico en foco o dos a la vista (o una relación). */
export type NivelDePresentar = "guion" | "escena" | "foco" | "dos";

// --- El hilo ---------------------------------------------------------------------------------------

export const crearHilo = (escena: string): Hilo => ({ escena, pasos: [PASO_DEL_GUION], cursor: 0, retomar: 0 });

export const pasoActual = (h: Hilo): Paso => h.pasos[h.cursor] ?? PASO_DEL_GUION;
export const enElGuion = (h: Hilo): boolean => h.cursor === 0;
export const puedeRehacer = (h: Hilo): boolean => h.cursor < h.pasos.length - 1;
export const puedeRetomar = (h: Hilo): boolean => h.cursor === 0 && h.pasos.length > 1;

export function nivelDelHilo(h: Hilo): NivelDePresentar {
  if (enElGuion(h)) return "guion";
  const { tipo } = pasoActual(h).disposicion;
  return tipo === "escena" || tipo === "foco" ? tipo : "dos";
}

/** El paso anterior; en el guion, el mismo hilo. */
export const pasoAtras = (h: Hilo): Hilo => (h.cursor === 0 ? h : { ...h, cursor: h.cursor - 1, retomar: h.pasos.length - 1 });
export const rehacer = (h: Hilo): Hilo => (puedeRehacer(h) ? { ...h, cursor: h.cursor + 1, retomar: h.cursor + 1 } : h);
export const irAlPaso = (h: Hilo, i: number): Hilo => (i === h.cursor || i < 0 || i >= h.pasos.length ? h : i === 0 ? alGuion(h) : { ...h, cursor: i });
/** Vuelve al guion sin borrar el hilo. */
export const alGuion = (h: Hilo): Hilo => (h.cursor === 0 ? h : { ...h, cursor: 0, retomar: h.cursor });
export const retomar = (h: Hilo): Hilo => (puedeRetomar(h) ? { ...h, cursor: Math.min(h.retomar || h.pasos.length - 1, h.pasos.length - 1) } : h);

/**
 * El hilo con el paso nuevo: añadido, en lugar del último o, si es el que ya se tuvo justo antes (o el guion), de vuelta
 * en él. Con el mismo paso, el mismo hilo.
 */
export function poner(h: Hilo, nuevo: Paso): Hilo {
  const actual = pasoActual(h);
  if (mismoPaso(nuevo, actual)) return h;
  if (h.cursor > 0 && (mismoPaso(nuevo, h.pasos[h.cursor - 1]) || deshaceLosDos(h, nuevo))) return pasoAtras(h);
  if (h.cursor > 0 && esElGuion(nuevo)) return alGuion(h);
  if (h.cursor > 0 && reemplaza(actual, nuevo)) return { ...h, pasos: [...h.pasos.slice(0, h.cursor), nuevo], retomar: h.cursor };
  const pasos = [...h.pasos.slice(0, h.cursor + 1), nuevo];
  // Sobre el tope se olvida el paso más antiguo; el guion se queda.
  if (pasos.length > TOPE_DE_PASOS + 1) pasos.splice(1, 1);
  return { ...h, pasos, cursor: pasos.length - 1, retomar: pasos.length - 1 };
}

const igualesSin = (a: Paso, b: Paso, quitar: (p: Paso) => Paso): boolean => mismoPaso(quitar(a), quitar(b));

/**
 * ¿El paso nuevo es "Un solo gráfico" justo después de haber puesto el segundo? Volver a uno solo es el paso inverso: el
 * hilo vuelve al gráfico en foco de antes, sin sumar otro paso con su mismo nombre. Lo que el segundo gráfico sumó (el
 * gráfico traído, la pregunta del mismo gráfico comparado) se va con él; si después se cambió otra cosa, es un paso nuevo.
 */
export function deshaceLosDos(h: Hilo, nuevo: Paso): boolean {
  if (h.cursor < 1 || nuevo.disposicion.tipo !== "foco") return false;
  const clave = nuevo.disposicion.clave;
  const d = pasoActual(h).disposicion;
  const antes = h.pasos[h.cursor - 1];
  const deDos = (d.tipo === "dos" && (d.a === clave || d.b === clave)) || (d.tipo === "gemelo" && d.clave === clave);
  if (!deDos || antes.disposicion.tipo !== "foco" || antes.disposicion.clave !== clave) return false;
  const sinLoQueSumo: Paso = { ...nuevo, condiciones: { ...nuevo.condiciones, traidos: antes.condiciones.traidos, ...(d.tipo === "gemelo" ? { comparar: antes.condiciones.comparar } : {}) } };
  return mismoPaso(sinLoQueSumo, antes);
}

/** ¿El paso nuevo reemplaza al que se ve en vez de sumarse? (sección 2, "Qué suma un paso", con las correcciones de la guía) */
export function reemplaza(actual: Paso, nuevo: Paso): boolean {
  const ca = actual.condiciones;
  const cn = nuevo.condiciones;
  // Otra opción de la fuente de una relación suma un paso: se puede volver a la anterior.
  if (nuevo.disposicion.tipo === "relacion" && firma(actual.disposicion) !== firma(nuevo.disposicion)) return false;
  // Otra categoría de la misma pregunta.
  const variables = (c: Condiciones) => ordenados(c.filtro).map((f) => f.variable).join("\u0001");
  if (ca.filtro.length > 0 && variables(ca) === variables(cn) && firma(ordenados(ca.filtro)) !== firma(ordenados(cn.filtro)) && igualesSin(actual, nuevo, (p) => ({ ...p, condiciones: { ...p.condiciones, filtro: [] } }))) return true;
  // Otra pregunta con que comparar.
  if (ca.comparar && cn.comparar && ca.comparar !== cn.comparar && igualesSin(actual, nuevo, (p) => ({ ...p, condiciones: { ...p.condiciones, comparar: null } }))) return true;
  // Otro grupo u otra respuesta en la misma tarjeta.
  if (ca.tarjeta && cn.tarjeta && firma(actual.comparacion) !== firma(nuevo.comparacion) && igualesSin(actual, nuevo, (p) => ({ ...p, comparacion: null }))) return true;
  // Otro reparto entre gráfico y tabla.
  if (ca.reparto && cn.reparto && ca.reparto !== cn.reparto && igualesSin(actual, nuevo, (p) => ({ ...p, condiciones: { ...p.condiciones, reparto: null } }))) return true;
  // Otra opción resaltada en el mismo gráfico.
  return !!ca.resaltada && !!cn.resaltada && ca.resaltada.bloque === cn.resaltada.bloque && firma(ca.resaltada) !== firma(cn.resaltada) && igualesSin(actual, nuevo, (p) => ({ ...p, condiciones: { ...p.condiciones, resaltada: null } }));
}

// --- Disposiciones -----------------------------------------------------------------------------------

/** Las claves de los gráficos que una disposición muestra; en la escena, ninguna en particular. */
export function clavesDeLaDisposicion(d: Disposicion): string[] {
  switch (d.tipo) {
    case "escena":
      return [];
    case "foco":
      return [d.clave];
    case "dos":
      return [d.a, d.b];
    case "gemelo":
      return [d.clave];
    case "relacion":
      return [d.origen, d.destino];
  }
}

/** La disposición con `clave` a la vista junto al gráfico que se estaba mirando; en la escena completa, la misma escena. */
export function disposicionAlLado(d: Disposicion, clave: string): Disposicion {
  switch (d.tipo) {
    case "escena":
      return d;
    case "foco":
      return d.clave === clave ? d : { tipo: "dos", a: d.clave, b: clave };
    case "dos":
      return clave === d.a || clave === d.b ? d : { ...d, b: clave };
    case "gemelo":
      return clave === d.clave ? d : { tipo: "dos", a: d.clave, b: clave };
    case "relacion":
      return clave === d.origen || clave === d.destino ? d : { ...d, destino: clave };
  }
}

/**
 * Una opción de un gráfico filtra a otro (diseño, sección 2): el filtro de esa opción va primero, en lugar del de la relación
 * anterior, y se quitan la comparación y la tarjeta.
 */
export function enRelacion(c: Condiciones, antes: Disposicion, r: { origen: string; variable: string; codigo: string; destino: string }, cerrarTarjeta: (c: Condiciones) => Condiciones): { condiciones: Condiciones; disposicion: Disposicion } {
  const sinLaAnterior = antes.tipo === "relacion" ? c.filtro.filter((f) => f.variable !== antes.variable) : c.filtro;
  const filtro: Filtro[] = [{ variable: r.variable, codigo: r.codigo }, ...sinLaAnterior.filter((f) => f.variable !== r.variable)];
  return { condiciones: cerrarTarjeta({ ...c, filtro, comparar: null }), disposicion: { tipo: "relacion", ...r } };
}

/** Lo que hay que saber de la escena para que un paso sea coherente con ella. */
export type EscenaDelPaso = {
  /** Gráficos que se pueden poner en foco, en el orden de la escena, con lo ya traído. */
  claves: readonly string[];
  /** La clave del gráfico de una tarjeta. */
  claveDeLaTarjeta: (t: { bloque: string; lado: "a" | "b" | null }) => string;
  /** ¿Algún gráfico de la escena tiene un filtro? Sin ninguno, "Frente al total" no dice nada. Sin dato, sí. */
  conFiltro?: boolean;
};

/**
 * El paso coherente con su escena (sección 2, "Coherencias"): una relación sin el filtro de su fuente es dos a la vista; un
 * gráfico que ya no está en la escena devuelve la escena completa; la tarjeta de un gráfico que no está a la vista no se queda en
 * foco; sin ningún filtro no hay total con que comparar.
 */
export function coherente(p: Paso, e: EscenaDelPaso): Paso {
  let d = p.disposicion;
  let c = p.condiciones;
  let comparacion = p.comparacion;
  if (d.tipo === "relacion") {
    const { variable, origen, destino } = d;
    const f = c.filtro.find((x) => x.variable === variable);
    d = f ? { ...d, codigo: f.codigo } : { tipo: "dos", a: origen, b: destino };
  }
  // Un gemelo sin pregunta con que comparar es el gráfico solo, en foco.
  if (d.tipo === "gemelo" && !c.comparar) d = { tipo: "foco", clave: d.clave };
  if (clavesDeLaDisposicion(d).some((k) => !e.claves.includes(k))) d = ESCENA_COMPLETA;
  const visibles = clavesDeLaDisposicion(d);
  if (c.tarjeta && visibles.length && !visibles.includes(e.claveDeLaTarjeta(c.tarjeta))) c = { ...c, tarjeta: null };
  if (!c.tarjeta) comparacion = null;
  const { conTotal, ...resto } = c;
  return { disposicion: d, condiciones: { ...limpioDeVivo(resto), ...(conTotal && e.conFiltro !== false ? { conTotal: true } : {}) }, comparacion };
}

/**
 * El hilo con cada paso coherente con su escena (`cohere`: un gráfico se pudo borrar mientras se exploraba el tablero): los
 * pasos que quedan iguales al anterior se funden con él y los que quedan en el guion, con el guion. Sin cambios, el mismo hilo.
 */
export function hiloCoherente(h: Hilo, cohere: (p: Paso) => Paso): Hilo {
  const pasos: Paso[] = [PASO_DEL_GUION];
  const lugar: number[] = [0];
  let cambio = false;
  for (const p of h.pasos.slice(1)) {
    const c = cohere(p);
    const igual = mismoPaso(c, p);
    if (!igual && esElGuion(c)) lugar.push(0);
    else if (!igual && mismoPaso(c, pasos[pasos.length - 1])) lugar.push(pasos.length - 1);
    else {
      pasos.push(igual ? p : c);
      lugar.push(pasos.length - 1);
    }
    if (!igual) cambio = true;
  }
  const anclados = (h.anclados ?? []).map(cohere).filter((p) => !esElGuion(p));
  const iguales = anclados.length === (h.anclados ?? []).length && anclados.every((p, i) => mismoPaso(p, (h.anclados ?? [])[i]));
  if (!cambio) return iguales ? h : { ...h, anclados };
  return { ...h, anclados, pasos, cursor: lugar[h.cursor] ?? 0, retomar: lugar[h.retomar] || pasos.length - 1 };
}

/** El gráfico que sigue o el anterior al de foco, o `null` en el extremo. */
export function vecinoDeFoco(claves: readonly string[], clave: string, sentido: 1 | -1): string | null {
  const i = claves.indexOf(clave);
  return i < 0 ? null : (claves[i + sentido] ?? null);
}

// --- Rótulos ------------------------------------------------------------------------------------------

/** Los nombres con que se rotulan los pasos. */
export type NombresDelHilo = {
  grafico: (clave: string) => string;
  pregunta: (variable: string) => string;
  opcion: (variable: string, codigo: string) => string;
  /** El grupo de una tarjeta, o `null` si se compara con el total. */
  grupo: (por: string) => string | null;
};

const minuscula = (t: string): string => t.charAt(0).toLocaleLowerCase("es") + t.slice(1);

/** Cómo se nombra el orden puesto en vivo, en el hilo y en "Respuestas". */
export const ROTULO_DEL_ORDEN = "De mayor a menor";

/** Cómo se nombra cada reparto entre gráfico y tabla en el hilo y en "Respuestas". */
export const ROTULO_DEL_REPARTO: Readonly<Record<RepartoEnVivo, string>> = { grafico: "Solo gráfico", ambos: "Gráfico y tabla", tabla: "Solo tabla" };

const mismoTraido = (a: TraidoEnVivo, b: TraidoEnVivo): boolean => a.id === b.id && a.variable === b.variable;

/** El rótulo de un paso: qué cambió respecto del anterior. Un gráfico traído se nombra por su pregunta en ese paso. */
export function rotuloDelCambio(antes: Paso, ahora: Paso, n: NombresDelHilo): string {
  const ca = antes.condiciones;
  const cn = ahora.condiciones;
  const d = ahora.disposicion;
  const nombreDe = (clave: string): string => {
    const t = cn.traidos.find((x) => clave === `u~${x.id}`);
    return t ? n.pregunta(t.variable) : n.grafico(clave);
  };
  const cambioDeDisposicion = firma(antes.disposicion) !== firma(d);
  if (d.tipo === "relacion" && cambioDeDisposicion) return `Entre "${n.opcion(d.variable, d.codigo)}"`;
  if (cambioDeDisposicion && d.tipo === "gemelo" && cn.comparar) return `Mismo gráfico por ${minuscula(n.pregunta(cn.comparar))}`;
  const entra = cn.filtro.find((f) => !ca.filtro.some((x) => x.variable === f.variable && x.codigo === f.codigo));
  if (entra) return `${n.pregunta(entra.variable)}: ${n.opcion(entra.variable, entra.codigo)}`;
  const traido = cn.traidos.find((t) => !ca.traidos.some((x) => mismoTraido(x, t)));
  if (traido) return `Con ${minuscula(n.pregunta(traido.variable))}`;
  if (cn.comparar && cn.comparar !== ca.comparar) return `Por ${minuscula(n.pregunta(cn.comparar))}`;
  if (cambioDeDisposicion && d.tipo === "foco") return nombreDe(d.clave);
  if (cambioDeDisposicion && d.tipo === "dos") return `Con ${minuscula(nombreDe(d.b))}`;
  if (cn.tarjeta && (firma(cn.tarjeta) !== firma(ca.tarjeta ?? null) || firma(ahora.comparacion) !== firma(antes.comparacion))) {
    const grupo = ahora.comparacion ? n.grupo(ahora.comparacion.por) : null;
    return `${n.opcion(cn.tarjeta.variable, cn.tarjeta.codigo)}, ${grupo === null ? "con el total" : `por ${minuscula(grupo)}`}`;
  }
  const sale = ca.filtro.find((f) => !cn.filtro.some((x) => x.variable === f.variable));
  if (sale) return `Sin ${minuscula(n.pregunta(sale.variable))}`;
  const quitado = ca.traidos.find((t) => !cn.traidos.some((x) => mismoTraido(x, t)));
  if (quitado) return `Sin ${minuscula(n.pregunta(quitado.variable))}`;
  if (ca.comparar && !cn.comparar) return "Sin comparar";
  if (cn.resaltada && firma(cn.resaltada) !== firma(ca.resaltada ?? null)) return `${n.opcion(cn.resaltada.variable, cn.resaltada.codigo)}, resaltada`;
  if (ca.resaltada && !cn.resaltada) return "Sin resaltar";
  if ((ca.tarjeta && !cn.tarjeta) || (!ca.cerrada && cn.cerrada)) return "Sin la tarjeta";
  if (Boolean(ca.conTotal) !== Boolean(cn.conTotal)) return cn.conTotal ? "Frente al total" : "Sin el total";
  if (Boolean(ca.orden) !== Boolean(cn.orden)) return cn.orden ? ROTULO_DEL_ORDEN : "Orden original";
  if ((ca.reparto ?? null) !== (cn.reparto ?? null)) return ROTULO_DEL_REPARTO[cn.reparto ?? "ambos"];
  return "Escena completa";
}

/** Los pasos que se ven en el hilo: hasta el cursor, sin el guion. */
export function pasosDelHilo(h: Hilo, n: NombresDelHilo): { indice: number; texto: string; actual: boolean }[] {
  return h.pasos.slice(1, h.cursor + 1).map((p, k) => ({ indice: k + 1, texto: rotuloDelCambio(h.pasos[k], p, n), actual: k + 1 === h.cursor }));
}

// --- Respuestas ---------------------------------------------------------------------------------------

/** Lo que un paso tiene puesto, en palabras: filtros, comparación, tarjeta y total. */
export function condicionesDelPaso(p: Paso, n: NombresDelHilo): string[] {
  const c = p.condiciones;
  const t = c.tarjeta;
  const grupo = p.comparacion ? n.grupo(p.comparacion.por) : null;
  // El filtro de una relación ya lo dice su título.
  const d = p.disposicion;
  const filtros = c.filtro.filter((f) => !(d.tipo === "relacion" && f.variable === d.variable));
  return [
    ...filtros.map((f) => `${n.pregunta(f.variable)}: ${n.opcion(f.variable, f.codigo)}`),
    ...(c.comparar ? [`Por ${minuscula(n.pregunta(c.comparar))}`] : []),
    ...(t ? [`${n.opcion(t.variable, t.codigo)}, ${grupo === null ? "con el total" : `por ${minuscula(grupo)}`}`] : []),
    ...(c.conTotal ? ["Frente al total"] : []),
    ...(c.orden ? [ROTULO_DEL_ORDEN] : []),
    ...(c.reparto ? [ROTULO_DEL_REPARTO[c.reparto]] : []),
    ...(c.resaltada ? [`${n.opcion(c.resaltada.variable, c.resaltada.codigo)}, resaltada`] : []),
  ];
}

export type Respuesta = { escena: string; paso: Paso; anclada: boolean };

/** El último paso visto de cada escena explorada y los anclados, en el orden en que se exploraron las escenas. */
export function respuestas(hilos: readonly Hilo[]): Respuesta[] {
  return hilos.flatMap((h) => {
    const anclados = h.anclados ?? [];
    const ultimo = h.pasos[h.cursor > 0 ? h.cursor : h.retomar];
    const conUltimo = ultimo && !esElGuion(ultimo) && !anclados.some((p) => mismoPaso(p, ultimo)) ? [{ escena: h.escena, paso: ultimo, anclada: false }] : [];
    return [...anclados.map((paso) => ({ escena: h.escena, paso, anclada: true })), ...conUltimo];
  });
}

/** Ancla un paso, o lo suelta si ya lo estaba. */
export function alternarAncla(h: Hilo, p: Paso): Hilo {
  const anclados = h.anclados ?? [];
  return { ...h, anclados: anclados.some((x) => mismoPaso(x, p)) ? anclados.filter((x) => !mismoPaso(x, p)) : [...anclados, p] };
}

/** El hilo en un paso respondido antes: el suyo, si sigue en el hilo, o uno nuevo. */
export function reabrir(h: Hilo, p: Paso): Hilo {
  const i = h.pasos.findIndex((x, k) => k > 0 && mismoPaso(x, p));
  return i > 0 ? { ...h, cursor: i, retomar: i } : poner({ ...h, cursor: h.pasos.length - 1 }, p);
}

// --- Volver al total, gemelo ----------------------------------------------------------------------

/**
 * "Volver al total" (prototipo, `alTotal`): quita de una vez la comparación, los filtros, el resaltado, la tarjeta, el orden,
 * el reparto (sin comparación no hay tabla al lado) y la raya del total. Lo traído en vivo se queda: es otro gráfico, no
 * una condición de este.
 */
export function condicionesAlTotal(c: Condiciones): Condiciones {
  const { conTotal: _t, ...resto } = c;
  return limpioDeVivo({ ...resto, comparar: null, filtro: [], resaltada: null, tarjeta: null, orden: false, reparto: null });
}

/** ¿Hay algo que "Volver al total" quite? */
export const hayAlgoQueQuitar = (c: Condiciones): boolean => c.comparar !== null || c.filtro.length > 0 || !!c.resaltada || !!c.tarjeta || !!c.orden || c.conTotal === true;

/** La última pregunta con que se comparó en el hilo, hasta el paso que se ve (la del gemelo cuando no se compara). */
export function ultimaComparacion(h: Hilo): string | null {
  for (let i = Math.min(h.cursor, h.pasos.length - 1); i >= 0; i -= 1) {
    const v = h.pasos[i]?.condiciones.comparar;
    if (v) return v;
  }
  return null;
}

/** Por qué no hay "Mismo gráfico comparado". */
export const CAUSA_GEMELO_SIN_PREGUNTA = "Primero compara el gráfico por una pregunta.";

/**
 * El paso con el mismo gráfico comparado al lado del gráfico `clave`: con la pregunta que se compara o, si no se compara,
 * con la última del hilo (prototipo, `ultima`). La tarjeta de diferencias se cierra: con dos gráficos no cabe.
 */
export function pasoGemelo(p: Paso, clave: string, ultima: string | null, cerrarTarjeta: (c: Condiciones) => Condiciones): Paso | { causa: string } {
  const comparar = p.condiciones.comparar ?? ultima;
  if (!comparar) return { causa: CAUSA_GEMELO_SIN_PREGUNTA };
  return { disposicion: { tipo: "gemelo", clave }, condiciones: cerrarTarjeta({ ...p.condiciones, comparar }), comparacion: null };
}
