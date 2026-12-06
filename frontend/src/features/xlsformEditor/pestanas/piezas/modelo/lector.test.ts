// Lector de expresiones existentes: lo que no es de piezas devuelve null (nunca un árbol a medias) y no lanza.
import { describe, expect, it } from "vitest";
import { deXlsform, leerFormato, leerRestriccion } from "./lector";
import { aXlsform } from "./escritura";
import { ctxC, ctxR } from "./pruebas/contexto";

const C = ctxC();
const R = ctxR("afiliacion");

describe("deXlsform devuelve null ante lo que no es de piezas", () => {
  const casos: [string, string, "c" | "r"][] = [
    ["regex con una forma sin partes reconocibles", "regex(., '^(10|20)[0-9]{9}$')", "r"],
    ["regex con clase que no es de las piezas", "regex(., '^[0-9a-f]{8}$')", "r"],
    ["jr:choice-name con la lista sin ${}", "jr:choice-name(${prog_codigo}, 'programas')", "c"],
    ["jr:choice-name con un solo argumento", "jr:choice-name(${prog_codigo})", "c"],
    ["pulldata con la tabla en una pregunta", "pulldata(${tabla}, 'precio', 'codigo', ${prog_codigo})", "c"],
    ["pulldata con tres argumentos", "pulldata('precios', 'precio', 'codigo')", "c"],
    ["una función que no tiene pieza", "translate(${nombre_m}, 'a', 'b')", "c"],
    ["una pieza de valor dentro de algo que no lo es", "concat(${a}, ${b} > 1)", "c"],
    ["un número suelto como restricción", "10", "r"],
    ["un literal booleano en un cálculo", "true()", "c"],
    ["una ruta sin filtro", "/data/miembros/edad_m", "c"],
    ["indexed-repeat con otra repetición", "indexed-repeat(${edad_m}, ${programas_rep}, 1)", "c"],
    ["count-selected de la respuesta con una comparación que no es pieza", "count-selected(.) > 2", "r"],
    ["sintaxis rota", "if(${a} > 1, 2", "c"],
    // Las comillas tipográficas ya no cierran el paso: se rectifican al leer (cobertura.test.ts, punto 7).
  ];
  for (const [nombre, texto, modo] of casos) {
    it(nombre, () => {
      const ctx = modo === "r" ? R : C;
      expect(() => deXlsform(texto, ctx)).not.toThrow();
      expect(deXlsform(texto, ctx)).toBeNull();
    });
  }

  it("vacío es null (no hay pieza)", () => {
    expect(deXlsform("", C)).toBeNull();
    expect(deXlsform("   ", C)).toBeNull();
  });
});

describe("leerRestriccion", () => {
  it("separa la condición de cuándo se exige con true() y con true sin paréntesis", () => {
    const esperado = {
      regla: { k: "entre", a: { k: "resp" }, lo: { k: "num", v: 0 }, hi: { k: "num", v: 10 } },
      cuando: { k: "cmp", a: { k: "preg", id: "n_miembros" }, op: ">", b: { k: "num", v: 1 } },
    };
    const N = ctxR("nota");
    expect(leerRestriccion("if(${n_miembros} > 1, . >= 0 and . <= 10, true())", N)).toEqual(esperado);
    expect(leerRestriccion("if(${n_miembros} > 1, . >= 0 and . <= 10, true)", N)).toEqual(esperado);
  });

  it("sin condición de cuándo, cuando es null; vacía, las dos null", () => {
    expect(leerRestriccion("string-length(.) > 0", R)).toEqual({ regla: { k: "llena", a: { k: "resp" } }, cuando: null });
    expect(leerRestriccion("", R)).toEqual({ regla: null, cuando: null });
  });

  it("un if que no termina en true no es una restricción condicionada", () => {
    expect(leerRestriccion("if(${n_miembros} > 1, . > 0, false())", ctxR("nota"))).toBeNull();
  });

  it("marca al menos y como máximo no se confunden con está entre", () => {
    expect(leerRestriccion("count-selected(.) >= 1 and count-selected(.) <= 3", ctxR("servicios"))).toEqual({
      regla: { k: "y", items: [{ k: "min", n: 1 }, { k: "max", n: 3 }] },
      cuando: null,
    });
  });
});

