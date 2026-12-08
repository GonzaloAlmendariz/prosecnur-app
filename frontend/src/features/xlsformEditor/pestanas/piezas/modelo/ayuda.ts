// =============================================================================
// piezas/modelo/ayuda.ts — ayuda por pieza y pasos de su ejemplo animado
// =============================================================================
// Port de `AYUDA` y `ayPasos`/`ayVaciar` del prototipo. Los ejemplos del prototipo usaban las preguntas de su proyecto
// de práctica; aquí cada ejemplo toma preguntas del formulario abierto por su tipo (la primera que sirve). Si el
// formulario no tiene preguntas del tipo, el ejemplo se arma con lo que no depende de él (el puntaje de una categoría
// de una escala o de una dicotomía, cuántas opciones se marcaron, los días desde una fecha, cifras, un número al azar
// fijo). El puntaje nunca sale de una lista sin orden (prioridades, parentesco, respuestas de conocimiento): no hay
// categoría que valga más que otra.
// Quedan sin ejemplo (null), en vez de mostrar uno falso:
// - las piezas que existen para nombrar algo que el formulario no tiene: una pregunta de opciones (lo que equivale,
//   el promedio y la suma con equivalencias, cuántas opciones se marcaron, una de las opciones marcadas, el texto de
//   una opción, que pide una opción única y una múltiple con la misma lista), una repetición, una pregunta numérica dentro de ella (la suma, el mayor y el menor valor entre
//   vueltas) o una fecha (los días entre dos fechas, los años cumplidos, los minutos entre dos momentos);
// - en Restricciones, el ejemplo que no encaja con el tipo de la pregunta. Cada ejemplo de restricción sigue el tipo
//   de la respuesta (número, texto, fecha, hora, opción única u opción múltiple), y si la pieza trae "Ejemplo con
//   datos" y esos datos no son una respuesta posible de ese tipo (una cifra en una fecha, un código que no está en la
//   lista), no hay ejemplo: los datos son fijos por pieza y no se pueden adaptar al tipo.
// Brújula: la ayuda explica, no inserta.
// Los datos de ejemplo ("Ejemplo con datos") solo van en los ejemplos que usan "la respuesta": los demás dependen de
// qué preguntas tome el ejemplo y no se pueden fijar de antemano.
// =============================================================================

import type { CompareOp as CompareOpPieza } from "../../../logic/ast";
import type { AyudaPieza, ClavePieza, ContextoArmador, Nodo, PasoEjemplo, PreguntaArmador, Ruta } from "../tipos";
import { crearPregunta, esNodo, obtener, poner } from "./arbol";
import { opcionesDePregunta } from "./contexto";

const NUM = ["integer", "decimal"];
const SELECCION = ["select_one", "select_multiple"];

const num = (v: number): Nodo => ({ k: "num", v });
const txt = (v: string): Nodo => ({ k: "txt", v });
const resp: Nodo = { k: "resp" };
const hoy: Nodo = { k: "hoy" };
const cmpR = (op: CompareOpPieza, b: Nodo): Nodo => ({ k: "cmp", a: { k: "resp" }, op, b });
const cmpP = (id: string, op: CompareOpPieza, b: Nodo): Nodo => ({ k: "cmp", a: crearPregunta(id), op, b });

const otras = (ctx: ContextoArmador) => ctx.preguntas.filter((p) => p.nombre !== ctx.actual.nombre);
const deTipo = (ctx: ContextoArmador, tipos: string[], f: (p: PreguntaArmador) => boolean = () => true) =>
  otras(ctx).filter((p) => tipos.includes(p.tipo) && f(p));
const conOpciones = (ctx: ContextoArmador, tipos = SELECCION) => deTipo(ctx, tipos, (p) => opcionesDePregunta(ctx, p).length > 0);
const codigos = (ctx: ContextoArmador, p: PreguntaArmador) => opcionesDePregunta(ctx, p).map((o) => o.nombre);
const enRep = (ctx: ContextoArmador, tipos: string[] | null) =>
  otras(ctx).filter((p) => p.repeticion && (!tipos || tipos.includes(p.tipo)));
/** Preguntas de opción única que comparten lista (y la lista sirve, si se pide), para sumar o promediar. */
function bloque(ctx: ContextoArmador, max: number, sirve: (p: PreguntaArmador) => boolean = () => true): PreguntaArmador[] {
  const porLista = new Map<string, PreguntaArmador[]>();
  for (const p of conOpciones(ctx, ["select_one"]).filter(sirve)) porLista.set(p.lista!, [...(porLista.get(p.lista!) ?? []), p]);
  return ([...porLista.values()].find((ps) => ps.length >= 2) ?? []).slice(0, max);
}
const opcionesActuales = (ctx: ContextoArmador) => codigos(ctx, ctx.actual);

// Categorías que no son una respuesta de fondo: no sabe, no responde, no aplica y sus códigos habituales.
const ESPECIAL_CODIGO = /^(-?\d*(77|88|98|99)|-[0-9]+)$/;
const ESPECIAL_ROTULO = /\bno\s+(sabe|responde|opina|aplica|precisa|recuerda)\b|prefiere no|ns\s*\/\s*nr|^otr[oa]s?\b/i;
/** Códigos de las categorías de fondo, sin las especiales; si todas son especiales, todas. */
function sustantivos(ctx: ContextoArmador, p: PreguntaArmador): string[] {
  const ops = opcionesDePregunta(ctx, p);
  const fondo = ops.filter((o) => !ESPECIAL_CODIGO.test(o.nombre) && !ESPECIAL_ROTULO.test(o.rotulo ?? ""));
  return (fondo.length ? fondo : ops).map((o) => o.nombre);
}
// Grado de una escala: acuerdo, frecuencia, satisfacción, calificación o intensidad.
const GRADO = /(?<!\p{L})(muy|poco|nada|algo|bastante|mucho|totalmente|parcialmente|acuerdo|desacuerdo|siempre|nunca|casi|veces|rara|frecuente(?:mente)?|satisfech[oa]s?|insatisfech[oa]s?|buen[oa]?|mal[oa]?|regular|excelente|p[eé]sim[oa]|mejor|peor|alt[oa]|baj[oa]|medi[oa]|importantes?|probable|improbable|f[aá]cil|dif[ií]cil)(?!\p{L})/iu;
const CIFRA = /^\s*-?\d+(?:[.,]\d+)?\s*$/;
/**
 * Lista con orden: tres o más categorías de fondo y todas son grados de una escala ("Muy en desacuerdo" a "Muy de
 * acuerdo", "Nunca" a "Siempre") o cifras. En una lista sin orden (prioridades, parentesco, respuestas de
 * conocimiento) dar más puntaje a la última categoría que a la primera no significa nada.
 */
