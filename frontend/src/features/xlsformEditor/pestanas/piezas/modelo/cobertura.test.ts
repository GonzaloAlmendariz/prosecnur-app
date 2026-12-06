// Cobertura conceptual (E13, 2026-12-03): reglas reales de los proyectos de referencia que se abren como piezas y se
// leen como el concepto que expresan. Cada bloque nace de una fila medida que se abría mal o no se abría, y comprueba
// además que la regla abierta sin cambios se vuelve a escribir igual.
import { describe, expect, it } from "vitest";
import { equalsExpr } from "../../../logic/ast";
import { parseExpressionStrict } from "../../../logic/parse";
import type { ContextoArmador } from "../tipos";
import { aXlsform, escribirRestriccion } from "./escritura";
import { deXlsform, leerRestriccion } from "./lector";
import { leer } from "./lectura";
import { ctxC, ctxR } from "./pruebas/contexto";

const C = ctxC();

/** Abre una restricción, la lee en llano y comprueba que sin cambios se escribe igual. */
function restriccion(texto: string, ctx: ContextoArmador, igualTexto = true): string {
  const r = leerRestriccion(texto, ctx);
  expect(r, texto).not.toBeNull();
  const vuelta = escribirRestriccion(r!, ctx).texto;
  if (igualTexto) expect(vuelta).toBe(texto);
  else expect(equalsExpr(parseExpressionStrict(vuelta), parseExpressionStrict(texto)), vuelta).toBe(true);
  return leer(r!.regla, ctx);
}

/** Abre un cálculo, lo lee en llano y comprueba que sin cambios se escribe igual (mismo árbol de la app). */
function calculo(texto: string): string {
  const n = deXlsform(texto, C);
  expect(n, texto).not.toBeNull();
  expect(equalsExpr(parseExpressionStrict(aXlsform(n, C).texto), parseExpressionStrict(texto))).toBe(true);
  return leer(n, C);
}

describe("1. una pregunta de opciones comparada con un código se lee por el rótulo de la opción", () => {
  it("la respuesta actual de opción única", () => {
    expect(restriccion(". != '99'", ctxR("conf_1"))).toBe('la respuesta no es "No sabe"');
    expect(restriccion(". = '5'", ctxR("conf_1"))).toBe('la respuesta es "Muy de acuerdo"');
  });

  it("otra pregunta en un cálculo, con el código como texto o como cifra", () => {
    const q = '"Grado de acuerdo: la municipalidad escucha a los vecinos"';
    expect(calculo("if(${conf_1} != '99', 1, 0)")).toBe(`Si ${q} no es "No sabe", 1; en otro caso, 0`);
    expect(leer({ k: "cmp", a: { k: "preg", id: "parentesco" }, op: "=", b: { k: "num", v: 1 } }, C)).toBe(
      '"Parentesco con el jefe de hogar" es "Jefe o jefa"',
    );
  });

  it("el código a la izquierda se lee igual, con la pregunta primero", () => {
    expect(leer({ k: "cmp", a: { k: "txt", v: "99" }, op: "!=", b: { k: "preg", id: "conf_1" } }, C)).toBe(
      '"Grado de acuerdo: la municipalidad escucha a los vecinos" no es "No sabe"',
    );
  });

  it("un código que no está en la lista, otro operador o una pregunta sin opciones no cambian", () => {
    expect(restriccion(". != '7'", ctxR("conf_1"))).toBe('la respuesta es distinta de "7"');
    expect(leer({ k: "cmp", a: { k: "preg", id: "conf_1" }, op: ">", b: { k: "txt", v: "3" } }, C)).toBe(
      '"Grado de acuerdo: la municipalidad escucha a los vecinos" es mayor que "3"',
    );
    expect(restriccion(". != 5", ctxR("nota"))).toBe("la respuesta es distinta de 5");
  });
});

