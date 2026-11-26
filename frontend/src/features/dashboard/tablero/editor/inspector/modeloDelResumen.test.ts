import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { bateriaDeLaBase, conPreguntaDeLaBateria, consultaConBateriaDeBase, consultaConNiveles, consultaConSeries, conSerie, seriesOfrecidas } from "./modeloDelResumen";

describe("series de la línea por nivel", () => {
  it("ofrece primero las agrupaciones y después las opciones", () => {
    const s = seriesOfrecidas({ opciones: [{ codigo: "1", etiqueta: "Sí" }, { codigo: "2", etiqueta: "" }] }, [{ id: "g1", etiqueta: "Alto", codigos: ["1"] }]);
    expect(s.map((x) => [x.valor, x.rotulo, x.tipo])).toEqual([["g1", "Alto", "agrupacion"], ["1", "Sí", "opcion"], ["2", "2", "opcion"]]);
  });

  it("admite hasta tres y se puede quedar sin ninguna", () => {
    expect(conSerie(["a", "b", "c"], "d", true)).toEqual(["a", "b", "c"]);
    expect(conSerie(["a", "b"], "c", true)).toEqual(["a", "b", "c"]);
    expect(conSerie(["a"], "a", false)).toEqual([]);
  });

  it("cambia los niveles o las series sin tocar lo demás", () => {
    const c = bloqueDePrueba("lineas", { medida: "cruce", variables: ["A1"], cruce: "curso", lineas_nivel: { series: ["a"] } }).consulta;
    if (!c) throw new Error("sin consulta");
    expect(consultaConNiveles(c, "ciclo")).toMatchObject({ cruce: "ciclo", lineas_nivel: { series: ["a"] } });
    expect(consultaConSeries(c, [])).toMatchObject({ cruce: "curso", lineas_nivel: { series: [] } });
  });
});

describe("batería de cada base del panorama", () => {
  const c = bloqueDePrueba("escala", {
    medida: "frecuencia",
    variables: [],
    panorama: { referencia: 60 },
    comparar_bases: [{ base_datos: "b1", variable: "A1", variables: ["A1", "A2"] }, { base_datos: "b2", variable: "B1" }],
  }).consulta;
  if (!c) throw new Error("sin consulta");

  it("la primera pregunta va siempre al frente y no se quita", () => {
    expect(bateriaDeLaBase({ base_datos: "b2", variable: "B1" })).toEqual(["B1"]);
    expect(bateriaDeLaBase({ base_datos: "b1", variable: "A1", variables: ["A2", "A1"] })).toEqual(["A1", "A2"]);
    expect(conPreguntaDeLaBateria(["A1", "A2", "A3"], "A1", false)).toEqual(["A1", "A2", "A3"]);
  });

  it("no baja de 2 ni pasa de 12", () => {
    expect(conPreguntaDeLaBateria(["A1", "A2"], "A2", false)).toEqual(["A1", "A2"]);
    expect(conPreguntaDeLaBateria(["A1", "A2", "A3"], "A3", false)).toEqual(["A1", "A2"]);
    const doce = Array.from({ length: 12 }, (_, i) => `A${i + 1}`);
    expect(conPreguntaDeLaBateria(doce, "Z", true)).toEqual(doce);
  });

  it("escribe solo la base elegida", () => {
    const n = consultaConBateriaDeBase(c, "b2", ["B1", "B2"]);
    expect(n.comparar_bases).toEqual([{ base_datos: "b1", variable: "A1", variables: ["A1", "A2"] }, { base_datos: "b2", variable: "B1", variables: ["B1", "B2"] }]);
  });
});
