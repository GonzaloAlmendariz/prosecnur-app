// Lectura de una expresión con la gramática de ODK (XPath 1.0 más `${variable}`), solo para revisarla.
//
// No reemplaza al motor de reglas (logic/parse.ts), que entiende las formas que el editor dibuja: aquí interesa saber
// si el conversor oficial aceptaría la expresión y con qué funciones y preguntas. Los casos de `reglasConversor.test.ts`
// se contrastaron con pyxform 5 y ODK Validate.

export type LlamadaXPath = {
  nombre: string;
  nArgs: number;
  /** Posición del nombre en la expresión. */
  inicio: number;
};

export type CitaXPath = {
  nombre: string;
  /** Función que la contiene directamente y lugar del argumento, si la cita es el argumento entero. */
  comoArgumentoDe: { funcion: string; lugar: number; nArgs: number } | null;
  /** Va seguida de `[...]` o de `/`, o está dentro de un corchete: elige filas, no un valor. */
  conRuta: boolean;
};

/** `${x} = acepta` o `selected(${x}, acepta)`: un nombre suelto comparado con una pregunta. */
export type NombreSuelto = { variable: string; nombre: string; inicio: number };

export type LecturaXPath = {
  /** Texto donde la expresión deja de tener sentido; null si se lee completa. */
  error: { inicio: number; texto: string } | null;
  llamadas: LlamadaXPath[];
  citas: CitaXPath[];
  sueltos: NombreSuelto[];
  /** `selected(${x}, 1)`: el código como número. */
  numerosEnSelected: { valor: string; inicio: number }[];
};

type Ficha = { t: "num" | "txt" | "ref" | "nombre" | "op" | "malo" | "fin"; v: string; i: number };

const NOMBRE = /[\p{L}_][\p{L}\p{M}\p{N}_.-]*(?::[\p{L}_][\p{L}\p{M}\p{N}_.-]*)?/uy;
const NUMERO = /\d+(?:\.\d*)?|\.\d+/y;
const REF = /\$\{([^{}]*)\}/y;
const OPERADOR = /!=|<=|>=|\/\/|\.\.|::|[=<>+\-*|()[\],/@.]/y;

function fichas(expr: string): Ficha[] {
  const out: Ficha[] = [];
  let i = 0;
  const probar = (re: RegExp) => { re.lastIndex = i; return re.exec(expr); };
  while (i < expr.length) {
    if (/\s/.test(expr[i]!)) { i += 1; continue; }
    const c = expr[i]!;
    if (c === "'" || c === '"') {
      const fin = expr.indexOf(c, i + 1);
      if (fin < 0) { out.push({ t: "malo", v: expr.slice(i), i }); break; }
      out.push({ t: "txt", v: expr.slice(i + 1, fin), i });
      i = fin + 1;
      continue;
    }
    const ref = probar(REF);
    if (ref) { out.push({ t: "ref", v: ref[1]!, i }); i += ref[0].length; continue; }
    const num = probar(NUMERO);
    if (num) { out.push({ t: "num", v: num[0], i }); i += num[0].length; continue; }
    const nom = probar(NOMBRE);
    if (nom) { out.push({ t: "nombre", v: nom[0], i }); i += nom[0].length; continue; }
    const op = probar(OPERADOR);
    if (op) { out.push({ t: "op", v: op[0], i }); i += op[0].length; continue; }
    out.push({ t: "malo", v: c, i });
    break;
  }
  out.push({ t: "fin", v: "", i: expr.length });
  return out;
}

class ErrorXPath extends Error {
  constructor(readonly ficha: Ficha) { super("xpath"); }
}

type Nodo = { clase: "ref" | "suelto" | "num" | "otro"; valor: string; inicio: number; cita?: CitaXPath };
const OTRO: Nodo = { clase: "otro", valor: "", inicio: 0 };

const NIVELES: readonly (readonly string[])[] = [["or"], ["and"], ["=", "!="], ["<", "<=", ">", ">="], ["+", "-"], ["*", "div", "mod"]];

