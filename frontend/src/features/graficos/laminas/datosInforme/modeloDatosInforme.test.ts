// Mata: cifras fuera de 0 a 100 o con coma decimal que llegan al motor, un rótulo de medición sin cifras que se pierde
// en silencio, identificadores de edición repetidos o con caracteres que el motor rechaza, y un borrador que no vuelve
// a ser el informe guardado.
import { describe, expect, it } from "vitest";
import type { VariableCandidata } from "../../../../api/graficosDatosInforme";
import {
  BORRADOR_VACIO,
  borradorDesdeInforme,
  claveVariable,
  idsDeEdiciones,
  leerCifras,
  nuevaFilaEdicion,
  slugEdicion,
  validarBorrador,
  variableDeClave,
  variablesParaEdiciones,
} from "./modeloDatosInforme";

const VARIABLES: VariableCandidata[] = [
  { base: "estudiantes", variable: "carrera", rotulo: "Carrera", categorias: [{ codigo: "3", rotulo: "Ingeniería civil" }, { codigo: "5", rotulo: "Derecho" }] },
  { base: "docentes", variable: "carrera", rotulo: "Carrera", categorias: [{ codigo: "5", rotulo: "Derecho" }, { codigo: "7", rotulo: "Medicina" }] },
  { base: "estudiantes", variable: "sexo", rotulo: "Sexo", categorias: [{ codigo: "1", rotulo: "Hombre" }, { codigo: "2", rotulo: "Mujer" }] },
];

describe("leerCifras", () => {
  it("una por línea o separadas por punto y coma, con : o =, punto decimal y % opcional", () => {
    expect(leerCifras("p1: 52\np2 = 61.5 %; p3:0\n\n  p4: 100  ")).toEqual({ cifras: { p1: 52, p2: 61.5, p3: 0, p4: 100 }, errores: [] });
  });
  it("fuera de 0 a 100, coma decimal, sin cifra y repetidas: un error por línea", () => {
    const r = leerCifras("p1: 120\np2: 52,5\np3\np1: 40\np4: -1");
    // p1 vuelve a escribirse válida más abajo: la línea fuera de rango no la ocupó.
    expect(r.cifras).toEqual({ p1: 40 });
    expect(r.errores).toEqual([
      "p1: la cifra va de 0 a 100.",
      "\"p2: 52,5\": la cifra va con punto decimal.",
      "\"p3\": cada línea va como pregunta y cifra, por ejemplo p1: 52.",
      "p4: la cifra va de 0 a 100.",
    ]);
  });
  it("repetida tras una válida", () => {
    expect(leerCifras("p1: 40\np1: 41").errores).toEqual(["p1 está dos veces."]);
  });
});