function ordenada(ctx: ContextoArmador, p: PreguntaArmador): boolean {
  const fondo = new Set(sustantivos(ctx, p));
  const ops = opcionesDePregunta(ctx, p).filter((o) => fondo.has(o.nombre));
  return ops.length >= 3 && ops.every((o) => GRADO.test(o.rotulo ?? "") || CIFRA.test(o.rotulo ?? ""));
}
/**
 * Código de la categoría afirmativa de una dicotomía ("Sí", "Yes" o el código 1), o null si la lista no es una
 * dicotomía o no se reconoce cuál es. En una dicotomía no hay orden que suponer: la afirmativa vale 1 y la otra 0.
 */
function afirmativa(ctx: ContextoArmador, p: PreguntaArmador): string | null {
  const cods = sustantivos(ctx, p);
  if (cods.length !== 2) return null;
  const ops = opcionesDePregunta(ctx, p).filter((o) => cods.includes(o.nombre));
  return (ops.find((o) => /^\s*(s[ií]|yes)(?!\p{L})/iu.test(o.rotulo ?? "")) ?? ops.find((o) => o.nombre === "1"))?.nombre ?? null;
}

/** Categoría que vale 1 en un puntaje: la más alta de una escala o la afirmativa de una dicotomía; en otra lista, null. */
function categoriaQuePuntua(ctx: ContextoArmador, p: PreguntaArmador): string | null {
  return ordenada(ctx, p) ? sustantivos(ctx, p).at(-1) ?? null : afirmativa(ctx, p);
}

/** Códigos de las categorías especiales de la lista. */
const especiales = (ctx: ContextoArmador, p: PreguntaArmador) => {
  const fondo = new Set(sustantivos(ctx, p));
  return codigos(ctx, p).filter((c) => !fondo.has(c));
};

/** Clase de la respuesta de la pregunta actual, para que un ejemplo de restricción siga su tipo. */
type Clase = "numero" | "texto" | "fecha" | "hora" | "unica" | "multiple";
function claseDe(tipo: string): Clase {
  if (tipo === "text") return "texto";
  if (tipo === "date" || tipo === "datetime") return "fecha";
  if (tipo === "time") return "hora";
  if (tipo === "select_one") return "unica";
  if (tipo === "select_multiple") return "multiple";
  return "numero";
}
type Ejemplo = (ctx: ContextoArmador) => Nodo | null;
/** Ejemplo de restricción por clase de respuesta; la clase que no tiene uno coherente queda sin ejemplo. */
const segun = (fs: Partial<Record<Clase, Ejemplo>>): Ejemplo => (ctx) => fs[claseDe(ctx.actual.tipo)]?.(ctx) ?? null;
/** "Cuántos caracteres tiene la respuesta" comparado con una cifra: así se compara un texto. */
const largoR = (op: CompareOpPieza, n: number): Nodo => cmpN({ k: "largo", a: { k: "resp" } }, op, n);
const incluye = (opcion: string): Nodo => ({ k: "incluye", opcion });

/** Un dato de ejemplo es una respuesta posible de la pregunta actual. */
function datoPosible(v: string | string[], ctx: ContextoArmador): boolean {
  const vs = Array.isArray(v) ? v : [v];
  if (vs.every((x) => x === "")) return true;
  switch (claseDe(ctx.actual.tipo)) {
    case "numero": return vs.every((x) => x === "" || Number.isFinite(Number(x)));
    case "texto": return true;
    case "fecha": case "hora": return false;
    case "unica": case "multiple": { const cs = opcionesActuales(ctx); return vs.every((x) => x === "" || cs.includes(x)); }
  }
}

function esOpcionDe(ctx: ContextoArmador): Nodo | null {
  const p = conOpciones(ctx)[0];
  return p ? { k: "esOpcion", p1: p.nombre, ops: codigos(ctx, p).slice(0, 2) } : null;
}
function dosNumericas(ctx: ContextoArmador): [string, string] | null {
  const ps = deTipo(ctx, NUM);
  return ps.length >= 2 ? [ps[0]!.nombre, ps[1]!.nombre] : null;
}
const una = (ctx: ContextoArmador, tipos: string[]) => deTipo(ctx, tipos)[0]?.nombre ?? null;

/** Un número al azar entre 0 y 1 que no cambia: no depende del formulario. */
const azarFijo: Nodo = { k: "unaVez", a: { k: "azar" } };
function cmpN(a: Nodo, op: CompareOpPieza, b: number): Nodo {
  return { k: "cmp", a, op, b: num(b) };
}

/**
 * Valores numéricos que da el formulario, por clase: preguntas numéricas, el puntaje de una categoría de opción única
 * (vale 1 y las demás 0; la más alta de una escala o la afirmativa de una dicotomía, nunca una de una lista sin orden),
 * cuántas opciones se marcaron y días desde una fecha. Solo preguntas fuera de repeticiones.
 */
