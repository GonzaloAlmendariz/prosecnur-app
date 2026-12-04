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
    expect(leer({ k: "exacto", n: 1 }, R)).toBe("marca exactamente 1 opción");
    expect(leer({ k: "max", n: 3 }, R)).toBe("marca como máximo 3 opciones");
    expect(leer({ k: "decimales", a: resp, n: 1 }, ctxR("pago_agua"))).toBe("la respuesta tiene como máximo 1 decimal");
  });

  it("equivalencias: con valen 0, con no cuentan y sin resto", () => {
    expect(leer({ k: "equivale", p1: "conf_1", eq: [{ ops: ["5", "4"], v: 1 }], resto: "cero" }, C)).toBe(
      'lo que equivale "Grado de acuerdo: la municipalidad escucha a los vecinos": De acuerdo o Muy de acuerdo equivale a 1; las demás respuestas valen 0',
    );
    expect(leer({ k: "equivale", p1: "conf_1", eq: [{ ops: ["5"], v: 2 }, { ops: ["1"], v: -2 }], resto: "no" }, C)).toBe(
      'lo que equivale "Grado de acuerdo: la municipalidad escucha a los vecinos": Muy de acuerdo equivale a 2; Muy en desacuerdo equivale a -2',
    );
    expect(leer({ k: "sumaP", ps: ["prob_1", "prob_2", "prob_3", "prob_4"], eq: [{ ops: ["1"], v: 1 }], resto: "cero" }, C)).toBe(
      "la suma de 4 preguntas, en la que Sí equivale a 1; las demás respuestas valen 0",
    );
    expect(leer({ k: "promedio", ps: ["conf_1"], eq: [{ ops: ["4", "5"], v: 1 }], resto: "no" }, C)).toBe(
      "el promedio de 1 pregunta, en el que De acuerdo o Muy de acuerdo equivale a 1; las demás respuestas no cuentan",
    );
  });

  it("textos entre comillas; un texto vacío se lee vacío", () => {
    expect(leer({ k: "unir", a: P("nombre_m"), b: txt(" ") }, C)).toBe('unir "Primer nombre del miembro" con " "');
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
    expect(leer(si, C)).toBe(`Si ${q} es De acuerdo o Muy de acuerdo, "favorable"; si no, si ${q} es Muy en desacuerdo o En desacuerdo, "desfavorable"; en otro caso, "neutral"`);
  });

  it("repeticiones, fechas y opciones con las frases de la pasada de lenguaje", () => {
    expect(leer({ k: "opcionN", lugar: num(1), pm: "programas" }, C)).toBe(
      'de las opciones marcadas en "¿Qué programas sociales recibe el hogar?", la que va en el lugar 1',
    );
    expect(leer({ k: "textoOp", pc: "prog_codigo", pm: "programas" }, C)).toBe(
      'el texto que corresponde a "Programa de esta vuelta (código)" en las opciones de "¿Qué programas sociales recibe el hogar?"',
    );
    expect(leer({ k: "donde", pr: "edad_m", c: { k: "cmp", a: P("parentesco"), op: "=", b: num(1) } }, C)).toBe(
      '"¿Cuántos años cumplidos tiene?" en la vuelta de Miembros del hogar en la que "Parentesco con el jefe de hogar" es Jefe o jefa',
    );
    expect(leer({ k: "cuentaDonde", rep: "miembros", c: { k: "cmp", a: P("edad_m"), op: "<", b: num(18) } }, C)).toBe(
      'en cuántas vueltas de Miembros del hogar se cumple que "¿Cuántos años cumplidos tiene?" es menor que 18',
    );
    expect(leer({ k: "edad", pf: "fecha_nac" }, C)).toBe('los años cumplidos desde "Fecha de nacimiento del jefe de hogar" hasta hoy');
    expect(leer({ k: "unaVez", a: { k: "azar" } }, C)).toBe("un número al azar entre 0 y 1 calculado una sola vez");
    expect(leer({ k: "tabla", tabla: "precios", col: "precio", clave: "codigo", a: P("prog_codigo") }, C)).toBe(
      'el dato de la columna "precio" de la tabla "precios" en la fila donde "codigo" es igual a "Programa de esta vuelta (código)"',
    );
  });

  it("restricciones: está entre, opciones que no se marcan juntas, distinta de y un grupo dentro de otro", () => {
    const R = ctxR("nota");
    expect(leer({ k: "entre", a: resp, lo: num(0), hi: num(10) }, R)).toBe("la respuesta está entre 0 y 10");
    expect(leer({ k: "cmp", a: resp, op: "<=", b: { k: "anio" } }, R)).toBe("la respuesta es menor o igual que el año actual");
    const S = ctxR("servicios");
    expect(leer({ k: "sola", ops: ["nosabe", "noopina"] }, S)).toBe("No sabe o No opina no se marcan junto con otras");
    expect(leer({ k: "sola", ops: ["ninguno"] }, S)).toBe("Ninguno de los anteriores no se marca junto con otras");
    expect(leer({ k: "incluye", opcion: "agua" }, S)).toBe("la respuesta incluye Agua");
    expect(leer({ k: "distinta", ps: ["prio_1", "prio_2"] }, ctxR("prio_3"))).toBe(
      'la respuesta es distinta de "Primera prioridad para el distrito" y "Segunda prioridad para el distrito"',
    );
    const grupo: Nodo = {
      k: "y",
      items: [{ k: "o", items: [{ k: "cmp", a: resp, op: "=", b: num(99) }, { k: "entre", a: resp, lo: num(0), hi: num(20) }] }, { k: "llena", a: resp }],
    };
    expect(leer(grupo, R)).toBe("(la respuesta es igual a 99 o la respuesta está entre 0 y 20) y la respuesta tiene respuesta");
  });

  it("la suma de varios valores pone entre paréntesis cada valor compuesto", () => {
    const eq = (p: string, o: string): Nodo => ({ k: "equivale", p1: p, eq: [{ ops: [o], v: 1 }], resto: "cero" });
    expect(leer({ k: "sumaDe", items: [P("hombres"), P("mujeres")] }, C)).toBe(
      'la suma de "¿Cuántos hombres viven en el hogar?" y "¿Cuántas mujeres viven en el hogar?"',
    );
    expect(leer({ k: "promedioDe", items: [eq("conoc_1", "b"), eq("conoc_2", "c")] }, C)).toBe(
      'el promedio de (lo que equivale "¿Cada cuántos años se elige al alcalde?": Cada 4 años equivale a 1; las demás respuestas valen 0) y (lo que equivale "¿Quién aprueba el presupuesto del distrito?": El concejo municipal equivale a 1; las demás respuestas valen 0)',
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