describe("identificadores de edición", () => {
  it("slug sin tildes ni símbolos, con respaldo", () => {
    expect(slugEdicion("Ingeniería Civil (2025)")).toBe("ingenieria-civil-2025");
    expect(slugEdicion("¿?")).toBe("edicion");
    expect(slugEdicion("Ñandú")).toBe("nandu");
  });
  it("únicos en orden", () => {
    expect(idsDeEdiciones(["Derecho", "derecho", "Derecho", "", "!"])).toEqual(["derecho", "derecho-2", "derecho-3", "edicion", "edicion-2"]);
  });
  it("lo que el motor acepta: letras, números, - y _", () => {
    for (const id of idsDeEdiciones(["Educación inicial", "Ciencias de la Comunicación", "Psicología/Clínica"])) {
      expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });
});

describe("claves de variable", () => {
  it("base y variable de ida y vuelta; una clave ajena no es variable", () => {
    expect(variableDeClave(claveVariable("estudiantes", "carrera"))).toEqual({ base: "estudiantes", variable: "carrera" });
    expect(variableDeClave("carrera")).toBeNull();
    expect(variableDeClave("")).toBeNull();
  });
  it("para ediciones: una por nombre, con las categorías de todas las bases", () => {
    const v = variablesParaEdiciones(VARIABLES);
    expect(v.map((x) => x.variable)).toEqual(["carrera", "sexo"]);
    expect(v[0]?.bases).toEqual(["estudiantes", "docentes"]);
    expect(v[0]?.categorias.map((c) => c.codigo)).toEqual(["3", "5", "7"]);
  });
});

describe("validarBorrador", () => {
  it("vacío: nada que guardar y válido (borra lo declarado)", () => {
    expect(validarBorrador(BORRADOR_VACIO, VARIABLES)).toEqual({ informe: null, errores: { ediciones: {} }, valido: true });
  });

  it("públicos por variable sin elegir, rótulo de medición sin cifras y fila incompleta: errores en su campo", () => {
    const fila = { ...nuevaFilaEdicion(), rotulo: "Derecho" };
    const r = validarBorrador({ ...BORRADOR_VACIO, origen: "variable", anteriorRotulo: "2024", ediciones: [fila] }, VARIABLES);
    expect(r.valido).toBe(false);
    expect(r.errores.publicos).toBe("Falta la variable que separa los públicos.");
    expect(r.errores.anterior).toBe("Faltan las cifras de la medición anterior.");
    expect(r.errores.ediciones[fila.clave]).toEqual({ variable: "Falta la variable.", codigo: "Falta la categoría." });
  });

  it("una variable de edición que ya no está en las bases no se envía", () => {
    const fila = { ...nuevaFilaEdicion(), rotulo: "X", variable: "facultad", codigo: "1" };
    expect(validarBorrador({ ...BORRADOR_VACIO, ediciones: [fila] }, VARIABLES).errores.ediciones[fila.clave])
      .toEqual({ variable: "facultad no está en las bases del informe." });
  });

  it("completo: el informe que espera el motor, con ids únicos", () => {
    const r = validarBorrador({
      origen: "variable",
      publicos: claveVariable("estudiantes", "carrera"),
      anteriorRotulo: " 2024 ",
      anteriorCifras: "p1: 52\np2: 61",
      ediciones: [
        { ...nuevaFilaEdicion(), rotulo: "Derecho", variable: "carrera", codigo: "5" },
        { ...nuevaFilaEdicion(), rotulo: "Derecho ", variable: "carrera", codigo: "7", extras: ["8"] },
      ],
    }, VARIABLES);
    expect(r.valido).toBe(true);
    expect(r.informe).toEqual({
      publicos: { origen: "variable", variable: "carrera", base: "estudiantes" },
      medicion_anterior: { rotulo: "2024", cifras: { p1: 52, p2: 61 } },
      ediciones: [
        { id: "derecho", rotulo: "Derecho", filtro: { carrera: ["5"] } },
        { id: "derecho-2", rotulo: "Derecho", filtro: { carrera: ["7", "8"] } },
      ],
    });
  });

  it("ida y vuelta: el informe guardado vuelve igual desde su borrador", () => {
    const informe = {
      publicos: { origen: "variable" as const, variable: "sexo", base: "estudiantes" },
      medicion_anterior: { rotulo: "2024", cifras: { p1: 52.5 } },
      ediciones: [{ id: "derecho", rotulo: "Derecho", filtro: { carrera: ["5", "6"] } }],
    };
    const b = borradorDesdeInforme(informe, VARIABLES);
    expect(b.origen).toBe("variable");
    expect(b.anteriorCifras).toBe("p1: 52.5");
    expect(b.ediciones[0]).toMatchObject({ rotulo: "Derecho", variable: "carrera", codigo: "5", extras: ["6"] });
    expect(validarBorrador(b, VARIABLES).informe).toEqual(informe);
  });

  it("públicos guardados sin base toman la primera base que tiene la variable", () => {
    const b = borradorDesdeInforme({ publicos: { origen: "variable", variable: "carrera", base: "" } }, VARIABLES);
    expect(variableDeClave(b.publicos)).toEqual({ base: "estudiantes", variable: "carrera" });
    expect(borradorDesdeInforme(null, VARIABLES)).toEqual(BORRADOR_VACIO);
  });
});

describe("ediciones con filtro de varias variables", () => {
  it("guardar sin tocar la edición conserva el filtro de las otras variables", () => {
    const informe = { ediciones: [{ id: "civil-mujeres", rotulo: "Civil, mujeres", filtro: { carrera: ["3"], sexo: ["2"] } }] };
    const { informe: vuelta, valido } = validarBorrador(borradorDesdeInforme(informe, VARIABLES), VARIABLES);
    expect(valido).toBe(true);
    expect(vuelta?.ediciones?.[0]?.filtro).toEqual({ carrera: ["3"], sexo: ["2"] });
  });
});
