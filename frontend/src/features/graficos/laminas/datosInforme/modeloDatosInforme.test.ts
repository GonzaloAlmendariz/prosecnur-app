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
  leerFilasCifras,
  nuevaFilaCifra,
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

const fila = (pregunta: string, cifra: string) => nuevaFilaCifra(pregunta, cifra);

describe("leerFilasCifras", () => {
  it("una fila por pregunta, con coma o punto decimal y % opcional; las filas vacías no cuentan", () => {
    expect(leerFilasCifras([fila("p1", "52"), fila("p2", "61,5 %"), fila("p3", "0"), fila("", ""), fila("p4", " 100 ")]))
      .toEqual({ cifras: { p1: 52, p2: 61.5, p3: 0, p4: 100 }, errores: {} });
  });
  it("fuera de 0 a 100, texto, a medias y repetida: el error va en su fila y su campo", () => {
    const filas = [fila("p1", "120"), fila("p2", "52 puntos"), fila("p3", ""), fila("", "40"), fila("p5", "40"), fila("p5", "41")];
    const r = leerFilasCifras(filas);
    expect(r.cifras).toEqual({ p5: 40 });
    expect(Object.values(r.errores)).toEqual([
      { cifra: "De 0 a 100." },
      { cifra: "Solo el número." },
      { cifra: "Falta la cifra." },
      { pregunta: "Falta la pregunta." },
      { pregunta: "Esta pregunta ya tiene cifra." },
    ]);
  });
  it("mientras se escribe calla lo que falta y dice lo que está mal", () => {
    const r = leerFilasCifras([fila("p1", ""), fila("", "130")], false);
    expect(Object.values(r.errores)).toEqual([{ cifra: "De 0 a 100." }]);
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
    expect(validarBorrador(BORRADOR_VACIO, VARIABLES)).toEqual({ informe: null, errores: { cifras: {}, ediciones: {} }, valido: true });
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
      anteriorCifras: [fila("p1", "52"), fila("p2", "61")],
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
    expect(b.anteriorCifras.map((f) => [f.pregunta, f.cifra])).toEqual([["p1", "52.5"]]);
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