function leer(expr: string): LecturaXPath {
  const fs = fichas(expr);
  const llamadas: LlamadaXPath[] = [];
  const citas: CitaXPath[] = [];
  const sueltos: NombreSuelto[] = [];
  const numerosEnSelected: { valor: string; inicio: number }[] = [];
  let p = 0;
  let corchetes = 0;
  const f = () => fs[p]!;
  const es = (v: string) => f().t === "op" && f().v === v;
  const esperar = (v: string) => { if (!es(v)) throw new ErrorXPath(f()); p += 1; };
  const comparar = (a: Nodo, b: Nodo) => {
    // Dentro de un corchete o de un filtro, un nombre suelto es una columna y no un texto sin comillas.
    if (corchetes > 0) return;
    if (a.clase === "ref" && b.clase === "suelto") sueltos.push({ variable: a.valor, nombre: b.valor, inicio: b.inicio });
    if (b.clase === "ref" && a.clase === "suelto") sueltos.push({ variable: b.valor, nombre: a.valor, inicio: a.inicio });
  };

  function binaria(nivel: number): Nodo {
    const ops = NIVELES[nivel];
    if (!ops) return unaria();
    let izq = binaria(nivel + 1);
    while ((f().t === "op" || f().t === "nombre") && ops.includes(f().v)) {
      const op = f().v;
      p += 1;
      const der = binaria(nivel + 1);
      if (op === "=" || op === "!=") comparar(izq, der);
      izq = OTRO;
    }
    return izq;
  }

  function unaria(): Nodo {
    if (es("-")) { p += 1; unaria(); return OTRO; }
    let n = ruta();
    while (es("|")) { p += 1; ruta(); n = OTRO; }
    return n;
  }

  function predicados(): boolean {
    let hubo = false;
    while (es("[")) {
      hubo = true;
      p += 1;
      corchetes += 1;
      binaria(0);
      corchetes -= 1;
      esperar("]");
    }
    return hubo;
  }

  function pasos(): boolean {
    let hubo = false;
    while (es("/") || es("//")) { hubo = true; p += 1; paso(); }
    return hubo;
  }

  function paso(): void {
    if (es(".") || es("..")) { p += 1; predicados(); return; }
    if (es("@")) p += 1;
    if (es("*")) { p += 1; predicados(); return; }
    if (f().t === "ref") { p += 1; predicados(); return; }
    if (f().t !== "nombre") throw new ErrorXPath(f());
    p += 1;
    if (es("::")) { p += 1; paso(); return; }
    if (es("(")) { p += 1; esperar(")"); }
    predicados();
  }

  function argumentos(): Nodo[] {
    const args: Nodo[] = [];
    esperar("(");
    if (es(")")) { p += 1; return args; }
    for (;;) {
      args.push(binaria(0));
      if (es(",")) { p += 1; continue; }
      esperar(")");
      return args;
    }
  }

  function ruta(): Nodo {
    const x = f();
    if (x.t === "num" || x.t === "txt") {
      p += 1;
      return x.t === "num" ? { clase: "num", valor: x.v, inicio: x.i } : OTRO;
    }
    if (x.t === "ref") {
      p += 1;
      const cita: CitaXPath = { nombre: x.v.trim(), comoArgumentoDe: null, conRuta: corchetes > 0 };
      citas.push(cita);
      const conFiltro = predicados();
      if (pasos() || conFiltro) { cita.conRuta = true; return OTRO; }
      return { clase: "ref", valor: cita.nombre, inicio: x.i, cita };
    }
    if (es("(")) { p += 1; const n = binaria(0); esperar(")"); predicados(); pasos(); return n; }
    if (x.t === "nombre" && fs[p + 1]!.t === "op" && fs[p + 1]!.v === "(" && !["text", "node", "comment"].includes(x.v)) {
      p += 1;
      const args = argumentos();
      llamadas.push({ nombre: x.v, nArgs: args.length, inicio: x.i });
      args.forEach((a, lugar) => { if (a.cita) a.cita.comoArgumentoDe = { funcion: x.v, lugar, nArgs: args.length }; });
      if (x.v === "selected" && args.length === 2) {
        comparar(args[0]!, args[1]!);
        if (args[1]!.clase === "num" && corchetes === 0) numerosEnSelected.push({ valor: args[1]!.valor, inicio: args[1]!.inicio });
      }
      predicados();
      pasos();
      return OTRO;
    }
    if (es("/") || es("//")) { pasos(); return OTRO; }
    const antes = p;
    paso();
    const conRuta = pasos();
    return x.t === "nombre" && !conRuta && p === antes + 1 ? { clase: "suelto", valor: x.v, inicio: x.i } : OTRO;
  }

  try {
    binaria(0);
    if (f().t !== "fin") throw new ErrorXPath(f());
    return { error: null, llamadas, citas, sueltos, numerosEnSelected };
  } catch (e) {
    if (!(e instanceof ErrorXPath)) throw e;
    const resto = expr.slice(e.ficha.i).trim();
    return { error: { inicio: e.ficha.i, texto: resto.length > 24 ? `${resto.slice(0, 24)}…` : resto }, llamadas, citas, sueltos, numerosEnSelected };
  }
}

// Los avisos se recalculan con cada tecla y casi ninguna expresión cambia: se guarda la lectura por texto.
const LEIDAS = new Map<string, LecturaXPath>();

export function leerXPath(expr: string): LecturaXPath {
  const guardada = LEIDAS.get(expr);
  if (guardada) return guardada;
  const lectura = leer(expr);
  if (LEIDAS.size > 5000) LEIDAS.clear();
  LEIDAS.set(expr, lectura);
  return lectura;
}

/** Operadores de otros lenguajes escritos como los espera ODK, sin tocar lo que va entre comillas. */
export function conOperadoresDeOdk(expr: string): string {
  return expr
    .split(/('[^']*'|"[^"]*"|\$\{[^}]*\})/)
    .map((trozo, i) => (i % 2 === 1 ? trozo : trozo
      .replace(/==+/g, "=").replace(/<>/g, "!=").replace(/≠/g, "!=").replace(/≤/g, "<=").replace(/≥/g, ">=")
      .replace(/\s*&&\s*/g, " and ").replace(/\s*\|\|\s*/g, " or ")
      .replace(/(^|[\s)])(AND|Y|y|And)(?=[\s(]|$)/g, "$1and").replace(/(^|[\s)])(OR|O|o|Or)(?=[\s(]|$)/g, "$1or")))
    .join("");
}
