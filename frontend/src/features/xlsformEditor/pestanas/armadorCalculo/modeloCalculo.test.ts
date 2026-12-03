// Mata: una fórmula que no evalúa lo que la frase dice, un sorteo con varios once(random()) que sortean distinto,
// pesos que no suman 100 aceptados y un literal con apóstrofo que rompe la fórmula. El oráculo es el evaluador de Probar.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { calcularValores } from "../../shell/simulador/calculosPrueba";
import { claveInstancia, contextoDePrueba } from "../../shell/simulador/repeticionesPrueba";
import { evaluarCalculo } from "../../logic/probarCalculo";
import type { BuilderNode } from "../../types";
import { aFormula, deFormula, faltantes, filasAuxiliares, intencionVacia, literalDe, type Intencion } from "./modeloCalculo";

const evaluar = (f: string | null, r: Record<string, string>) => {
  const res = evaluarCalculo(f ?? "", r);
  return res.estado === "ok" ? res.valor : "(no evaluable)";
};

describe("armador de cálculos por intención", () => {
  it("un valor según respuestas", () => {
    const i: Intencion = {
      tipo: "segun",
      casos: [
        { pregunta: "edad", operador: "<", valor: "18", resultado: "menor" },
        { pregunta: "medios", operador: "marcó", valor: "radio", resultado: "oye radio" },
      ],
      siNo: "otro",
    };
    const f = aFormula(i);
    expect(f).toBe("if(${edad} < 18, 'menor', if(selected(${medios}, 'radio'), 'oye radio', 'otro'))");
    expect(evaluar(f, { edad: "15", medios: "" })).toBe("menor");
    expect(evaluar(f, { edad: "30", medios: "tv radio" })).toBe("oye radio");
    expect(evaluar(f, { edad: "30", medios: "tv" })).toBe("otro");
  });

  it("una cuenta con números y un promedio", () => {
    expect(evaluar(aFormula({ tipo: "operar", operacion: "sumar", preguntas: ["a", "b"], constante: "1" }), { a: "2", b: "3" })).toBe("6");
    expect(evaluar(aFormula({ tipo: "operar", operacion: "promedio", preguntas: ["a", "b"], constante: "" }), { a: "2", b: "4" })).toBe("3");
  });

  it("cuántas opciones marcó y unir textos", () => {
    expect(evaluar(aFormula({ tipo: "contar", pregunta: "m" }), { m: "a b c" })).toBe("3");
    expect(evaluar(aFormula({ tipo: "unir", partes: [{ tipo: "texto", valor: "Hola " }, { tipo: "pregunta", valor: "nom" }] }), { nom: "Ana" })).toBe("Hola Ana");
  });

  it("un sorteo lee UN número al azar guardado aparte y respeta los pesos", () => {
    const i: Intencion = { tipo: "sortear", azar: "s_azar", valores: [{ valor: "A", peso: "20" }, { valor: "B", peso: "80" }] };
    const f = aFormula(i)!;
    expect(f).not.toContain("random");
    const filas = filasAuxiliares(i);
    expect(filas).toEqual([{ name: "s_azar", calculation: "once(random())" }]);
    const nodos = [...filas, { name: "s", calculation: f }].map((x, k) => ({ ...x, kind: "calculate", rowIndex: k }) as unknown as BuilderNode);
    let a = 0;
    for (let semilla = 0; semilla < 2000; semilla += 1) if (calcularValores(nodos, {}, semilla).s === "A") a += 1;
    expect(a / 2000).toBeGreaterThan(0.17);
    expect(a / 2000).toBeLessThan(0.23);
  });

  it("lo que falta se dice y no hay fórmula", () => {
    expect(aFormula(intencionVacia("segun"))).toBeNull();
    expect(faltantes({ tipo: "sortear", azar: "z", valores: [{ valor: "A", peso: "30" }, { valor: "B", peso: "30" }] })[0]).toMatch(/sumar 100/);
    expect(faltantes(intencionVacia("sortear")).join(" ")).toMatch(/número al azar/);
  });

  it("los literales no rompen la fórmula", () => {
    expect(literalDe("12")).toBe("12");
    expect(literalDe("l'atelier")).toBe(`"l'atelier"`);
  });

  it("un código de opción va entre comillas aunque sea un número", () => {
    const base = { tipo: "segun" as const, siNo: "otro" };
    expect(aFormula({ ...base, casos: [{ pregunta: "medios", operador: "marcó", valor: "1", resultado: "tv" }] }))
      .toBe("if(selected(${medios}, '1'), 'tv', 'otro')");
    expect(aFormula({ ...base, casos: [{ pregunta: "sexo", operador: "=", valor: "2", resultado: "m", codigo: true }] }))
      .toBe("if(${sexo} = '2', 'm', 'otro')");
    expect(aFormula({ ...base, casos: [{ pregunta: "edad", operador: "<", valor: "18", resultado: "menor" }] }))
      .toBe("if(${edad} < 18, 'menor', 'otro')");
  });
});

