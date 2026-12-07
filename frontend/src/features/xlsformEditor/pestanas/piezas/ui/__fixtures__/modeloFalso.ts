// Modelo falso para los tests de la interfaz: implementa `ApiModelo` lo justo para una condición ("está entre",
// "es mayor, menor o igual que", "no se marcan junto con otras"), valores ("la respuesta", "un número", otra
// pregunta), los grupos "se cumple alguna" y "se cumplen todas" y "según el caso". No es el modelo real.
import type { ApiModelo, ClavePieza, ContextoArmador, Forma, Nodo, PasoEjemplo, PreguntaArmador, Ruta, SpecPieza } from "../../tipos";
import { obtenerEn, ponerEn } from "../arbol";

const CLAVES: ClavePieza[] = [
  "resp", "preg", "num", "txt", "hoy", "anio", "ahora", "azar", "uuid", "vuelta", "entre", "cmp", "llena", "formato", "y", "o",
  "no", "sola", "exacto", "max", "min", "distinta", "sumaIgual", "esOpcion", "esEntero", "decimales", "incluye", "marcada", "si",
  "arit", "redondear", "primero", "entero", "comoNumero", "unaVez", "sumaDe", "promedioDe", "promedio", "sumaP", "equivale",
  "contar", "contarEn", "opcionN", "textoOp", "sumaV", "cuantasV", "cuentaDonde", "mayorV", "menorV", "enVuelta", "donde",
  "juntarV", "edad", "dias", "minutos", "fechaComo", "unir", "largo", "tabla", "parte", "fechaHora", "fechaHoraComo", "unica",
  "haceDias", "contiene", "empiezaCon", "mayorDe", "menorDe", "maxVueltas", "sumaDonde", "mayorDonde", "menorDonde", "unirTextos", "promedioV", "sorteo",
];
const ambos: SpecPieza["modos"] = ["restriccion", "calculo"];
const spec = (forma: Forma, categoria: SpecPieza["categoria"], plantilla: string[], nombre: string, extra: Partial<SpecPieza> = {}): SpecPieza =>
  ({ forma, categoria, plantilla, nombre, sinonimos: "", modos: ambos, ...extra });
const PROPIAS: Partial<Record<ClavePieza, SpecPieza>> = {
  resp: spec("valor", "valor", ["la respuesta"], "la respuesta", { sinonimos: "respuesta" }),
  num: spec("valor", "valor", ["#v"], "un número", { sinonimos: "número cifra" }),
  preg: spec("valor", "pregunta", ["@id"], "otra pregunta"),
  entre: spec("condicion", "comparar", ["$a", "está entre", "$lo", "y", "$hi"], "está entre", { sinonimos: "rango mínimo máximo" }),
  cmp: spec("condicion", "comparar", ["$a", "@op", "$b"], "es mayor, menor o igual que", { sinonimos: "mayor menor igual" }),
  y: spec("condicion", "unir", [], "se cumplen todas", { pila: true }),
  o: spec("condicion", "unir", [], "se cumple alguna", { pila: true }),
  si: spec("valor", "decidir", [], "según el caso", { casos: true }),
  sola: spec("condicion", "opciones", ["en la respuesta,", "@ops", "%sola"], "no se marcan junto con otras", { sinonimos: "ninguno no sabe" }),
};
const PIEZAS = Object.fromEntries(CLAVES.map((k) => [k, PROPIAS[k] ?? spec("valor", "valor", [k], k)])) as Record<ClavePieza, SpecPieza>;

const comoNodo = (v: unknown): Nodo | null => (v && typeof v === "object" && "k" in v ? (v as Nodo) : null);