describe("2. comparar con vacío se lee como tener respuesta", () => {
  it("la respuesta actual: está vacía o no", () => {
    // `. != ''` se abre como "tiene respuesta" y se escribe `string-length(.) > 0`, que vale lo mismo (H9).
    const r = leerRestriccion(". != ''", ctxR("nombre_m"));
    expect(r?.regla).toEqual({ k: "llena", a: { k: "resp" } });
    expect(escribirRestriccion(r!, ctxR("nombre_m")).texto).toBe("string-length(.) > 0");
    expect(leer(r!.regla, ctxR("nombre_m"))).toBe("la respuesta no está vacía");
    expect(restriccion(". = ''", ctxR("nombre_m"))).toBe("la respuesta está vacía");
  });

  it("otra pregunta: tiene respuesta o no", () => {
    const q = '"Grado de acuerdo: la municipalidad escucha a los vecinos"';
    expect(calculo("if(${conf_1} != '', 1, 0)")).toBe(`Si ${q} tiene respuesta, 1; en otro caso, 0`);
    expect(calculo("if(${conf_1} = '', 1, 0)")).toBe(`Si ${q} no tiene respuesta, 1; en otro caso, 0`);
  });

  it("un valor compuesto: está en blanco o no", () => {
    expect(calculo("if(pulldata('t', 'c', 'k', ${prog_codigo}) != '', 1, 0)")).toBe(
      'Si (el dato de la columna "c" de la tabla "t" en la fila donde "k" es igual a "Programa de esta vuelta (código)") no está en blanco, 1; en otro caso, 0',
    );
  });

  it("la fila medida de ACNUR: código y vacío en la misma condición", () => {
    const q = '"Grado de acuerdo: la municipalidad escucha a los vecinos"';
    expect(calculo("if(${conf_1} != '99' and ${conf_1} != '', number(${conf_1}), 0)")).toBe(
      `Si ${q} no es "No sabe" y tiene respuesta, ${q} como número; en otro caso, 0`,
    );
  });
});

describe("3. está entre con una pregunta, hoy o una operación en un extremo", () => {
  it("una cifra y una pregunta", () => {
    const r = leerRestriccion(". >= 0 and . <= ${hombres}", ctxR("n_miembros"));
    expect(r?.regla).toEqual({ k: "entre", a: { k: "resp" }, lo: { k: "num", v: 0 }, hi: { k: "preg", id: "hombres" } });
    expect(restriccion(". >= 0 and . <= ${hombres}", ctxR("n_miembros"))).toBe(
      'la respuesta está entre 0 y "¿Cuántos hombres viven en el hogar?"',
    );
  });

  it("hoy menos unos días y hoy", () => {
    expect(restriccion(". >= today() - 396 and . <= today()", ctxR("internet_desde"), false)).toBe(
      "la respuesta está entre hoy menos 396 días y hoy",
    );
  });

  it("con el año actual en un extremo siguen siendo dos requisitos (batería 12)", () => {
    expect(leerRestriccion(". >= 1900 and . <= format-date(today(), '%Y')", ctxR("anio_viv"))?.regla?.k).toBe("y");
  });
});

describe("4. un largo entre dos cifras se lee como cantidad de caracteres", () => {
  it("entre 8 y 8 es exactamente 8 caracteres", () => {
    expect(restriccion("string-length(.) >= 8 and string-length(.) <= 8", ctxR("afiliacion"))).toBe(
      "la respuesta tiene exactamente 8 caracteres",
    );
    expect(leer({ k: "entre", a: { k: "largo", a: { k: "resp" } }, lo: { k: "num", v: 1 }, hi: { k: "num", v: 1 } }, ctxR("afiliacion"))).toBe(
      "la respuesta tiene exactamente 1 carácter",
    );
  });

  it("entre dos cifras distintas, de N a M caracteres", () => {
    expect(restriccion("string-length(.) >= 2 and string-length(.) <= 40", ctxR("nombre_m"))).toBe(
      "la respuesta tiene de 2 a 40 caracteres",
    );
  });
});