function valoresNumericos(ctx: ContextoArmador): Nodo[][] {
  const fuera = (ps: PreguntaArmador[]) => ps.filter((p) => !p.repeticion);
  return [
    fuera(deTipo(ctx, NUM)).map((p) => crearPregunta(p.nombre)),
    fuera(conOpciones(ctx, ["select_one"])).flatMap((p): Nodo[] => {
      const c = categoriaQuePuntua(ctx, p);
      return c ? [{ k: "equivale", p1: p.nombre, eq: [{ ops: [c], v: 1 }], resto: "cero" }] : [];
    }),
    fuera(conOpciones(ctx, ["select_multiple"])).map((p): Nodo => ({ k: "contar", pm: p.nombre })),
    fuera(deTipo(ctx, ["date"])).map((p): Nodo => ({ k: "dias", a: crearPregunta(p.nombre), b: hoy })),
  ];
}
/** Dos valores de la misma clase, para sumar, promediar u operar; si el formulario no tiene, cifras. */
function dosValores(ctx: ContextoArmador): [Nodo, Nodo] {
  const par = valoresNumericos(ctx).find((vs) => vs.length >= 2);
  return par ? [par[0]!, par[1]!] : [num(10), num(3)];
}
/** Condiciones que da el formulario sin preguntas numéricas: una categoría marcada o los días desde una fecha. */
function condicionesSinNumeros(ctx: ContextoArmador): Nodo[] {
  return [
    ...conOpciones(ctx).filter((p) => !p.repeticion).map((p): Nodo => ({ k: "esOpcion", p1: p.nombre, ops: codigos(ctx, p).slice(0, 1) })),
    ...deTipo(ctx, ["date"], (p) => !p.repeticion).map((p) => cmpN({ k: "dias", a: crearPregunta(p.nombre), b: hoy }, ">", 30)),
  ];
}
/** Una comparación: los días desde una fecha o, sin fechas, un número al azar fijo. */
function unaComparacion(ctx: ContextoArmador): Nodo {
  const f = una(ctx, ["date"]);
  return f ? cmpN({ k: "dias", a: crearPregunta(f), b: hoy }, ">", 30) : cmpN(azarFijo, "<", 0.5);
}
/** Una condición del formulario; sin preguntas que sirvan, sobre un número al azar fijo. */
const unaCondicion = (ctx: ContextoArmador): Nodo => condicionesSinNumeros(ctx)[0] ?? cmpN(azarFijo, "<", 0.5);
/** Dos condiciones para unir; sin preguntas que sirvan, dos tramos de un número al azar fijo. */
function dosCondiciones(ctx: ContextoArmador, sinFormulario: [Nodo, Nodo]): [Nodo, Nodo] {
  const cs = condicionesSinNumeros(ctx);
  if (cs.length >= 2) return [cs[0]!, cs[1]!];
  return cs[0] ? [cs[0], sinFormulario[1]] : sinFormulario;
}
/** Condición sobre otra pregunta de la misma repetición, para elegir la vuelta. */
function condicionEnVuelta(ctx: ContextoArmador, rep: string | null, salvo: string): Nodo | null {
  const deRep = enRep(ctx, null).filter((x) => x.repeticion === rep);
  const n = deRep.find((x) => NUM.includes(x.tipo));
  if (n) return cmpP(n.nombre, "=", num(1));
  const s = deRep.find((x) => x.tipo === "select_one" && codigos(ctx, x).length > 0);
  if (s) return { k: "esOpcion", p1: s.nombre, ops: codigos(ctx, s).slice(0, 1) };
  const q = deRep.find((x) => x.nombre !== salvo) ?? deRep[0];
  return q ? { k: "llena", a: crearPregunta(q.nombre) } : null;
}

/** Una pregunta numérica de una repetición en las vueltas que cumplen una condición sobre otra de sus preguntas. */
function vueltasQueCumplen(ctx: ContextoArmador, k: "sumaDonde" | "mayorDonde" | "menorDonde"): Nodo | null {
  const p = enRep(ctx, NUM)[0];
  const c = p ? condicionEnVuelta(ctx, p.repeticion, p.nombre) : null;
  return p && c ? { k, pr: p.nombre, c } : null;
}

/**
 * Promedio de dos preguntas con la misma lista. Con una lista con orden, la última categoría vale 2 y la anterior 1.
 * En una dicotomía, la afirmativa vale 1 y las demás 0. Una lista sin orden o una dicotomía sin afirmativa
 * reconocible no da ejemplo.
 */
function indicePromedio(ctx: ContextoArmador): Nodo | null {
  const ps = bloque(ctx, 2, (p) => ordenada(ctx, p) || afirmativa(ctx, p) !== null);
  if (ps.length < 2) return null;
  const nombres = ps.map((p) => p.nombre);
  if (ordenada(ctx, ps[0]!)) {
    const cods = sustantivos(ctx, ps[0]!);
    return { k: "promedio", ps: nombres, eq: [{ ops: [cods.at(-1)!], v: 2 }, { ops: [cods.at(-2)!], v: 1 }], resto: "cero" };
  }
  const si = afirmativa(ctx, ps[0]!);
  return si ? { k: "promedio", ps: nombres, eq: [{ ops: [si], v: 1 }], resto: "cero" } : null;
}