describe("de la fórmula a la intención", () => {
  const ida: Intencion[] = [
    { tipo: "segun", casos: [{ pregunta: "edad", operador: "<", valor: "18", resultado: "menor" }], siNo: "adulto" },
    { tipo: "segun", casos: [{ pregunta: "medios", operador: "marcó", valor: "1", resultado: "tv" }, { pregunta: "sexo", operador: "=", valor: "2", resultado: "m", codigo: true }], siNo: "otro" },
    { tipo: "operar", operacion: "sumar", preguntas: ["hijos", "hijas"], constante: "" },
    { tipo: "operar", operacion: "promedio", preguntas: ["a", "b", "c"], constante: "" },
    { tipo: "operar", operacion: "multiplicar", preguntas: ["horas"], constante: "60" },
    { tipo: "contar", pregunta: "medios" },
    { tipo: "sortear", azar: "az", valores: [{ valor: "A", peso: "" }, { valor: "B", peso: "" }, { valor: "C", peso: "" }] },
    { tipo: "sortear", azar: "az", valores: [{ valor: "A", peso: "30" }, { valor: "B", peso: "70" }] },
    { tipo: "unir", partes: [{ tipo: "texto", valor: "Hola " }, { tipo: "pregunta", valor: "nombre" }] },
    { tipo: "tiempo", fecha: "nac", unidad: "años" },
    { tipo: "tiempo", fecha: "visita", unidad: "días" },
  ];
  it("cada intención armada se lee de vuelta igual", () => {
    for (const i of ida) expect(deFormula(aFormula(i)!)).toEqual(i);
  });
  it("lee las fórmulas reales del conjoint", () => {
    expect(deFormula("if(int(${cj_t1A_edad_r} * 3) = 0, '1', if(int(${cj_t1A_edad_r} * 3) = 1, '2', '3'))")?.tipo).toBe("sortear");
    expect(deFormula("if(${cj_t1A_edad} = 1, '35 años', if(${cj_t1A_edad} = 2, '50 años', '65 años'))")?.tipo).toBe("segun");
  });
  it("lo que no sabe reescribir idéntico queda para la edición a mano", () => {
    expect(deFormula("once(random())")).toBeNull();
    expect(deFormula("int((today() - ${nac}) div 365)")).toBeNull();
    // Y y O mezclados en un caso no se arman con una sola unión: se editan a mano.
    expect(deFormula("if(${a} = 1 and (${b} = 2 or ${c} = 3), 'x', 'y')")).toBeNull();
    expect(deFormula("${a} + ${b} * 2")).toBeNull();
  });
});

describe("tiempo desde una fecha", () => {
  it("escribe las fórmulas que el motor lee como años cumplidos o días", () => {
    expect(aFormula({ tipo: "tiempo", fecha: "nac", unidad: "años" })).toBe("int((today() - ${nac}) div 365.25)");
    expect(aFormula({ tipo: "tiempo", fecha: "visita", unidad: "días" })).toBe("today() - ${visita}");
    expect(faltantes({ tipo: "tiempo", fecha: "", unidad: "años" })).toEqual(["Falta la pregunta de fecha."]);
  });
});

describe("dividir y redondear (mejora 6 del contraste con el manual, 2026-12-01)", () => {
  it("escribe div y round, y vuelve a la misma intención", async () => {
    const { aFormula, deFormula } = await import("./modeloCalculo");
    const dividir = { tipo: "operar" as const, operacion: "dividir" as const, preguntas: ["gasto", "personas"], constante: "" };
    expect(aFormula(dividir)).toBe("${gasto} div ${personas}");
    const redondeado = { ...dividir, decimales: "2" };
    expect(aFormula(redondeado)).toBe("round(${gasto} div ${personas}, 2)");
    expect(deFormula("round(${gasto} div ${personas}, 2)")).toEqual(redondeado);
    expect(deFormula("${gasto} div ${personas}")).toEqual(dividir);
    expect(deFormula("round((${a} + ${b}) div 2, 1)")).toEqual({ tipo: "operar", operacion: "promedio", preguntas: ["a", "b"], constante: "", decimales: "1" });
  });
});

describe("Y/O dentro de un caso (mejora 6, 2026-12-01)", () => {
  it("escribe las condiciones unidas y vuelve a leerlas", async () => {
    const { aFormula, deFormula } = await import("./modeloCalculo");
    const i = {
      tipo: "segun" as const,
      casos: [{ pregunta: "edad", operador: ">=" as const, valor: "18", resultado: "adulto", mas: [{ pregunta: "sexo", operador: "=" as const, valor: "2", codigo: true }], union: "and" as const }],
      siNo: "otro",
    };
    expect(aFormula(i)).toBe("if(${edad} >= 18 and ${sexo} = '2', 'adulto', 'otro')");
    expect(deFormula("if(${edad} >= 18 and ${sexo} = '2', 'adulto', 'otro')")).toEqual(i);
  });
});