function huecos(raiz: Nodo | null, base: Ruta = []): { ruta: Ruta; forma: Forma }[] {
  if (!raiz) return [];
  const sp = PIEZAS[raiz.k];
  const acc: { ruta: Ruta; forma: Forma }[] = [];
  const ver = (n: Nodo | null | undefined, ruta: Ruta, forma: Forma) => { if (n) acc.push(...huecos(n, ruta)); else acc.push({ ruta, forma }); };
  if (sp.pila) (raiz.items ?? []).forEach((it, i) => ver(it, [...base, "items", i], "condicion"));
  else if (sp.casos) {
    (raiz.casos ?? []).forEach((c, i) => { ver(c.c, [...base, "casos", i, "c"], "condicion"); ver(c.v, [...base, "casos", i, "v"], "valor"); });
    ver(raiz.sino, [...base, "sino"], "valor");
  } else {
    for (const t of sp.plantilla) {
      if (t[0] !== "$" && t[0] !== "?") continue;
      ver(comoNodo(obtenerEn(raiz, [t.slice(1)])), [...base, t.slice(1)], t[0] === "$" ? "valor" : "condicion");
    }
  }
  return acc;
}

const poner = (raiz: Nodo | null, ruta: Ruta, valor: unknown): Nodo | null => (ruta.length ? comoNodo(ponerEn(raiz, ruta, valor)) : comoNodo(valor));

function retirar(raiz: Nodo | null, ruta: Ruta): Nodo | null {
  if (!ruta.length) return null;
  const n = comoNodo(obtenerEn(raiz, ruta));
  if (n && (n.k === "y" || n.k === "o")) {
    const resto = (n.items ?? []).filter(Boolean);
    return poner(raiz, ruta, resto.length === 1 ? resto[0] : null);
  }
  if (ruta[ruta.length - 2] === "items") {
    const padre = ruta.slice(0, -2);
    const items = ((obtenerEn(raiz, [...padre, "items"]) as (Nodo | null)[]) ?? []).filter((_, j) => j !== ruta[ruta.length - 1]);
    if (items.length === 1) return poner(raiz, padre, items[0]);
    return poner(raiz, [...padre, "items"], items);
  }
  return poner(raiz, ruta, null);
}

function crear(k: ClavePieza, ctx: ContextoArmador): Nodo {
  const resp = ctx.modo === "restriccion" ? { k: "resp" as const } : null;
  switch (k) {
    case "num": return { k, v: 0 };
    case "entre": return { k, a: resp, lo: { k: "num", v: 1 }, hi: { k: "num", v: 10 } };
    case "cmp": return { k, a: resp, op: ">", b: { k: "num", v: 0 } };
    case "y": case "o": return { k, items: [null, null] };
    case "si": return { k, casos: [{ c: null, v: null }], sino: null };
    case "sola": return { k, ops: [] };
    default: return { k };
  }
}

function leer(n: Nodo | null, ctx: ContextoArmador): string {
  if (!n) return "…";
  if (n.k === "resp") return "la respuesta";
  if (n.k === "num") return String(n.v);
  if (n.k === "preg") return `"${ctx.preguntas.find((p) => p.nombre === n.id)?.enunciado ?? n.id}"`;
  if (n.k === "y" || n.k === "o") return (n.items ?? []).map((i) => leer(i, ctx)).join(n.k === "y" ? " y " : " o ");
  return PIEZAS[n.k].plantilla.map((t) => (t[0] === "$" ? leer(comoNodo(obtenerEn(n, [t.slice(1)])), ctx) : t.startsWith("@") ? String(obtenerEn(n, [t.slice(1)]) ?? "") : t)).join(" ");
}

function vaciar(n: Nodo): Nodo {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(n)) o[k] = v && typeof v === "object" && !Array.isArray(v) && "k" in v ? null : v;
  return o as unknown as Nodo;
}

