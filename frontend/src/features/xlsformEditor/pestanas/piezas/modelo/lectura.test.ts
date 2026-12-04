// Lectura en llano: enunciados entre comillas, paréntesis para piezas compuestas, concordancia y equivalencias.
import { describe, expect, it } from "vitest";
import type { Nodo } from "../tipos";
import { crearPregunta as P } from "./arbol";
import { leer } from "./lectura";
import { ctxC, ctxR } from "./pruebas/contexto";

const num = (v: number): Nodo => ({ k: "num", v });
const txt = (v: string): Nodo => ({ k: "txt", v });
const resp: Nodo = { k: "resp" };
const arit = (a: Nodo, aop: Nodo["aop"], b: Nodo): Nodo => ({ k: "arit", a, aop, b });
const C = ctxC();

describe("leer", () => {
  it("IMC: paréntesis anidados, enunciados entre comillas y 1 decimal", () => {
    const talla = () => arit(P("talla"), "div", num(100));
    const imc: Nodo = { k: "redondear", a: arit(P("peso"), "div", arit(talla(), "*", talla())), n: 1 };
    expect(leer(imc, C)).toBe(
      'redondear ("Peso (kg)" dividido entre (("Talla (cm)" dividido entre 100) por ("Talla (cm)" dividido entre 100))) a 1 decimal',
    );
  });

  it("concordancia de decimales y de opciones", () => {
    expect(leer({ k: "redondear", a: P("peso"), n: 2 }, C)).toBe('redondear "Peso (kg)" a 2 decimales');
    expect(leer({ k: "redondear", a: P("peso"), n: 0 }, C)).toBe('redondear "Peso (kg)" a 0 decimales');
    const R = ctxR("servicios");
    expect(leer({ k: "exacto", n: 1 }, R)).toBe("en la respuesta se marca exactamente 1 opción");
    expect(leer({ k: "exacto", n: 3 }, R)).toBe("en la respuesta se marcan exactamente 3 opciones");
    expect(leer({ k: "max", n: 3 }, R)).toBe("en la respuesta se marcan como máximo 3 opciones");
    expect(leer({ k: "max", n: 1 }, R)).toBe("en la respuesta se marca como máximo 1 opción");
    expect(leer({ k: "min", n: 1 }, R)).toBe("en la respuesta se marca al menos 1 opción");
    expect(leer({ k: "min", n: 2 }, R)).toBe("en la respuesta se marcan al menos 2 opciones");
    expect(leer({ k: "decimales", a: resp, n: 1 }, ctxR("pago_agua"))).toBe("la respuesta tiene como máximo 1 decimal");
  });

  it("equivalencias: con valen 0, con no cuentan y sin resto", () => {
    expect(leer({ k: "equivale", p1: "conf_1", eq: [{ ops: ["5", "4"], v: 1 }], resto: "cero" }, C)).toBe(
      'el puntaje de "Grado de acuerdo: la municipalidad escucha a los vecinos", donde "De acuerdo" o "Muy de acuerdo" vale 1; las demás respuestas valen 0',
    );
    expect(leer({ k: "equivale", p1: "conf_1", eq: [{ ops: ["5"], v: 2 }, { ops: ["1"], v: -2 }], resto: "no" }, C)).toBe(
      'el puntaje de "Grado de acuerdo: la municipalidad escucha a los vecinos", donde "Muy de acuerdo" vale 2; "Muy en desacuerdo" vale -2',
    );
    expect(leer({ k: "sumaP", ps: ["prob_1", "prob_2", "prob_3", "prob_4"], eq: [{ ops: ["1"], v: 1 }], resto: "cero" }, C)).toBe(
      'la suma de 4 preguntas, donde "Sí" vale 1; las demás respuestas valen 0',
    );
    expect(leer({ k: "promedio", ps: ["conf_1"], eq: [{ ops: ["4", "5"], v: 1 }], resto: "no" }, C)).toBe(
      'el promedio de 1 pregunta, donde "De acuerdo" o "Muy de acuerdo" vale 1; las demás respuestas no cuentan',
    );
  });

  it("textos entre comillas; un texto vacío se lee vacío y uno de espacios, por su nombre", () => {
    expect(leer({ k: "unir", a: P("nombre_m"), b: txt("-") }, C)).toBe('unir "Primer nombre del miembro" con "-"');
    expect(leer({ k: "primero", a: P("ingreso"), b: txt("") }, C)).toBe('"¿Cuál es el ingreso mensual aproximado del hogar?" o, si está vacía, vacío');
  });

  it("según el caso", () => {
    const si: Nodo = {
      k: "si",
      casos: [
        { c: { k: "esOpcion", p1: "conf_1", ops: ["5", "4"] }, v: txt("favorable") },
        { c: { k: "esOpcion", p1: "conf_1", ops: ["1", "2"] }, v: txt("desfavorable") },
      ],
      sino: txt("neutral"),
    };
    const q = '"Grado de acuerdo: la municipalidad escucha a los vecinos"';
    expect(leer(si, C)).toBe(`Si ${q} es "De acuerdo" o "Muy de acuerdo", "favorable"; si no, si es "Muy en desacuerdo" o "En desacuerdo", "desfavorable"; en otro caso, "neutral"`);
  });

  it("repeticiones, fechas y opciones con las frases de la pasada de lenguaje", () => {
    expect(leer({ k: "opcionN", lugar: num(1), pm: "programas" }, C)).toBe(
      'de las opciones marcadas en "¿Qué programas sociales recibe el hogar?", la que va en el lugar 1',
    );
    expect(leer({ k: "textoOp", pc: "prog_codigo", pm: "programas" }, C)).toBe(
      'el texto de la opción que guarda "Programa de esta vuelta (código)" entre las opciones de "¿Qué programas sociales recibe el hogar?"',
    );
    expect(leer({ k: "donde", pr: "edad_m", c: { k: "cmp", a: P("parentesco"), op: "=", b: num(1) } }, C)).toBe(
      '"¿Cuántos años cumplidos tiene?" en la vuelta de Miembros del hogar en la que "Parentesco con el jefe de hogar" es "Jefe o jefa"',
    );
    expect(leer({ k: "cuentaDonde", rep: "miembros", c: { k: "cmp", a: P("edad_m"), op: "<", b: num(18) } }, C)).toBe(
      'en cuántas vueltas de Miembros del hogar se cumple que "¿Cuántos años cumplidos tiene?" es menor que 18',
    );
    expect(leer({ k: "edad", pf: "fecha_nac" }, C)).toBe('los años cumplidos desde "Fecha de nacimiento del jefe de hogar" hasta hoy');
    expect(leer({ k: "unaVez", a: { k: "azar" } }, C)).toBe("un número al azar entre 0 y 1, que se calcula una sola vez");
    expect(leer({ k: "tabla", tabla: "precios", col: "precio", clave: "codigo", a: P("prog_codigo") }, C)).toBe(
      'el dato de la columna "precio" de la tabla "precios" en la fila donde "codigo" es igual a "Programa de esta vuelta (código)"',
    );
  });

  it("restricciones: está entre, opciones que no se marcan juntas, distinta de y un grupo dentro de otro", () => {
    const R = ctxR("nota");
    expect(leer({ k: "entre", a: resp, lo: num(0), hi: num(10) }, R)).toBe("la respuesta está entre 0 y 10");
    expect(leer({ k: "cmp", a: resp, op: "<=", b: { k: "anio" } }, R)).toBe("la respuesta es menor o igual que el año actual");
    const S = ctxR("servicios");
    expect(leer({ k: "sola", ops: ["ninguno"] }, S)).toBe('en la respuesta, "Ninguno de los anteriores" no se marca junto con otras');
    expect(leer({ k: "distinta", ps: ["prio_1", "prio_2"] }, ctxR("prio_3"))).toBe(
      'la respuesta es distinta de "Primera prioridad para el distrito" y "Segunda prioridad para el distrito"',
    );
    const grupo: Nodo = {
      k: "y",
      items: [{ k: "o", items: [{ k: "cmp", a: resp, op: "=", b: num(99) }, { k: "entre", a: resp, lo: num(0), hi: num(20) }] }, { k: "llena", a: resp }],
    };
    expect(leer(grupo, R)).toBe("(la respuesta es igual a 99 o está entre 0 y 20) y la respuesta no está vacía");
  });

  it("la suma de varios valores pone entre paréntesis cada valor compuesto", () => {
    const eq = (p: string, o: string): Nodo => ({ k: "equivale", p1: p, eq: [{ ops: [o], v: 1 }], resto: "cero" });
    expect(leer({ k: "sumaDe", items: [P("hombres"), P("mujeres")] }, C)).toBe(
      'la suma de "¿Cuántos hombres viven en el hogar?" y "¿Cuántas mujeres viven en el hogar?"',
    );
    expect(leer({ k: "promedioDe", items: [eq("conoc_1", "b"), eq("conoc_2", "c")] }, C)).toBe(
      'el promedio de (el puntaje de "¿Cada cuántos años se elige al alcalde?", donde "Cada 4 años" vale 1; las demás respuestas valen 0) y (el puntaje de "¿Quién aprueba el presupuesto del distrito?", donde "El concejo municipal" vale 1; las demás respuestas valen 0)',
    );
  });

  it("los huecos se leen como …", () => {
    expect(leer({ k: "entre", a: null, lo: num(1), hi: num(10) }, C)).toBe("… está entre 1 y 10");
    expect(leer({ k: "arit", a: P("peso"), aop: "+", b: null }, C)).toBe('"Peso (kg)" más …');
  });

  it("nunca muestra el nombre de una pregunta que existe", () => {
    const n: Nodo = { k: "si", casos: [{ c: { k: "cmp", a: P("edad_jefe"), op: "<", b: num(18) }, v: P("nombre_m") }], sino: P("peso") };
    const t = leer(n, C);
    expect(t).not.toMatch(/edad_jefe|nombre_m|peso\b|\$\{/);
  });
});

// Oleada 2 del loop del armador (2026-12-03): la lectura no se confunde con la frase.
describe("leer, rótulos y enunciados citados", () => {
  const q = '"Grado de acuerdo: la municipalidad escucha a los vecinos"';
  const S = ctxR("servicios");

  it("punto 1: todo rótulo de opción va entre comillas", () => {
    expect(leer({ k: "cmp", a: P("conf_1"), op: "!=", b: txt("99") }, C)).toBe(`${q} no es "No sabe"`);
    expect(leer({ k: "esOpcion", p1: "conf_1", ops: ["5", "4"] }, C)).toBe(`${q} es "De acuerdo" o "Muy de acuerdo"`);
    expect(leer({ k: "sola", ops: ["nosabe", "noopina"] }, S)).toBe('en la respuesta, "No sabe" o "No opina" no se marcan junto con otras');
    expect(leer({ k: "incluye", opcion: "agua" }, S)).toBe('la respuesta incluye "Agua"');
    expect(leer({ k: "marcada", pm: "servicios", opm: "luz" }, C)).toBe('en "¿Con qué servicios cuenta la vivienda?" se marcó "Luz"');
    expect(leer({ k: "contarEn", ps: ["conf_1", "conf_2"], ops: ["5"] }, C)).toMatch(/tienen "Muy de acuerdo"$/);
    expect(leer({ k: "equivale", p1: "conf_1", eq: [{ ops: ["5", "4"], v: 1 }], resto: "cero" }, C)).toBe(
      `el puntaje de ${q}, donde "De acuerdo" o "Muy de acuerdo" vale 1; las demás respuestas valen 0`,
    );
    // Una opción que ya no está en la lista se cita por su código, también entre comillas.
    expect(leer({ k: "sola", ops: ["ninguno", "zz"] }, S)).toBe('en la respuesta, "Ninguno de los anteriores" o "zz" no se marcan junto con otras');
  });

  it("punto 1: un rótulo con saltos de línea se cita en una sola línea", () => {
    const R = { ...C, opcionesDe: (l: string) => (l === "acuerdo" ? [{ nombre: "99", rotulo: "No utilicé ese espacio\nI didn't use that space" }] : []) };
    expect(leer({ k: "cmp", a: P("conf_1"), op: "!=", b: txt("99") }, R)).toBe(`${q} no es "No utilicé ese espacio I didn't use that space"`);
  });

  const largo = "En 2026, ¿alguien del entorno de la PUCP...\n\n... en alguna circunstancia, ha dicho frases o hecho acciones para humillarte, confundirte, invalidarte?";
  const conLargo = { ...C, preguntas: [...C.preguntas, { nombre: "P14", tipo: "select_one", enunciado: largo, lista: "sino", repeticion: null }] };

  it("punto 2: un enunciado largo se cita en una línea y recortado por palabra", () => {
    const t = leer({ k: "llena", a: P("P14") }, conLargo);
    expect(t).toBe('"En 2026, ¿alguien del entorno de la PUCP... en alguna circunstancia, ha dicho frases…" tiene respuesta');
    expect(t).not.toMatch(/\n|  /);
  });

  it("punto 2: un enunciado corto con espacios dobles se cita limpio y entero", () => {
    const sucio = { ...C, preguntas: [...C.preguntas, { nombre: "x", tipo: "integer", enunciado: "¿Cuántos  años\ntiene?", repeticion: null }] };
    expect(leer(P("x"), sucio)).toBe('"¿Cuántos años tiene?"');
  });

  const calc = (nombre: string) => ({ nombre, tipo: "calculate", enunciado: nombre, repeticion: null });
  const conCalc = { ...C, preguntas: [...C.preguntas, calc("total_espacios"), calc("suma_puntos"), calc("c_1"), calc("c_2")] };

  it("punto 3: un cálculo sin enunciado propio se cita como el cálculo", () => {
    expect(leer(arit(P("total_espacios"), "*", num(5)), conCalc)).toBe('el cálculo "total_espacios" por 5');
    expect(leer(arit(P("suma_puntos"), "div", P("total_espacios")), conCalc)).toBe(
      'el cálculo "suma_puntos" dividido entre el cálculo "total_espacios"',
    );
    expect(leer({ k: "sumaDe", items: [P("c_1"), P("c_2")] }, conCalc)).toBe('la suma de los cálculos "c_1" y "c_2"');
    expect(leer({ k: "sumaV", pr: "total_espacios" }, conCalc)).toBe('la suma del cálculo "total_espacios" en todas las vueltas');
    expect(leer({ k: "textoOp", pc: "total_espacios", pm: "programas" }, conCalc)).toBe(
      'el texto de la opción que guarda el cálculo "total_espacios" entre las opciones de "¿Qué programas sociales recibe el hogar?"',
    );
  });

  it("punto 4: una pila sobre la misma pregunta la nombra una vez", () => {
    const n: Nodo = { k: "y", items: [{ k: "cmp", a: P("conf_1"), op: "!=", b: txt("99") }, { k: "cmp", a: P("conf_1"), op: "!=", b: txt("") }] };
    expect(leer(n, C)).toBe(`${q} no es "No sabe" y tiene respuesta`);
    const R = ctxR("nota");
    const g: Nodo = { k: "o", items: [{ k: "cmp", a: resp, op: "=", b: num(99) }, { k: "entre", a: resp, lo: num(0), hi: num(20) }] };
    expect(leer(g, R)).toBe("la respuesta es igual a 99 o está entre 0 y 20");
    expect(leer({ k: "llena", a: resp }, R)).toBe("la respuesta no está vacía");
  });

  it("punto 4: no se cumple que un grupo va entre paréntesis; y pasa a e ante i", () => {
    const n: Nodo = { k: "no", x: { k: "y", items: [{ k: "incluye", opcion: "agua" }, { k: "incluye", opcion: "luz" }] } };
    expect(leer(n, S)).toBe('no se cumple que (la respuesta incluye "Agua" e incluye "Luz")');
  });

  it("punto 4: frases sin género forzado, espacios y separadores con nombre", () => {
    expect(leer({ k: "unaVez", a: { k: "ahora" } }, C)).toBe("la fecha y hora de ahora, que se calcula una sola vez");
    expect(leer({ k: "unir", a: P("nombre_m"), b: txt(" ") }, C)).toBe('unir "Primer nombre del miembro" con un espacio');
    expect(leer({ k: "juntarV", pr: "nombre_m", sep: "" }, C)).toBe('las respuestas de "Primer nombre del miembro" en todas las vueltas, sin separador');
    expect(leer({ k: "formato", a: resp, partes: [{ cl: "correo", n: 1 }] }, ctxR("afiliacion"))).toBe("la respuesta tiene la forma de un correo completo");
    expect(leer({ k: "formato", a: resp, partes: [{ cl: "dig", n: 2 }, { cl: "fijo", n: 1, t: "/" }, { cl: "mayus", n: 1 }] }, ctxR("afiliacion"))).toBe(
      'la respuesta tiene la forma: 2 dígitos, luego "/", luego 1 letra mayúscula',
    );
  });

  it("punto 4: el lugar de esta vuelta y la búsqueda en una tabla", () => {
    expect(leer({ k: "opcionN", lugar: { k: "vuelta" }, pm: "programas" }, C)).toBe(
      'de las opciones marcadas en "¿Qué programas sociales recibe el hogar?", la del mismo lugar que esta vuelta',
    );
    expect(leer({ k: "enVuelta", pr: "nombre_m", lugar: { k: "vuelta" } }, C)).toBe(
      '"Primer nombre del miembro" en la vuelta con el mismo número que esta',
    );
    const tabla: Nodo = { k: "tabla", tabla: "listado", col: "Telefono", clave: "Telefono", a: resp };
    expect(leer({ k: "cmp", a: tabla, op: "!=", b: txt("") }, ctxR("afiliacion"))).toBe(
      'la respuesta aparece en la columna "Telefono" de la tabla "listado"',
    );
  });
});

describe("leer, repeticiones que se nombran una vez", () => {
  it("según el caso no repite la pregunta de la condición anterior", () => {
    const menor = (v: number): Nodo => ({ k: "cmp", a: P("edad_jefe"), op: "<=", b: num(v) });
    const n: Nodo = { k: "si", casos: [{ c: menor(29), v: txt("joven") }, { c: menor(59), v: txt("adulto") }], sino: txt("mayor") };
    expect(leer(n, C)).toBe('Si "Edad del jefe de hogar" es menor o igual que 29, "joven"; si no, si es menor o igual que 59, "adulto"; en otro caso, "mayor"');
  });

  it("varias opciones que no se marcan con otras, seguidas, se leen juntas", () => {
    const n: Nodo = { k: "y", items: [{ k: "sola", ops: ["nosabe"] }, { k: "sola", ops: ["noopina"] }, { k: "max", n: 3 }] };
    expect(leer(n, ctxR("servicios"))).toBe(
      'en la respuesta, "No sabe" o "No opina" no se marcan junto con otras y se marcan como máximo 3 opciones',
    );
  });

  it("las piezas de cantidad nombran en la respuesta una vez y no se mezclan con la respuesta como sujeto", () => {
    const S = ctxR("servicios");
    expect(leer({ k: "y", items: [{ k: "min", n: 1 }, { k: "max", n: 3 }] }, S)).toBe(
      "en la respuesta se marca al menos 1 opción y se marcan como máximo 3 opciones",
    );
    expect(leer({ k: "y", items: [{ k: "incluye", opcion: "agua" }, { k: "max", n: 3 }] }, S)).toBe(
      'la respuesta incluye "Agua" y en la respuesta se marcan como máximo 3 opciones',
    );
  });

  it("la vuelta que indica otra pregunta", () => {
    expect(leer({ k: "enVuelta", pr: "nombre_m", lugar: P("n_miembros") }, C)).toBe(
      '"Primer nombre del miembro" en la vuelta que indica "¿Cuántas personas viven habitualmente en este hogar?"',
    );
  });
});

// Rechazo del verificador (2026-12-03): el sujeto se junta por identidad, no por el texto citado; los rótulos no se
// recortan y un recorte no deja comillas abiertas ni vuelve iguales dos citas distintas.
describe("leer, identidad del sujeto y recortes seguros", () => {
  const preg = (nombre: string, enunciado: string, tipo = "integer", lista?: string) =>
    ({ nombre, tipo, enunciado, repeticion: null, ...(lista ? { lista } : {}) });
  const gemelas = { ...C, preguntas: [...C.preguntas, preg("q1", "Edad"), preg("q2", "Edad")] };

  it("dos preguntas con el mismo enunciado no se juntan en una pila", () => {
    const n: Nodo = { k: "y", items: [{ k: "cmp", a: P("q1"), op: ">", b: num(3) }, { k: "cmp", a: P("q2"), op: "<", b: num(10) }] };
    expect(leer(n, gemelas)).toBe('"Edad" es mayor que 3 y "Edad" es menor que 10');
    const llenas: Nodo = { k: "y", items: [{ k: "cmp", a: P("q1"), op: "!=", b: txt("") }, { k: "cmp", a: P("q2"), op: "!=", b: txt("") }] };
    expect(leer(llenas, gemelas)).toBe('"Edad" tiene respuesta y "Edad" tiene respuesta');
  });

  it("dos huecos no cuentan como el mismo sujeto", () => {
    const n: Nodo = { k: "y", items: [{ k: "cmp", a: null, op: ">", b: num(3) }, { k: "cmp", a: null, op: "<", b: num(10) }] };
    expect(leer(n, C)).toBe("… es mayor que 3 y … es menor que 10");
  });

  it("según el caso no omite una pregunta distinta con el mismo enunciado", () => {
    const n: Nodo = {
      k: "si",
      casos: [{ c: { k: "cmp", a: P("q1"), op: ">", b: num(60) }, v: txt("a") }, { c: { k: "cmp", a: P("q2"), op: ">", b: num(30) }, v: txt("b") }],
      sino: txt("c"),
    };
    expect(leer(n, gemelas)).toBe('Si "Edad" es mayor que 60, "a"; si no, si "Edad" es mayor que 30, "b"; en otro caso, "c"');
  });

  it("los rótulos de opción no se recortan aunque compartan el comienzo", () => {
    const base = "No utilicé ese espacio porque estaba cerrado durante el horario de atención de la mañana y ";
    const R = {
      ...ctxR("servicios"),
      opcionesDe: () => [{ nombre: "1", rotulo: `${base}de la tarde` }, { nombre: "2", rotulo: `${base}de la noche` }],
    };
    expect(leer({ k: "sola", ops: ["1", "2"] }, R)).toBe(`en la respuesta, "${base}de la tarde" o "${base}de la noche" no se marcan junto con otras`);
  });

  it("un enunciado recortado no deja una comilla interna abierta", () => {
    const e = '¿Ha escuchado del programa "Beca Presidente de la República para estudiantes destacados del interior" en este año?';
    const t = leer(P("s"), { ...C, preguntas: [...C.preguntas, preg("s", e, "select_one", "sino")] });
    expect(t).toBe('"¿Ha escuchado del programa "Beca Presidente de la República para estudiantes destacados del interior"…"');
    expect((t.match(/"/g) ?? []).length % 2).toBe(0);
  });

  it("dos enunciados que el recorte volvería iguales se citan enteros", () => {
    const largo = "En 2026, ¿alguien del entorno de la universidad, en alguna circunstancia, ha dicho frases o hecho acciones para ";
    const ctx = { ...C, preguntas: [...C.preguntas, preg("l1", `${largo}humillarte?`), preg("l2", `${largo}confundirte?`)] };
    const n: Nodo = { k: "o", items: [{ k: "llena", a: P("l1") }, { k: "llena", a: P("l2") }] };
    expect(leer(n, ctx)).toBe(`"${largo}humillarte?" tiene respuesta o "${largo}confundirte?" tiene respuesta`);
  });
});