describe("tiene respuesta y sus equivalentes (H9)", () => {
  const llena = { k: "llena", a: { k: "resp" } };
  it("`. != ''` y las formas con string-length se abren como tiene respuesta, en texto y en hora", () => {
    const base = ctxR("hora_sale");
    const hora = { ...base, actual: { ...base.actual, tipo: "time" } };
    for (const ctx of [R, hora, ctxR("nota"), ctxR("servicios")]) {
      for (const t of [". != ''", "'' != .", "string-length(.) > 0", "string-length(.) >= 1", "string-length(.) != 0"]) {
        expect(leerRestriccion(t, ctx), `${t} en ${ctx.actual.tipo}`).toEqual({ regla: llena, cuando: null });
      }
    }
    // La respuesta citada por su nombre conserva el nombre al escribir.
    expect(deXlsform("${afiliacion} != ''", R)).toEqual({ k: "llena", a: { k: "resp", propia: "afiliacion" } });
  });

  it("se escribe string-length(.) > 0, que vale lo mismo", () => {
    expect(aXlsform(deXlsform(". != ''", R), R).texto).toBe("string-length(.) > 0");
  });

  it("con otro sujeto queda la comparación, que se escribe igual", () => {
    expect(deXlsform("${nombre_m} != ''", R)).toEqual({ k: "cmp", a: { k: "preg", id: "nombre_m" }, op: "!=", b: { k: "txt", v: "" } });
    expect(aXlsform(deXlsform("${nombre_m} != ''", R), R).texto).toBe("${nombre_m} != ''");
  });

  it("`. = ''` no tiene pieza propia: sigue como comparación", () => {
    expect(deXlsform(". = ''", R)).toEqual({ k: "cmp", a: { k: "resp" }, op: "=", b: { k: "txt", v: "" } });
  });
});

describe("una opción vacía no se abre como pieza", () => {
  it("selected(x, '') y lo que equivale con una opción vacía se editan como texto", () => {
    for (const t of ["selected(., '')", "selected(., 'agua') or selected(., '')"]) expect(deXlsform(t, ctxR("servicios")), t).toBeNull();
    expect(deXlsform("selected(${servicios}, '')", C)).toBeNull();
    expect(deXlsform("if(selected(${conf_1}, ''), 1, 0)", C)).toBeNull();
    expect(deXlsform("if(selected(${conf_1}, '4') or selected(${conf_1}, ''), 1, if(selected(${conf_1}, '5'), 2, 0))", C)).toBeNull();
    expect(deXlsform("if(selected(${conf_1}, '4'), 1, 0) + if(selected(${conf_2}, ''), 1, 0)", C)).toBeNull();
    // Con opciones de verdad siguen abriendo.
    expect(deXlsform("selected(., 'agua')", ctxR("servicios"))).toEqual({ k: "incluye", opcion: "agua" });
    expect(deXlsform("if(selected(${conf_1}, '4'), 1, 0)", C)?.k).toBe("equivale");
  });
});

describe("formas de tiene la forma", () => {
  it("lee cada cantidad y vuelve a escribir lo mismo", () => {
    for (const re of ["^[A-Z]{3}[1-9]{4}$", "^[0-9]+$", "^[a-z]{2,}$", "^[A-Za-zÁÉÍÓÚáéíóúÑñ ]{2,60}$", "^AB\\-[0-9]{3}$", "^[0-9]{3}\\.[0-9]{2}$"]) {
      const partes = leerFormato(re);
      expect(partes, re).not.toBeNull();
      const t = aXlsform({ k: "formato", a: { k: "resp" }, fmt: "propio", partes: partes! }, R).texto;
      expect(t).toBe(`regex(., '${re.replace("AB\\-", "AB-")}')`);
    }
  });

  it("decimales se lee como su pieza, no como una forma", () => {
    expect(deXlsform("regex(., '^-?[0-9]+(\\.[0-9]{1,3})?$')", ctxR("pago_agua"))).toEqual({ k: "decimales", a: { k: "resp" }, n: 3 });
  });
});
