// =============================================================================
// piezas/modelo/ayuda.ts — ayuda por pieza y pasos de su ejemplo animado
// =============================================================================
// Port de `AYUDA` y `ayPasos`/`ayVaciar` del prototipo. Los ejemplos del prototipo usaban las preguntas de su proyecto
// de práctica; aquí cada ejemplo toma preguntas del formulario abierto por su tipo (la primera que sirve) y, si el
// formulario no tiene ninguna que sirva, no hay ejemplo (null). Brújula: la ayuda explica, no inserta.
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
/** Preguntas de opción única que comparten lista, para sumar o promediar. */
function bloque(ctx: ContextoArmador, max: number): PreguntaArmador[] {
  const porLista = new Map<string, PreguntaArmador[]>();
  for (const p of conOpciones(ctx, ["select_one"])) porLista.set(p.lista!, [...(porLista.get(p.lista!) ?? []), p]);
  return ([...porLista.values()].find((ps) => ps.length >= 2) ?? []).slice(0, max);
}
const opcionesActuales = (ctx: ContextoArmador) => codigos(ctx, ctx.actual);

function esOpcionDe(ctx: ContextoArmador): Nodo | null {
  const p = conOpciones(ctx)[0];
  return p ? { k: "esOpcion", p1: p.nombre, ops: codigos(ctx, p).slice(0, 2) } : null;
}
function dosNumericas(ctx: ContextoArmador): [string, string] | null {
  const ps = deTipo(ctx, NUM);
  return ps.length >= 2 ? [ps[0]!.nombre, ps[1]!.nombre] : null;
}
const una = (ctx: ContextoArmador, tipos: string[]) => deTipo(ctx, tipos)[0]?.nombre ?? null;

