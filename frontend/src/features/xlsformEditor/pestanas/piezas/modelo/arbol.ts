// =============================================================================
// piezas/modelo/arbol.ts — crear piezas y moverlas dentro del árbol (inmutable)
// =============================================================================
// Port de `N`/`nuevaPieza`, `huecos`, `ubicar`/`colocar` y `retirar` del prototipo. Diferencias deliberadas:
// - Brújula: una pieza nueva entra vacía y el analista arma cada parte (Gonzalo, 2026-12-04: "eso está vacío hasta que
//   yo no haga eso, no hay ni siquiera un cero"). No trae preguntas, opciones, categorías ni textos elegidos, ni
//   sujeto ("la respuesta" se arrastra), ni cifra: "un número" nace con el campo vacío, las cantidades de opciones y
//   de decimales también, y todo hueco de valor (el otro lado de una comparación, los extremos de "está entre", el
//   lugar de "una de las opciones marcadas") queda como hueco para arrastrar un número, el año actual, una pregunta
//   o un cálculo. Tampoco operador de comparación ni "hoy" como segundo extremo de "los días entre". Un campo de cifra
//   vacío se crea con su clave en undefined: la clave dice que es un control de la pieza. Solo quedan
//   los arranques que no afirman nada del dato: la operación de "operar dos valores", el formato de fecha, una parte
//   de un dígito en "tiene la forma", las filas de equivalencias y los dos huecos de "y" y "o".
//   Excepción: si la paleta no ofrece "la respuesta" (opción múltiple), el sujeto no se podría llenar y nace puesto.
// - El árbol es inmutable: toda operación devuelve uno nuevo.
// - `colocar` no conoce el modo: el aviso "esta pieza va dentro de una condición" en una restricción vacía lo da la
//   interfaz antes de llamar.
// =============================================================================

import type { ClavePieza, ContextoArmador, Forma, Nodo, Ruta } from "../tipos";
import { gruposDePaleta, PIEZAS } from "./catalogo";

/** Campo de cifra sin escribir: la clave queda declarada y el valor vacío (cuenta como por completar). */
const SIN_CIFRA = undefined;
/** "Un número" con el campo vacío, listo para teclear. */
const numVacio = (): Nodo => ({ k: "num", v: SIN_CIFRA });

/** "La respuesta" está en la paleta de este contexto (en una restricción de opción múltiple no está). */
const ofreceRespuesta = (ctx: ContextoArmador): boolean => gruposDePaleta(ctx).some((g) => g.piezas.includes("resp"));

/** Pieza nueva, vacía: huecos sin pieza, cifras sin escribir y controles sin elegir (`nuevaPieza` del prototipo). */
export function crear(k: ClavePieza, ctx: ContextoArmador): Nodo {
  // El sujeto se arrastra; solo nace puesto donde la paleta no deja ponerlo.
  const a: Nodo | null = ctx.modo === "restriccion" && !ofreceRespuesta(ctx) ? { k: "resp" } : null;
  switch (k) {
    case "resp": case "hoy": case "anio": case "ahora": case "azar": case "uuid": case "vuelta":
      return { k };
    case "preg": return { k, id: "" };
    case "num": return numVacio();
    case "txt": return { k, v: "" };
    case "entre": return { k, a, lo: null, hi: null };
    case "cmp": return { k, a, op: undefined, b: null };
    case "llena": case "largo": case "entero": case "comoNumero": case "unaVez": case "esEntero":
      return { k, a };
    case "formato": return { k, a, fmt: "propio", partes: [{ n: 1, cl: "dig" }] };
    case "y": case "o": case "sumaDe": case "promedioDe": case "mayorDe": case "menorDe": case "unirTextos":
      return { k, items: [null, null] };
    case "sorteo": return { k, items: [null, null], a: null };
    case "no": return { k, x: null };
    case "sola": return { k, ops: [] };
    case "exacto": case "max": case "min": return { k, n: SIN_CIFRA };
    case "distinta": case "sumaIgual": return { k, ps: [] };
    case "marcada": return { k, pm: null, opm: null };
    case "si": return { k, casos: [{ c: null, v: null }], sino: null };
    case "arit": return { k, a, aop: "+", b: null };
    case "redondear": return { k, a, n: SIN_CIFRA };
    case "primero": return { k, a, b: null };
    case "contar": return { k, pm: null };
    case "opcionN": return { k, lugar: null, pm: null };
    case "textoOp": return { k, pc: null, pm: null };
    case "sumaV": case "mayorV": case "menorV": case "promedioV": return { k, pr: null };
    case "cuantasV": return { k, rep: null };
    case "donde": return { k, pr: null, c: null };
    case "cuentaDonde": return { k, rep: null, c: null };
    case "edad": return { k, pf: null };
    case "unir": case "minutos": return { k, a, b: null };
    case "juntarV": return { k, pr: null, sep: "" };
    case "enVuelta": return { k, pr: null, lugar: null };
    case "dias": return { k, a, b: null };
    case "fechaComo": return { k, a, ff: "%Y" };
    case "fechaHoraComo": return { k, a, ff: "%d/%m/%Y %H:%M" };
    case "fechaHora": return { k, a };
    case "parte": return { k, a, lo: null, hi: null };
    case "unica": return { k };
    case "haceDias": return { k, n: SIN_CIFRA };
    case "contiene": case "empiezaCon": return { k, a, b: null };
    case "maxVueltas": return { k, n: SIN_CIFRA, c: null };
    case "sumaDonde": case "mayorDonde": case "menorDonde": return { k, pr: null, c: null };
    case "tabla": return { k, tabla: "", col: "", clave: "", a };
    case "esOpcion": return { k, p1: null, ops: [] };
    case "contarEn": return { k, ps: [], ops: [] };
    case "promedio": return { k, ps: [], eq: [{ ops: [], v: 0 }], resto: "no" };
    case "sumaP": return { k, ps: [], eq: [{ ops: [], v: 0 }], resto: "cero" };
    case "equivale": return { k, p1: null, eq: [{ ops: [], v: 0 }], resto: "no" };
    case "decimales": return { k, a, n: SIN_CIFRA };
    case "incluye": return { k, opcion: null };
  }
}