export const modeloFalso: ApiModelo = {
  PIEZAS,
  AYUDA: {
    entre: {
      descripcion: "Se cumple cuando el valor queda dentro de un mínimo y un máximo, los dos incluidos.",
      ejemplo: { restriccion: () => ({ k: "entre", a: { k: "resp" }, lo: { k: "num", v: 18 }, hi: { k: "num", v: 65 } }) },
      datos: { restriccion: { ".": "30" } },
    },
    o: {
      descripcion: "Agrupa condiciones: basta con que se cumpla una.",
      ejemplo: { restriccion: () => ({ k: "o", items: [{ k: "cmp", a: { k: "resp" }, op: "=", b: { k: "num", v: 99 } }, { k: "cmp", a: { k: "resp" }, op: "<", b: { k: "num", v: 20 } }] }) },
    },
  },
  gruposDePaleta: (ctx) => ctx.modo === "calculo"
    ? [{ categoria: "decidir", titulo: "Decidir", piezas: ["si", "cmp"] }, { categoria: "valor", titulo: "Valores", piezas: ["num"] }]
    : [
      { categoria: "comparar", titulo: "Comparar", piezas: ["entre", "cmp"] },
      ...(ctx.actual.tipo === "select_multiple" ? [{ categoria: "opciones" as const, titulo: "Opciones marcadas", piezas: ["sola" as const] }] : []),
      { categoria: "unir", titulo: "Unir condiciones", piezas: ["o", "y"] },
      { categoria: "valor", titulo: "Valores", piezas: ["resp", "num"] },
    ],
  crear,
  crearPregunta: (nombre) => ({ k: "preg", id: nombre }),
  obtener: (raiz, ruta) => (ruta.length ? (obtenerEn(raiz, ruta) as Nodo | null | undefined) : raiz),
  poner,
  huecos: (raiz) => huecos(raiz),
  colocar: (raiz, destino, pieza) => {
    const ruta = destino ?? [];
    const nueva = ruta.length ? poner(raiz, ruta, pieza) : pieza;
    const h = huecos(pieza)[0];
    return { raiz: nueva, siguiente: h ? [...ruta, ...h.ruta] : null };
  },
  retirar,
  aXlsform: (n) => ({ texto: n ? n.k : "", completa: huecos(n).length === 0 }),
  escribirRestriccion: (r) => ({ texto: r.regla ? r.regla.k : "", completa: huecos(r.regla).length === 0 }),
  leer,
  deXlsform: () => null,
  leerRestriccion: () => null,
  probar: (n, _ctx, respuestas) => {
    if (n?.k !== "entre") return undefined;
    const v = Number(respuestas["."]);
    return v >= Number(n.lo?.v) && v <= Number(n.hi?.v);
  },
  pasosEjemplo: (fin): PasoEjemplo[] => [{ nodo: vaciar(fin), nuevo: null, antes: null }, { nodo: fin, nuevo: ["a"], antes: ["a"] }],
};

const pregunta = (nombre: string, enunciado: string, tipo: string, lista?: string): PreguntaArmador => ({ nombre, enunciado, tipo, lista, repeticion: null });
const OPCIONES: Record<string, { nombre: string; rotulo: string }[]> = {
  servicios: [
    { nombre: "agua", rotulo: "Agua" }, { nombre: "luz", rotulo: "Luz" },
    { nombre: "ninguno", rotulo: "Ninguno de los anteriores" }, { nombre: "nosabe", rotulo: "No sabe" },
  ],
};
const otras = [pregunta("n_miembros", "¿Cuántas personas viven habitualmente en este hogar?", "integer"), pregunta("peso", "Peso (kg)", "decimal")];

export const ctxNumero: ContextoArmador = {
  modo: "restriccion", actual: pregunta("edad", "¿Cuántos años cumplidos tiene?", "integer"), preguntas: otras,
  opcionesDe: (l) => OPCIONES[l] ?? [], repeticiones: {},
};
export const ctxVarias: ContextoArmador = {
  ...ctxNumero, actual: pregunta("servicios", "¿Con qué servicios cuenta la vivienda?", "select_multiple", "servicios"),
};
export const ctxCalculo: ContextoArmador = {
  ...ctxNumero, modo: "calculo", actual: pregunta("indice", "indice", "calculate"),
};