export const AYUDA: Partial<Record<ClavePieza, AyudaPieza>> = {
  entre: {
    descripcion: "Se cumple cuando el valor queda dentro de un mínimo y un máximo, los dos incluidos.",
    ejemplo: { restriccion: () => ({ k: "entre", a: resp, lo: num(18), hi: num(65) }) },
    datos: { restriccion: { ".": "30" } },
  },
  cmp: {
    descripcion: "Compara dos valores: igual, distinto, mayor, menor, mayor o igual, o menor o igual.",
    ejemplo: {
      restriccion: () => cmpR("<=", num(20)),
      calculo: (ctx) => { const p = una(ctx, NUM); return p ? cmpP(p, ">", num(4)) : null; },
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
      restriccion: () => ({ k: "o", items: [cmpR("=", num(99)), { k: "entre", a: resp, lo: num(0), hi: num(20) }] }),
      calculo: (ctx) => { const d = dosNumericas(ctx); return d ? { k: "o", items: [cmpP(d[0], ">", num(8)), cmpP(d[1], "=", num(1))] } : null; },
    },
    datos: { restriccion: { ".": "99" } },
  },
  y: {
    descripcion: "Agrupa condiciones: tienen que cumplirse todas.",
    ejemplo: {
      restriccion: (ctx) => { const p = una(ctx, NUM); return p ? { k: "y", items: [cmpR(">=", num(1)), cmpR("<=", crearPregunta(p))] } : null; },
      calculo: (ctx) => { const d = dosNumericas(ctx); return d ? { k: "y", items: [cmpP(d[0], ">", num(0)), cmpP(d[1], ">", num(0))] } : null; },
    },
  },
  no: {
    descripcion: "Invierte una condición: se cumple cuando la de adentro no se cumple.",
    ejemplo: {
      restriccion: () => ({ k: "no", x: cmpR("=", num(0)) }),
      calculo: (ctx) => { const x = esOpcionDe(ctx); return x ? { k: "no", x } : null; },
    },
    datos: { restriccion: { ".": "0" } },
  },
  resp: { descripcion: "El valor que se está respondiendo en esta pregunta.", ejemplo: { restriccion: () => cmpR(">", num(0)) }, datos: { restriccion: { ".": "4" } } },
  num: {
    descripcion: "Un número fijo que escribe el analista.",
    ejemplo: {
      restriccion: () => cmpR("<=", num(20)),
      calculo: (ctx) => { const p = una(ctx, NUM); return p ? { k: "arit", a: crearPregunta(p), aop: "*", b: num(12) } : null; },
    },
    datos: { restriccion: { ".": "12" } },
  },
  txt: {
    descripcion: "Un texto fijo. En el XLSForm va entre comillas.",
    ejemplo: {
      restriccion: () => cmpR("!=", txt("ninguno")),
      calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "unir", a: txt("Código "), b: crearPregunta(p) } : null; },
    },
  },
  hoy: {
    descripcion: "La fecha del día en que se llena la encuesta.",
    ejemplo: {
      restriccion: () => cmpR("<=", hoy),
      calculo: (ctx) => { const p = una(ctx, ["date"]); return p ? { k: "dias", a: crearPregunta(p), b: hoy } : null; },
    },
  },
  anio: { descripcion: "El año en curso, tomado de la fecha del teléfono.", ejemplo: { restriccion: () => cmpR("<=", { k: "anio" }) }, datos: { restriccion: { ".": "2031" } } },
  dias: {
    descripcion: "Cuántos días hay entre dos fechas.",
    ejemplo: {
      restriccion: () => ({ k: "cmp", a: { k: "dias", a: resp, b: hoy }, op: "<=", b: num(30) }),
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
    ejemplo: { calculo: (ctx) => { const p = una(ctx, NUM); return p ? { k: "si", casos: [{ c: cmpP(p, ">=", num(6)), v: txt("grande") }], sino: txt("pequeño") } : null; } },
  },
  sumaDe: {
    descripcion: "Suma varios valores, uno por fila.",
    ejemplo: { calculo: (ctx) => { const d = dosNumericas(ctx); return d ? { k: "sumaDe", items: d.map(crearPregunta) } : null; } },
  },
  promedioDe: {
    descripcion: "Promedia varios valores, uno por fila.",
    ejemplo: { calculo: (ctx) => { const d = dosNumericas(ctx); return d ? { k: "promedioDe", items: d.map(crearPregunta) } : null; } },
  },
  promedio: {
    descripcion: "Promedia varias preguntas de opciones después de convertir cada categoría en un número, fila por fila.",
    ejemplo: {
      calculo: (ctx) => {
        const ps = bloque(ctx, 2);
        const cods = ps[0] ? codigos(ctx, ps[0]) : [];
        if (ps.length < 2 || cods.length < 2) return null;
        return { k: "promedio", ps: ps.map((p) => p.nombre), eq: [{ ops: [cods.at(-1)!], v: 2 }, { ops: [cods.at(-2)!], v: 1 }], resto: "cero" };
      },
    },
  },
  sumaP: {
    descripcion: "Suma varias preguntas de opciones después de convertir cada categoría en un número. Con \"equivale a 1\" y \"las demás valen 0\", cuenta en cuántas preguntas se respondió esa categoría.",
    ejemplo: {
      calculo: (ctx) => {
        const ps = bloque(ctx, 4);
        const cod = ps[0] ? codigos(ctx, ps[0])[0] : undefined;
        return ps.length >= 2 && cod ? { k: "sumaP", ps: ps.map((p) => p.nombre), eq: [{ ops: [cod], v: 1 }], resto: "cero" } : null;
      },
    },
  },
  arit: {
    descripcion: "Opera dos valores: suma, resta, multiplicación, división o resto de la división.",
    ejemplo: { calculo: (ctx) => { const d = dosNumericas(ctx); return d ? { k: "arit", a: crearPregunta(d[0]), aop: "div", b: crearPregunta(d[1]) } : null; } },
  },
  redondear: {
    descripcion: "Redondea un número a 0, 1 o 2 decimales.",
    ejemplo: {
      calculo: (ctx) => {
        const d = dosNumericas(ctx);
        return d ? { k: "redondear", a: { k: "arit", a: crearPregunta(d[0]), aop: "div", b: crearPregunta(d[1]) }, n: 1 } : null;
      },
    },
  },
  entero: {
    descripcion: "Se queda con la parte entera de un número, sin redondear.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, NUM); return p ? { k: "entero", a: { k: "arit", a: crearPregunta(p), aop: "div", b: num(2) } } : null; } },
  },
  primero: {
    descripcion: "Usa el primer valor; si está vacío, usa el segundo.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, NUM); return p ? { k: "primero", a: crearPregunta(p), b: num(0) } : null; } },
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
        const p = conOpciones(ctx)[0];
        const cods = p ? codigos(ctx, p) : [];
        if (!p || cods.length < 2) return null;
        return { k: "equivale", p1: p.nombre, eq: [{ ops: cods.slice(-2).reverse(), v: 1 }, { ops: cods.slice(0, 2), v: -1 }], resto: "no" };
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
        const pm = una(ctx, ["select_multiple"]) ?? una(ctx, ["select_one"]);
        const pc = una(ctx, ["calculate"]) ?? una(ctx, ["select_one"]);
        return pm && pc ? { k: "textoOp", pc, pm } : null;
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
      calculo: (ctx) => { const p = enRep(ctx, NUM)[0]; return p ? { k: "cuentaDonde", rep: p.repeticion, c: cmpP(p.nombre, "<", num(18)) } : null; },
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
        const q = p ? enRep(ctx, NUM).find((x) => x.repeticion === p.repeticion) : undefined;
        return p && q ? { k: "donde", pr: p.nombre, c: cmpP(q.nombre, "=", num(1)) } : null;
      },
    },
  },
  juntarV: {
    descripcion: "Junta las respuestas de todas las vueltas en un solo texto, separadas por coma.",
    ejemplo: { calculo: (ctx) => { const p = enRep(ctx, ["text"])[0] ?? enRep(ctx, null)[0]; return p ? { k: "juntarV", pr: p.nombre, sep: ", " } : null; } },
  },
  ahora: {
    descripcion: "La fecha y la hora del momento en que se calcula.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["datetime", "start"]); return p ? { k: "minutos", a: crearPregunta(p), b: { k: "ahora" } } : null; } },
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
        return ps.length >= 2 ? { k: "minutos", a: crearPregunta(ps[0]!.nombre), b: crearPregunta(ps[1]!.nombre) } : null;
      },
    },
  },
  fechaComo: {
    descripcion: "Escribe una fecha con el formato elegido: solo el año, el mes, el día, o día/mes/año.",
    ejemplo: { calculo: () => ({ k: "fechaComo", a: hoy, ff: "%Y" }) },
  },
  unir: {
    descripcion: "Une dos textos en uno.",
    ejemplo: { calculo: (ctx) => { const p = una(ctx, ["text"]); return p ? { k: "unir", a: txt("Código "), b: crearPregunta(p) } : null; } },
  },
  uuid: { descripcion: "Un código único para cada encuesta.", ejemplo: { calculo: () => ({ k: "uuid" }) } },
  tabla: {
    descripcion: "Busca un dato en una tabla externa (archivo CSV) a partir de una clave.",
    ejemplo: {
      calculo: (ctx) => {
        const p = otras(ctx)[0];
        return p ? { k: "tabla", tabla: "precios", col: "precio", clave: "codigo", a: crearPregunta(p.nombre) } : null;
      },
    },
  },
};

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