describe("dato de una tabla adjunta (pulldata, 2026-12-01)", () => {
  it("escribe pulldata sin .csv y lo vuelve a leer", async () => {
    const { aFormula, deFormula, faltantes } = await import("./modeloCalculo");
    const i = { tipo: "tabla" as const, archivo: "padron.csv", columna: "sede", clave: "dni", pregunta: "dni" };
    expect(aFormula(i)).toBe("pulldata('padron', 'sede', 'dni', ${dni})");
    expect(deFormula("pulldata('padron', 'sede', 'dni', ${dni})")).toEqual({ ...i, archivo: "padron" });
    expect(faltantes({ ...i, columna: "" })).toEqual(["Falta la columna que se trae."]);
  });
  it("lee las columnas de la cabecera de un CSV", async () => {
    const { columnasDeCsv } = await import("./ArmadorCalculo");
    expect(columnasDeCsv('﻿"dni";sede;nombre\n1;Lima;Ana')).toEqual(["dni", "sede", "nombre"]);
    expect(columnasDeCsv("dni,sede\n1,Lima")).toEqual(["dni", "sede"]);
  });
});

// Mata: los datos de una repetición (sum, max, min, count, indexed-repeat, position) que solo se podían escribir a mano,
// y una fórmula de ese tipo que el armador no vuelve a abrir. El oráculo es el contexto de Probar formulario.
describe("dato de una repetición (2026-12-03)", () => {
  const rep = (medida: "suma" | "promedio" | "maximo" | "minimo" | "vueltas" | "vuelta" | "posicion", extra: Partial<Extract<Intencion, { tipo: "repeticion" }>> = {}): Intencion => ({
    tipo: "repeticion",
    medida,
    pregunta: "edad",
    repeticion: "miembros",
    vuelta: "1",
    ...extra,
  });

  it("escribe cada medida y la vuelve a leer", () => {
    const casos: [Intencion, string][] = [
      [rep("suma"), "sum(${edad})"],
      [rep("promedio"), "sum(${edad}) div count(${miembros})"],
      [rep("maximo"), "max(${edad})"],
      [rep("minimo"), "min(${edad})"],
      [rep("vueltas", { pregunta: "" }), "count(${miembros})"],
      [rep("vuelta"), "indexed-repeat(${edad}, ${miembros}, 1)"],
      [rep("posicion", { pregunta: "", repeticion: "" }), "position(..)"],
    ];
    for (const [i, f] of casos) {
      expect(aFormula(i)).toBe(f);
      const leida = deFormula(f);
      expect(leida && aFormula(leida)).toBe(f);
    }
    expect(deFormula("indexed-repeat(${edad}, ${miembros}, 2)")).toEqual(rep("vuelta", { vuelta: "2" }));
  });

  it("dice lo que falta", () => {
    expect(faltantes(rep("suma", { pregunta: "" }))).toEqual(["Falta la pregunta de la repetición."]);
    expect(faltantes(rep("vueltas", { repeticion: "" }))).toEqual(["Falta la repetición."]);
    expect(faltantes(rep("vuelta", { vuelta: "0" }))).toEqual(["El número de vuelta es un entero desde 1."]);
    expect(faltantes(rep("promedio", { repeticion: "" }))).toEqual(["La pregunta no está dentro de una repetición."]);
    expect(faltantes(rep("posicion", { pregunta: "", repeticion: "" }))).toEqual([]);
  });

  it("en Probar formulario: la edad del primer miembro, la suma, el promedio y el número de vuelta", () => {
    const survey = {
      columns: ["type", "name", "label", "calculation"],
      rows: [
        ["begin_repeat", "miembros", "Miembro", ""],
        ["integer", "edad", "Edad", ""],
        ["calculate", "n_vuelta", "", aFormula(rep("posicion"))!],
        ["end_repeat", "", "", ""],
        ["calculate", "edad_primero", "", aFormula(rep("vuelta"))!],
        ["calculate", "edad_total", "", aFormula(rep("suma"))!],
        ["calculate", "edad_promedio", "", aFormula(rep("promedio"))!],
        ["calculate", "edad_max", "", aFormula(rep("maximo"))!],
        ["calculate", "n_miembros", "", aFormula(rep("vueltas"))!],
      ],
    };
    const estructura = parseBuilderStructure(survey);
    const id = [...estructura.sections.values()].find((s) => s.kind === "repeat")!.id;
    const respuestas = { [claveInstancia("edad", 1)]: "40", [claveInstancia("edad", 2)]: "12", [claveInstancia("edad", 3)]: "8" };
    const ctx = contextoDePrueba(estructura, respuestas, 1, () => undefined, { [id]: 3 }, calcularValores);
    expect(ctx.valores.edad_primero).toBe("40");
    expect(ctx.valores.edad_total).toBe("60");
    expect(ctx.valores.edad_promedio).toBe("20");
    expect(ctx.valores.edad_max).toBe("40");
    expect(ctx.valores.n_miembros).toBe("3");
    expect(ctx.valores[claveInstancia("n_vuelta", 2)]).toBe("2");
  });
});