const BASE: Partial<Record<ClavePieza, AyudaPieza>> = {
  entre: {
    descripcion: "Se cumple cuando el valor queda dentro de un mínimo y un máximo, los dos incluidos.",
    ejemplo: {
      restriccion: segun({
        numero: () => ({ k: "entre", a: resp, lo: num(18), hi: num(65) }),
        texto: () => ({ k: "entre", a: { k: "largo", a: resp }, lo: num(2), hi: num(50) }),
      }),
    },
    datos: { restriccion: { ".": "30" } },
  },
  cmp: {
    descripcion: "Compara dos valores: igual, distinto, mayor, menor, mayor o igual, o menor o igual.",
    ejemplo: {
      restriccion: segun({
        numero: () => cmpR("<=", num(20)),
        texto: () => largoR("<=", 20),
        // Una hora se compara con otra hora: la de fin es posterior a la de inicio.
        hora: (ctx) => { const p = una(ctx, ["time"]); return p ? cmpR(">", { k: "preg", id: p }) : null; },
      }),
      calculo: (ctx) => { const p = una(ctx, NUM); return p ? cmpP(p, ">", num(4)) : unaComparacion(ctx); },
    },
    datos: { restriccion: { ".": "25" } },
  },
  llena: {
    descripcion: "Se cumple cuando la pregunta tiene respuesta. Junto con \"Se exige solo cuando\", la vuelve obligatoria en ciertos casos.",
    ejemplo: { restriccion: () => ({ k: "llena", a: resp }) },
    datos: { restriccion: { ".": "" } },
  },
  distinta: {
    descripcion: "Se cumple cuando la respuesta no repite la de otras preguntas. Se usa en rankings: la segunda prioridad no puede ser la misma que la primera.",
    ejemplo: {
      restriccion: (ctx) => {
        const p = otras(ctx).find((q) => q.tipo === ctx.actual.tipo && (q.tipo !== "select_one" || q.lista === ctx.actual.lista));
        return p ? { k: "distinta", ps: [p.nombre] } : null;
      },
    },
  },
  sumaIgual: {
    descripcion: "Se cumple cuando la respuesta es igual a la suma de otras preguntas, por ejemplo el total de personas frente a hombres más mujeres.",
    ejemplo: { restriccion: (ctx) => { const d = dosNumericas(ctx); return d ? { k: "sumaIgual", ps: d } : null; } },
  },
  esOpcion: {
    descripcion: "Se cumple cuando una pregunta de opciones tiene marcada alguna de las categorías elegidas.",
    ejemplo: { restriccion: esOpcionDe, calculo: esOpcionDe },
  },
  esEntero: {
    descripcion: "Se cumple cuando el número no tiene decimales.",
    ejemplo: { restriccion: () => ({ k: "esEntero", a: resp }) },
    datos: { restriccion: { ".": "2.5" } },
  },
  decimales: {
    descripcion: "Se cumple cuando el número no pasa de la cantidad de decimales indicada.",
    ejemplo: { restriccion: () => ({ k: "decimales", a: resp, n: 2 }) },
    datos: { restriccion: { ".": "12.345" } },
  },
  formato: {
    descripcion: "Describe la forma que debe tener un texto, parte por parte: cuántos dígitos, letras o signos fijos lleva.",
    ejemplo: { restriccion: () => ({ k: "formato", a: resp, fmt: "propio", partes: [{ n: 8, cl: "dig" }] }) },
  },
  incluye: {
    descripcion: "Se cumple cuando entre las opciones marcadas está la opción elegida.",
    ejemplo: { restriccion: (ctx) => { const o = opcionesActuales(ctx)[0]; return o ? { k: "incluye", opcion: o } : null; } },
  },
  sola: {
    descripcion: "Las opciones elegidas, como \"No sabe\", no pueden marcarse junto con otras.",
    ejemplo: { restriccion: (ctx) => { const o = opcionesActuales(ctx).at(-1); return o ? { k: "sola", ops: [o] } : null; } },
  },
  max: { descripcion: "Limita cuántas opciones se pueden marcar como máximo.", ejemplo: { restriccion: () => ({ k: "max", n: 3 }) } },
  min: { descripcion: "Pide marcar al menos una cantidad de opciones.", ejemplo: { restriccion: () => ({ k: "min", n: 2 }) } },
  exacto: {
    descripcion: "Pide marcar exactamente una cantidad de opciones, como en \"elija sus tres principales\".",
    ejemplo: { restriccion: () => ({ k: "exacto", n: 3 }) },
  },
  o: {
    descripcion: "Agrupa condiciones: basta con que se cumpla una.",
    ejemplo: {
      restriccion: segun({
        numero: () => ({ k: "o", items: [cmpR("=", num(99)), { k: "entre", a: resp, lo: num(0), hi: num(20) }] }),
        texto: () => ({ k: "o", items: [cmpR("=", txt("99")), largoR(">=", 3)] }),
        unica: (ctx) => { const c = opcionesActuales(ctx); return c.length >= 2 ? { k: "o", items: [cmpR("=", txt(c[0]!)), cmpR("=", txt(c[1]!))] } : null; },
        multiple: (ctx) => { const c = opcionesActuales(ctx); return c.length >= 2 ? { k: "o", items: [incluye(c[0]!), incluye(c[1]!)] } : null; },
      }),
      calculo: (ctx) => {
        const d = dosNumericas(ctx);
        const items = d ? [cmpP(d[0], ">", num(8)), cmpP(d[1], "=", num(1))] : dosCondiciones(ctx, [cmpN(azarFijo, "<", 0.25), cmpN(azarFijo, ">", 0.75)]);
        return { k: "o", items };
      },
    },
    datos: { restriccion: { ".": "99" } },
  },
  y: {
    descripcion: "Agrupa condiciones: tienen que cumplirse todas.",
    ejemplo: {
      restriccion: segun({
        numero: (ctx) => { const p = una(ctx, NUM); return { k: "y", items: [cmpR(">=", num(1)), cmpR("<=", p ? crearPregunta(p) : num(20))] }; },
        texto: () => ({ k: "y", items: [largoR(">=", 2), largoR("<=", 50)] }),
        // Una fecha que no está en el futuro y es del último año.
        fecha: () => ({ k: "y", items: [cmpR("<=", hoy), cmpN({ k: "dias", a: resp, b: hoy }, "<=", 365)] }),
        // Ninguna de las categorías especiales (no sabe, no responde); sin dos en la lista, no hay un "y" natural.
        unica: (ctx) => {
          const e = especiales(ctx, ctx.actual);
          return e.length >= 2 ? { k: "y", items: [cmpR("!=", txt(e[0]!)), cmpR("!=", txt(e[1]!))] } : null;
        },
        multiple: () => ({ k: "y", items: [{ k: "min", n: 1 }, { k: "max", n: 3 }] }),
      }),
      calculo: (ctx) => {
        const d = dosNumericas(ctx);
        const items = d ? [cmpP(d[0], ">", num(0)), cmpP(d[1], ">", num(0))] : dosCondiciones(ctx, [cmpN(azarFijo, ">=", 0.25), cmpN(azarFijo, "<", 0.75)]);
        return { k: "y", items };
      },
    },
  },
  no: {
    descripcion: "Invierte una condición: se cumple cuando la de adentro no se cumple.",
    ejemplo: {
      restriccion: segun({
        numero: () => ({ k: "no", x: cmpR("=", num(0)) }),
        texto: () => ({ k: "no", x: cmpR("=", txt("0")) }),
        unica: (ctx) => { const c = opcionesActuales(ctx).at(-1); return c ? { k: "no", x: cmpR("=", txt(c)) } : null; },
        multiple: (ctx) => { const c = opcionesActuales(ctx).at(-1); return c ? { k: "no", x: incluye(c) } : null; },
      }),
      calculo: (ctx) => ({ k: "no", x: esOpcionDe(ctx) ?? unaCondicion(ctx) }),
    },
    datos: { restriccion: { ".": "0" } },
  },
  resp: {
    descripcion: "El valor que se está respondiendo en esta pregunta.",
    ejemplo: {
      restriccion: segun({
        numero: () => cmpR(">", num(0)),
        texto: () => largoR(">", 0),
        unica: (ctx) => { const c = opcionesActuales(ctx)[0]; return c ? cmpR("!=", txt(c)) : null; },
      }),
    },
    datos: { restriccion: { ".": "4" } },
  },
  num: {
    descripcion: "Un número fijo que escribe el analista.",
    ejemplo: {
      restriccion: segun({ numero: () => cmpR("<=", num(20)), texto: () => largoR("<=", 20), unica: () => cmpR("!=", num(0)) }),
      calculo: (ctx) => {
        const p = una(ctx, NUM);
        return p ? { k: "arit", a: crearPregunta(p), aop: "*", b: num(12) } : unaComparacion(ctx);
      },
    },
    datos: { restriccion: { ".": "12" } },
  },
  txt: {
    descripcion: "Un texto fijo. En el XLSForm va entre comillas.",
    ejemplo: {
      restriccion: segun({
        numero: () => cmpR("!=", txt("0")),
        texto: () => cmpR("!=", txt("ninguno")),
        unica: (ctx) => { const c = opcionesActuales(ctx)[0]; return c ? cmpR("!=", txt(c)) : null; },
      }),
      calculo: (ctx) => {
        const p = una(ctx, ["text"]);
        return { k: "unir", a: txt(p ? "Código " : "Año "), b: p ? crearPregunta(p) : { k: "fechaComo", a: hoy, ff: "%Y" } };
      },
    },
  },
  hoy: {
    descripcion: "La fecha del día en que se llena la encuesta.",
    ejemplo: {
      // "Hoy" es una fecha: solo se compara con la respuesta de una pregunta de fecha.
      restriccion: segun({ fecha: () => cmpR("<=", hoy) }),
      calculo: (ctx) => { const p = una(ctx, ["date"]); return p ? { k: "dias", a: crearPregunta(p), b: hoy } : { k: "fechaComo", a: hoy, ff: "%d/%m/%Y" }; },
    },
  },
  anio: {
    descripcion: "El año en curso, tomado de la fecha del teléfono.",
    // El año actual es un número: se compara con una respuesta numérica, como el año de construcción.
    ejemplo: { restriccion: segun({ numero: () => cmpR("<=", { k: "anio" }) }) },
    datos: { restriccion: { ".": "2031" } },
  },
  dias: {
    descripcion: "Cuántos días hay entre dos fechas.",
    ejemplo: {
      // Los días se cuentan desde una fecha: solo con la respuesta de una pregunta de fecha.
      restriccion: segun({ fecha: () => ({ k: "cmp", a: { k: "dias", a: resp, b: hoy }, op: "<=", b: num(30) }) }),
      calculo: (ctx) => { const p = una(ctx, ["date"]); return p ? { k: "dias", a: crearPregunta(p), b: hoy } : null; },
    },
  },
  largo: {
    descripcion: "Cuántos caracteres tiene un texto, contando los espacios.",
    ejemplo: {
      restriccion: () => ({ k: "entre", a: { k: "largo", a: resp }, lo: num(2), hi: num(50) }),
      calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "largo", a: crearPregunta(p) } : null; },
    },
    datos: { restriccion: { ".": "Ana" } },
  },
  si: {
    descripcion: "Da un resultado distinto según la condición que se cumpla. Los casos se revisan en orden y decide el primero que se cumple; si no se cumple ninguno, vale lo de \"en otro caso\".",
    ejemplo: {
      calculo: (ctx) => {
        const p = una(ctx, NUM);
        if (p) return { k: "si", casos: [{ c: cmpP(p, ">=", num(6)), v: txt("grande") }], sino: txt("pequeño") };
        // Sin preguntas numéricas, la asignación de una versión del cuestionario al azar.
        return { k: "si", casos: [{ c: cmpN(azarFijo, "<", 0.5), v: txt("A") }], sino: txt("B") };
      },
    },
  },
  sumaDe: {
    descripcion: "Suma varios valores, uno por fila.",
    ejemplo: { calculo: (ctx) => ({ k: "sumaDe", items: dosValores(ctx) }) },
  },
  promedioDe: {
    descripcion: "Promedia varios valores, uno por fila.",
    ejemplo: { calculo: (ctx) => ({ k: "promedioDe", items: dosValores(ctx) }) },
  },
  promedio: {
    descripcion: "Promedia varias preguntas de opciones después de convertir cada categoría en un número, fila por fila.",
    ejemplo: { calculo: (ctx) => indicePromedio(ctx) },
  },
  sumaP: {
    descripcion: "Suma varias preguntas de opciones después de convertir cada categoría en un número. Con \"equivale a 1\" y \"las demás valen 0\", cuenta en cuántas preguntas se respondió esa categoría.",
    ejemplo: {
      calculo: (ctx) => {
        const ps = bloque(ctx, 4);
        const cod = ps[0] ? sustantivos(ctx, ps[0])[0] : undefined;
        return ps.length >= 2 && cod ? { k: "sumaP", ps: ps.map((p) => p.nombre), eq: [{ ops: [cod], v: 1 }], resto: "cero" } : null;
      },
    },
  },
  arit: {
    descripcion: "Opera dos valores: suma, resta, multiplicación, división o resto de la división.",
    ejemplo: {
      calculo: (ctx) => {
        const d = dosNumericas(ctx);
        if (d) return { k: "arit", a: crearPregunta(d[0]), aop: "div", b: crearPregunta(d[1]) };
        // Sin dos preguntas numéricas: las semanas desde una fecha, o la suma de dos valores.
        const f = una(ctx, ["date"]);
        if (f) return { k: "arit", a: { k: "dias", a: crearPregunta(f), b: hoy }, aop: "div", b: num(7) };
        const [a, b] = dosValores(ctx);
        return { k: "arit", a, aop: "+", b };
      },
    },
  },
  redondear: {
    descripcion: "Redondea un número a 0, 1 o 2 decimales.",
    ejemplo: {
      calculo: (ctx) => {
        const d = dosNumericas(ctx);
        if (d) return { k: "redondear", a: { k: "arit", a: crearPregunta(d[0]), aop: "div", b: crearPregunta(d[1]) }, n: 1 };
        // Sin dos preguntas numéricas: los años desde una fecha, un índice de varias preguntas con la misma escala o
        // un cociente de cifras, con un decimal.
        const f = una(ctx, ["date"]);
        const indice = indicePromedio(ctx);
        const a: Nodo = f ? { k: "arit", a: { k: "dias", a: crearPregunta(f), b: hoy }, aop: "div", b: num(365) }
          : indice ?? { k: "arit", a: num(10), aop: "div", b: num(3) };
        return { k: "redondear", a, n: 1 };
      },
    },
  },
  entero: {
    descripcion: "Se queda con la parte entera de un número, sin redondear.",
    ejemplo: {
      calculo: (ctx) => {
        const p = una(ctx, NUM);
        const f = una(ctx, ["date"]);
        // Sin preguntas numéricas: las semanas completas desde una fecha, o la parte entera de un cociente de cifras.
        const a: Nodo = p ? { k: "arit", a: crearPregunta(p), aop: "div", b: num(2) }
          : f ? { k: "arit", a: { k: "dias", a: crearPregunta(f), b: hoy }, aop: "div", b: num(7) }
          : { k: "arit", a: num(10), aop: "div", b: num(3) };
        return { k: "entero", a };
      },
    },
  },
  primero: {
    descripcion: "Usa el primer valor; si está vacío, usa el segundo.",
    ejemplo: {
      calculo: (ctx) => {
        const p = una(ctx, NUM);
        if (p) return { k: "primero", a: crearPregunta(p), b: num(0) };
        const t = una(ctx, ["text"]);
        return t ? { k: "primero", a: crearPregunta(t), b: txt("sin dato") } : null;
      },
    },
  },
  comoNumero: {
    descripcion: "Lee un texto como número para poder operar con él.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "comoNumero", a: crearPregunta(p) } : null; } },
  },
  unaVez: {
    descripcion: "Calcula el valor la primera vez y no lo vuelve a cambiar, aunque cambien las respuestas.",
    ejemplo: { calculo: () => ({ k: "unaVez", a: { k: "azar" } }) },
  },
  azar: {
    descripcion: "Un número al azar entre 0 y 1, por ejemplo para asignar una versión del cuestionario.",
    ejemplo: { calculo: () => ({ k: "unaVez", a: { k: "azar" } }) },
  },
  equivale: {
    descripcion: "Convierte la categoría de una pregunta en un número, fila por fila.",
    ejemplo: {
      calculo: (ctx) => {
        // Una escala con orden: cada fila con sus propias categorías, las dos últimas valen 1 y las dos primeras -1 si
        // hay cuatro o más; si no, la última y la primera.
        const p = conOpciones(ctx).find((q) => ordenada(ctx, q));
        if (p) {
          const cods = sustantivos(ctx, p);
          const alto = cods.length >= 4 ? cods.slice(-2).reverse() : [cods.at(-1)!];
          const bajo = cods.length >= 4 ? cods.slice(0, 2) : [cods[0]!];
          return { k: "equivale", p1: p.nombre, eq: [{ ops: alto, v: 1 }, { ops: bajo, v: -1 }], resto: "no" };
        }
        // Sin escala, una dicotomía: la afirmativa vale 1 y la otra 0. Una lista sin orden no da ejemplo.
        for (const q of conOpciones(ctx)) {
          const si = afirmativa(ctx, q);
          if (si) return { k: "equivale", p1: q.nombre, eq: [{ ops: [si], v: 1 }], resto: "cero" };
        }
        return null;
      },
    },
  },
  contar: {
    descripcion: "Cuántas opciones se marcaron en una pregunta de opción múltiple.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["select_multiple"]); return p ? { k: "contar", pm: p } : null; } },
  },
  opcionN: {
    descripcion: "La opción que ocupa un lugar en la lista de marcadas: la primera, la segunda, y así.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["select_multiple"]); return p ? { k: "opcionN", lugar: num(1), pm: p } : null; } },
  },
  textoOp: {
    descripcion: "El rótulo de una opción a partir de su código.",
    ejemplo: {
      calculo: (ctx) => {
        // Un código y la lista a la que pertenece: una opción única y una opción múltiple con la misma lista (la
        // principal entre las marcadas). El control de la lista ofrece solo opciones múltiples. Sin ese par, nada.
        for (const pm of conOpciones(ctx, ["select_multiple"])) {
          const pc = deTipo(ctx, ["select_one"]).find((u) => u.lista === pm.lista);
          if (pc) return { k: "textoOp", pc: pc.nombre, pm: pm.nombre };
        }
        return null;
      },
    },
  },
  vuelta: {
    descripcion: "El número de la vuelta en curso dentro de una repetición: 1 para el primer miembro, 2 para el segundo.",
    ejemplo: { calculo: () => ({ k: "vuelta" }) },
  },
  sumaV: {
    descripcion: "Suma una pregunta en todas las vueltas de la repetición.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, NUM)[0]; return p ? { k: "sumaV", pr: p.nombre } : null; } },
  },
  cuantasV: {
    descripcion: "Cuántas vueltas tiene la repetición, por ejemplo cuántos miembros se registraron.",
    ejemplo: { calculo: (ctx) => { const r = Object.keys(ctx.repeticiones)[0]; return r ? { k: "cuantasV", rep: r } : null; } },
  },
  cuentaDonde: {
    descripcion: "Cuántas vueltas de la repetición cumplen una condición, por ejemplo cuántos miembros tienen menos de 18 años.",
    ejemplo: {
      calculo: (ctx) => {
        const p = enRep(ctx, NUM)[0];
        if (p) return { k: "cuentaDonde", rep: p.repeticion, c: cmpP(p.nombre, "<", num(18)) };
        const q = enRep(ctx, null)[0];
        const c = q ? condicionEnVuelta(ctx, q.repeticion, "") : null;
        return q && c ? { k: "cuentaDonde", rep: q.repeticion, c } : null;
      },
    },
  },
  mayorV: {
    descripcion: "El valor más alto de una pregunta entre todas las vueltas.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, NUM)[0]; return p ? { k: "mayorV", pr: p.nombre } : null; } },
  },
  menorV: {
    descripcion: "El valor más bajo de una pregunta entre todas las vueltas.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, NUM)[0]; return p ? { k: "menorV", pr: p.nombre } : null; } },
  },
  enVuelta: {
    descripcion: "El dato de una vuelta concreta, indicada por su número.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, null)[0]; return p ? { k: "enVuelta", pr: p.nombre, lugar: num(1) } : null; } },
  },
  donde: {
    descripcion: "El dato de la vuelta que cumple una condición, por ejemplo la edad de quien es jefe de hogar.",
    ejemplo: {
      calculo: (ctx) => {
        const p = enRep(ctx, null)[0];
        const c = p ? condicionEnVuelta(ctx, p.repeticion, p.nombre) : null;
        return p && c ? { k: "donde", pr: p.nombre, c } : null;
      },
    },
  },
  juntarV: {
    descripcion: "Junta las respuestas de todas las vueltas en un solo texto, separadas por coma.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, ["text"])[0] ?? enRep(ctx, null)[0]; return p ? { k: "juntarV", pr: p.nombre, sep: ", " } : null; } },
  },
  ahora: {
    descripcion: "La fecha y la hora del momento en que se calcula.",
    ejemplo: {
      calculo: (ctx) => {
        const p = una(ctx, ["datetime", "start"]);
        return p ? { k: "minutos", a: crearPregunta(p), b: { k: "ahora" } } : { k: "fechaComo", a: { k: "ahora" }, ff: "%H:%M" };
      },
    },
  },
  edad: {
    descripcion: "Los años cumplidos desde una fecha hasta hoy.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["date"]); return p ? { k: "edad", pf: p } : null; } },
  },
  minutos: {
    descripcion: "Cuántos minutos hay entre dos momentos, por ejemplo la duración de la entrevista.",
    ejemplo: {
      calculo: (ctx) => {
        const ps = deTipo(ctx, ["datetime", "start", "end"]);
        if (!ps[0]) return null;
        return { k: "minutos", a: crearPregunta(ps[0].nombre), b: ps[1] ? crearPregunta(ps[1].nombre) : { k: "ahora" } };
      },
    },
  },
  fechaComo: {
    descripcion: "Escribe una fecha con el formato elegido: solo el año, el mes, el día, o día/mes/año.",
    ejemplo: { calculo: () => ({ k: "fechaComo", a: hoy, ff: "%Y" }) },
  },
  unir: {
    descripcion: "Une dos textos en uno.",
    ejemplo: {
      calculo: (ctx) => {
        const p = una(ctx, ["text"]);
        return { k: "unir", a: txt(p ? "Código " : "Año "), b: p ? crearPregunta(p) : { k: "fechaComo", a: hoy, ff: "%Y" } };
      },
    },
  },
  unirTextos: {
    descripcion: "Une varios textos y respuestas en uno, en el orden de las filas; un espacio se escribe dentro del texto.",
    ejemplo: {
      calculo: (ctx) => {
        const p = una(ctx, ["text"]);
        return { k: "unirTextos", items: [txt(p ? "Código " : "Año "), p ? crearPregunta(p) : { k: "fechaComo", a: hoy, ff: "%Y" }] };
      },
    },
  },
  promedioV: {
    descripcion: "El promedio de una pregunta en todas las vueltas de la repetición, por ejemplo la edad promedio de los miembros.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, NUM)[0]; return p ? { k: "promedioV", pr: p.nombre } : null; } },
  },
  sorteo: {
    descripcion: "Elige uno de los valores, todos con la misma probabilidad, según un número al azar. Ese número va en su propio cálculo, con \"un número al azar\" y \"calculado una sola vez\"; si se pone aquí mismo, cada fila obtiene otro número.",
    ejemplo: { calculo: () => ({ k: "sorteo", a: azarFijo, items: [txt("A"), txt("B")] }) },
  },
  uuid: { descripcion: "Un código único para cada encuesta.", ejemplo: { calculo: () => ({ k: "uuid" }) } },
  parte: {
    descripcion: "Unos caracteres de un texto, contados desde el primero: del 1 al 3 son los tres primeros.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "parte", a: crearPregunta(p), lo: num(1), hi: num(3) } : null; } },
  },
  fechaHora: {
    descripcion: "Convierte un número de días contados desde el 1 de enero de 1970 en una fecha con su hora: 20454 es el 1 de enero de 2026.",
    ejemplo: { calculo: () => ({ k: "fechaHora", a: num(20454) }) },
  },
  fechaHoraComo: {
    descripcion: "Escribe una fecha con su hora en el formato elegido, por ejemplo día/mes/año y hora.",
    ejemplo: { calculo: () => ({ k: "fechaHoraComo", a: { k: "ahora" }, ff: "%d/%m/%Y %H:%M" }) },
  },
  unica: {
    descripcion: "La respuesta de esta vuelta no puede repetirse en otra vuelta de la misma repetición, por ejemplo un solo jefe de hogar o nombres distintos.",
    ejemplo: { restriccion: (ctx) => (ctx.actual.repeticion ? { k: "unica" } : null) },
  },
  haceDias: {
    descripcion: "La fecha de hoy menos unos días. Sirve para que una fecha no sea más antigua que eso, por ejemplo de los últimos 30 días.",
    ejemplo: {
      restriccion: segun({ fecha: () => cmpR(">=", { k: "haceDias", n: 30 }) }),
      calculo: () => ({ k: "haceDias", n: 7 }),
    },
  },
  contiene: {
    descripcion: "Un texto tiene dentro otro texto, en cualquier lugar. Con \"no se cumple que\", un texto sin espacios.",
    ejemplo: {
      restriccion: segun({ texto: () => ({ k: "no", x: { k: "contiene", a: resp, b: txt(" ") } }) }),
      calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "contiene", a: crearPregunta(p), b: txt("@") } : null; },
    },
    datos: { restriccion: { ".": "Ana" } },
  },
  empiezaCon: {
    descripcion: "Un texto empieza con otro texto, por ejemplo un celular que empieza con 9.",
    ejemplo: {
      restriccion: segun({ texto: () => ({ k: "empiezaCon", a: resp, b: txt("9") }) }),
      calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "empiezaCon", a: crearPregunta(p), b: txt("9") } : null; },
    },
    datos: { restriccion: { ".": "987654321" } },
  },
  mayorDe: {
    descripcion: "El mayor de varios valores, uno por fila.",
    ejemplo: { calculo: (ctx) => ({ k: "mayorDe", items: dosValores(ctx) }) },
  },
  menorDe: {
    descripcion: "El menor de varios valores, uno por fila.",
    ejemplo: { calculo: (ctx) => ({ k: "menorDe", items: dosValores(ctx) }) },
  },
  maxVueltas: {
    descripcion: "Cuántas vueltas de esta repetición pueden cumplir una condición como máximo, por ejemplo un solo jefe de hogar.",
    ejemplo: {
      restriccion: (ctx) => {
        if (!ctx.actual.repeticion) return null;
        const jefe = ctx.actual.tipo === "select_one" ? opcionesActuales(ctx)[0] : undefined;
        const c = jefe ? cmpR("=", txt(jefe)) : condicionEnVuelta(ctx, ctx.actual.repeticion, ctx.actual.nombre);
        return c ? { k: "maxVueltas", n: 1, c } : null;
      },
    },
  },
  sumaDonde: {
    descripcion: "Suma una pregunta solo en las vueltas que cumplen una condición, por ejemplo el ingreso de los mayores de edad.",
    ejemplo: { calculo: (ctx) => vueltasQueCumplen(ctx, "sumaDonde") },
  },
  mayorDonde: {
    descripcion: "El valor más alto de una pregunta entre las vueltas que cumplen una condición.",
    ejemplo: { calculo: (ctx) => vueltasQueCumplen(ctx, "mayorDonde") },
  },
  menorDonde: {
    descripcion: "El valor más bajo de una pregunta entre las vueltas que cumplen una condición.",
    ejemplo: { calculo: (ctx) => vueltasQueCumplen(ctx, "menorDonde") },
  },
  tabla: {
    descripcion: "Busca un dato en una tabla externa (archivo CSV) a partir de una clave.",
    ejemplo: {
      calculo: (ctx) => {
        // La clave es un código: una opción única, un número o un cálculo; una pregunta abierta solo si no hay otra.
        const p = una(ctx, ["select_one"]) ?? una(ctx, NUM) ?? una(ctx, ["calculate"]) ?? una(ctx, ["text"]);
        return { k: "tabla", tabla: "precios", col: "precio", clave: "codigo", a: p ? crearPregunta(p) : num(1) };
      },
    },
  },
};