describe("5. la pregunta actual citada por su nombre es la respuesta", () => {
  it("distinta de varias preguntas, y se escribe con el nombre como venía", () => {
    const P = ctxR("prio_3");
    const t = "${prio_3} != ${prio_1} and ${prio_3} != ${prio_2}";
    expect(leerRestriccion(t, P)?.regla?.k).toBe("distinta");
    expect(restriccion(t, P)).toBe(
      'la respuesta es distinta de "Primera prioridad para el distrito" y "Segunda prioridad para el distrito"',
    );
  });

  it("en una comparación se lee la respuesta", () => {
    expect(restriccion("${nota} >= 0", ctxR("nota"))).toBe("la respuesta es mayor o igual que 0");
  });
});

describe("6. solo esa opción con la cuenta primero", () => {
  it("una opción", () => {
    const S = ctxR("servicios");
    const t = "not(count-selected(.) > 1 and selected(., 'ninguno'))";
    expect(leerRestriccion(t, S)?.regla?.k).toBe("sola");
    expect(restriccion(t, S)).toBe('en la respuesta, "Ninguno de los anteriores" no se marca junto con otras');
  });

  it("dos opciones entre paréntesis", () => {
    expect(restriccion("not(count-selected(.) > 1 and (selected(., 'nosabe') or selected(., 'noopina')))", ctxR("servicios"))).toBe(
      'en la respuesta, "No sabe" o "No opina" no se marcan junto con otras',
    );
  });
});

describe("7. comillas tipográficas", () => {
  it("la regla se abre con las comillas rectificadas y lo avisa", () => {
    const r = leerRestriccion("not(count-selected(.) > 1 and (selected(., ‘nosabe’) or selected(., ‘noopina’)))", ctxR("servicios"));
    expect(r?.regla?.k).toBe("sola");
    expect(r?.comillasRectificadas).toBe(true);
    expect(deXlsform("selected(., ‘agua’)", ctxR("servicios"))).toEqual({ k: "incluye", opcion: "agua" });
    expect(deXlsform("pulldata(‘pulso_lookup’,‘encuestador’,‘codigo_pulso’,${prog_codigo})", C)?.k).toBe("tabla");
  });

  it("con comillas rectas no hay aviso", () => {
    expect(leerRestriccion("selected(., 'agua')", ctxR("servicios"))?.comillasRectificadas).toBeUndefined();
  });
});

describe("8. otras formas de escribir un correo", () => {
  const A = ctxR("afiliacion");
  for (const re of ["^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$", "^\\S+@\\S+\\.\\S+$", "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$", "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,4}$"]) {
    it(re, () => {
      expect(restriccion(`regex(., '${re}')`, A)).toBe("la respuesta tiene la forma de un correo completo");
    });
  }

  it("una parte de correo sin forma propia se escribe con la de la pieza (batería 6)", () => {
    expect(aXlsform({ k: "formato", a: { k: "resp" }, partes: [{ n: 1, cl: "correo" }] }, A).texto).toBe(
      "regex(., '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$')",
    );
  });
});

describe("9. un carácter entre corchetes es texto fijo", () => {
  const A = ctxR("afiliacion");
  it("se lee y se vuelve a escribir igual", () => {
    expect(restriccion("regex(., '^[0-9]{2}[/][0-9]{4}$')", A)).toBe('la respuesta tiene la forma: 2 dígitos, luego "/", luego 4 dígitos');
  });

  it("si el analista cambia el texto, se escribe el nuevo", () => {
    const r = leerRestriccion("regex(., '^[0-9]{2}[/][0-9]{4}$')", A)!;
    const partes = r.regla!.partes!.map((p) => (p.cl === "fijo" ? { ...p, t: "-" } : p));
    expect(aXlsform({ ...r.regla!, partes }, A).texto).toBe("regex(., '^[0-9]{2}-[0-9]{4}$')");
  });

  it("un carácter entre corchetes con cantidad no se adivina", () => {
    expect(leerRestriccion("regex(., '^[0]{3}$')", A)).toBeNull();
  });
});