export function crearPregunta(nombre: string): Nodo {
  return { k: "preg", id: nombre };
}

export function esNodo(x: unknown): x is Nodo {
  return !!x && typeof x === "object" && !Array.isArray(x) && typeof (x as { k?: unknown }).k === "string"
    && (x as { k: string }).k in PIEZAS;
}

function paso(o: unknown, k: string | number): unknown {
  if (o === null || typeof o !== "object") return undefined;
  if (Array.isArray(o)) return typeof k === "number" ? o[k] : undefined;
  return (o as Record<string, unknown>)[String(k)];
}

export function obtener(raiz: Nodo | null, ruta: Ruta): Nodo | null | undefined {
  let o: unknown = raiz;
  for (const k of ruta) {
    o = paso(o, k);
    if (o === undefined) return undefined;
  }
  if (o === null) return null;
  return esNodo(o) ? o : undefined;
}

function ponerEn(o: unknown, ruta: Ruta, valor: unknown): unknown {
  if (!ruta.length) return valor;
  const [k, ...resto] = ruta as [string | number, ...Ruta];
  if (Array.isArray(o)) {
    const copia: unknown[] = o.slice();
    copia[Number(k)] = ponerEn(o[Number(k)], resto, valor);
    return copia;
  }
  const base = o !== null && typeof o === "object" ? (o as Record<string, unknown>) : {};
  return { ...base, [String(k)]: ponerEn(base[String(k)], resto, valor) };
}

export function poner(raiz: Nodo | null, ruta: Ruta, valor: unknown): Nodo | null {
  const r = ponerEn(raiz, ruta, valor);
  return esNodo(r) ? r : null;
}

/** Huecos vacíos en orden de lectura, con la forma que reciben. */
export function huecos(raiz: Nodo | null, base: Ruta = []): { ruta: Ruta; forma: Forma }[] {
  const acc: { ruta: Ruta; forma: Forma }[] = [];
  const visitar = (n: Nodo | null, ruta: Ruta, forma: Forma) => {
    if (n) recorrer(n, ruta);
    else acc.push({ ruta, forma });
  };
  const recorrer = (n: Nodo, ruta: Ruta) => {
    const sp = PIEZAS[n.k];
    if (sp.pila || sp.lista) {
      (n.items ?? []).forEach((it, i) => visitar(it, ruta.concat("items", i), sp.lista ? "valor" : "condicion"));
      if (sp.lista && sp.frase?.pie) visitar(esNodo(n.a) ? n.a : null, ruta.concat("a"), "valor");
    } else if (sp.casos) {
      (n.casos ?? []).forEach((c, i) => {
        visitar(c.c, ruta.concat("casos", i, "c"), "condicion");
        visitar(c.v, ruta.concat("casos", i, "v"), "valor");
      });
      visitar(n.sino ?? null, ruta.concat("sino"), "valor");
    } else {
      for (const t of sp.plantilla) {
        if (t[0] !== "$" && t[0] !== "?") continue;
        const campo = t.slice(1) as keyof Nodo;
        const hijo = n[campo];
        visitar(esNodo(hijo) ? hijo : null, ruta.concat(campo), t[0] === "$" ? "valor" : "condicion");
      }
    }
  };
  if (raiz) recorrer(raiz, base);
  return acc;
}