/**
 * Ayuda por pieza. Un ejemplo de restricción con "Ejemplo con datos" solo se da si sus datos son una respuesta posible
 * de la pregunta actual: los datos son fijos por pieza y un ejemplo de fecha con la respuesta "25" sería falso.
 */
export const AYUDA: Partial<Record<ClavePieza, AyudaPieza>> = Object.fromEntries(
  Object.entries(BASE).map(([k, a]) => {
    const datos = a.datos?.restriccion;
    const ej = a.ejemplo.restriccion;
    if (!datos || !ej) return [k, a];
    const restriccion: Ejemplo = (ctx) => (Object.values(datos).every((v) => datoPosible(v, ctx)) ? ej(ctx) : null);
    return [k, { ...a, ejemplo: { ...a.ejemplo, restriccion } }];
  }),
);

// Campos que se eligen en la pieza (no son piezas hijas): la animación los muestra primero vacíos y luego elegidos.
const CONFIG = { p1: null, ps: [], ops: [], opcion: null } as const;
type CampoConfig = keyof typeof CONFIG;

/** Copia con sus piezas hijas vacías: cada hija entra en su propio paso. */
function vaciar(x: unknown): unknown {
  if (Array.isArray(x)) return x.map((y) => (y && typeof y === "object" ? (esNodo(y) ? null : vaciar(y)) : y));
  if (!x || typeof x !== "object") return x;
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x)) {
    o[k] = v && typeof v === "object" ? (Array.isArray(v) ? vaciar(v) : esNodo(v) ? null : vaciar(v)) : v;
  }
  return o;
}