const mismaRuta = (a: Ruta, b: Ruta) => a.length === b.length && a.every((x, i) => String(x) === String(b[i]));

function primerHueco(pieza: Nodo, ruta: Ruta): Ruta | null {
  return huecos(pieza, ruta)[0]?.ruta ?? null;
}

/**
 * Coloca una pieza en un hueco o sobre una pieza de la misma forma (la reemplaza). Sin destino: la raíz si está vacía,
 * o el primer hueco libre de su forma; si no hay y la pieza y la raíz son condiciones, se apila como un requisito más.
 * Devuelve null cuando la forma no encaja o la ruta no existe.
 */
export function colocar(raiz: Nodo | null, destino: Ruta | null, pieza: Nodo): { raiz: Nodo | null; siguiente: Ruta | null } | null {
  const forma = PIEZAS[pieza.k].forma;
  let ruta: Ruta;
  if (destino === null) {
    if (!raiz) return { raiz: pieza, siguiente: primerHueco(pieza, []) };
    const libre = huecos(raiz).find((h) => h.forma === forma);
    if (libre) ruta = libre.ruta;
    else if (forma === "condicion" && PIEZAS[raiz.k].forma === "condicion") {
      const items = raiz.k === "y" ? [...(raiz.items ?? []), pieza] : [raiz, pieza];
      const nueva: Nodo = raiz.k === "y" ? { ...raiz, items } : { k: "y", items };
      const r = ["items", items.length - 1];
      return { raiz: nueva, siguiente: primerHueco(pieza, r) };
    } else return null;
  } else ruta = destino;
  if (ruta.length === 0) {
    if (raiz && PIEZAS[raiz.k].forma !== forma) return null;
    return { raiz: pieza, siguiente: primerHueco(pieza, []) };
  }
  const actual = obtener(raiz, ruta);
  if (actual) {
    if (PIEZAS[actual.k].forma !== forma) return null;
  } else {
    const h = huecos(raiz).find((x) => mismaRuta(x.ruta, ruta));
    if (!h || h.forma !== forma) return null;
  }
  return { raiz: poner(raiz, ruta, pieza), siguiente: primerHueco(pieza, ruta) };
}

/**
 * Quita una pieza. Un grupo "se cumplen todas" o "se cumple alguna" quitado deja su única condición, si tenía una.
 * En una pila, la fila se saca y el hueco se cierra; si queda una sola, el grupo se deshace. En "la suma de" y "el
 * promedio de" la fila se saca mientras queden dos o más; si no, queda el hueco.
 */
export function retirar(raiz: Nodo | null, ruta: Ruta): Nodo | null {
  const n = obtener(raiz, ruta);
  if (n && (n.k === "y" || n.k === "o")) {
    const resto = (n.items ?? []).filter((x): x is Nodo => !!x);
    return poner(raiz, ruta, resto.length === 1 ? resto[0] : null);
  }
  if (ruta.length >= 2 && ruta[ruta.length - 2] === "items") {
    const rutaPadre = ruta.slice(0, -2);
    const padre = obtener(raiz, rutaPadre);
    const i = Number(ruta[ruta.length - 1]);
    if (padre && (padre.k === "y" || padre.k === "o")) {
      const items = (padre.items ?? []).filter((_, j) => j !== i);
      if (items.length === 1) return poner(raiz, rutaPadre, items[0]);
      if (!items.length) return poner(raiz, rutaPadre, null);
      return poner(raiz, rutaPadre.concat("items"), items);
    }
    if (padre && PIEZAS[padre.k].lista && (padre.items ?? []).length > 2) {
      return poner(raiz, rutaPadre.concat("items"), (padre.items ?? []).filter((_, j) => j !== i));
    }
  }
  return poner(raiz, ruta, null);
}