const clonar = <T>(x: T): T => structuredClone(x);

/** Pasos de la animación de la ayuda (`ayPasos` del prototipo). */
export function pasosEjemplo(fin: Nodo): PasoEjemplo[] {
  const rutas: Ruta[] = [];
  const recorrer = (n: unknown, p: Ruta) => {
    if (!n || typeof n !== "object") return;
    for (const [k, v] of Object.entries(n)) {
      if (Array.isArray(v)) {
        v.forEach((x, i) => {
          if (x && typeof x === "object") {
            if (esNodo(x)) rutas.push(p.concat(k, i));
            recorrer(x, p.concat(k, i));
          }
        });
      } else if (v && typeof v === "object") {
        if (esNodo(v)) rutas.push(p.concat(k));
        recorrer(v, p.concat(k));
      }
    }
  };
  recorrer(fin, []);
  const conf = (Object.keys(CONFIG) as CampoConfig[]).filter((k) => {
    const v = fin[k];
    return v !== undefined && (Array.isArray(v) ? v.length > 0 : v !== null);
  });
  const tieneEq = (fin.eq ?? []).some((e) => e.ops.length > 0);
  let cur = vaciar(clonar(fin)) as Nodo;
  for (const k of conf) cur = { ...cur, [k]: clonar(CONFIG[k]) };
  if (tieneEq) cur = { ...cur, eq: [{ ops: [], v: 0 }] };
  const pasos: PasoEjemplo[] = [{ nodo: clonar(cur), nuevo: null, antes: null }];
  for (const k of conf) {
    cur = { ...cur, [k]: clonar(fin[k]) };
    pasos.push({ nodo: clonar(cur), nuevo: [k], antes: [k] });
  }
  if (tieneEq) {
    cur = { ...cur, eq: clonar(fin.eq) };
    pasos.push({ nodo: clonar(cur), nuevo: ["eq"], antes: null });
  }
  for (const r of rutas) {
    const siguiente = poner(cur, r, vaciar(clonar(obtener(fin, r))));
    if (siguiente) cur = siguiente;
    pasos.push({ nodo: clonar(cur), nuevo: r, antes: r });
  }
  return pasos;
}
