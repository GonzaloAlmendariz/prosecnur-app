import { describe, expect, it } from "vitest";
import type { ScaleVar } from "../multiApiladasScale";
import {
  argsConBloques, bloqueParaLista, bloquesDe, conTipo, datosDeGrupo, esTituloDeFabrica, preguntasDeBloque, separarPorEscala, temasDe,
  temasDesdePreguntas, tipoDeBloque, type ContextoTipo,
} from "./modeloBloques";

const ctx = (extra: Partial<ContextoTipo> = {}): ContextoTipo => ({ base: "docentes", rotulo: (r) => `Enunciado ${r}`, ...extra });
const SEIS = ["p1", "p2", "p3", "p4", "p5", "p6"];
const escala = (ref: string): ScaleVar => ({ name: ref, scale_signature: ref.endsWith("sn") ? "sino" : "acuerdo5" });

describe("cambiar qué es cada barra no pierde preguntas", () => {
  it("de preguntas a grupo pasan las seis (antes quedaba una)", () => {
    const grupo = conTipo({ modo: "var", vars: SEIS }, "grupo", ctx());
    expect(preguntasDeBloque(grupo)).toEqual(SEIS);
    expect(grupo.modo).toBe("var_cruce");
  });
  it("vuelven las seis, y el grupo elegido se recuerda", () => {
    const grupo = { modo: "var_cruce", vars: SEIS, cruces: "sexo", titulos_grupo: { p2: "Trámites" } };
    const preguntas = conTipo(grupo, "pregunta", ctx());
    expect(preguntas).toMatchObject({ modo: "var", vars: SEIS, cruces: null });
    const otraVez = conTipo({ modo: "var", vars: ["p2", "p3"] }, "grupo", ctx({ previo: grupo }));
    expect(otraVez).toMatchObject({ vars: ["p2", "p3"], cruces: "sexo", titulos_grupo: { p2: "Trámites" } });
  });
  it("a públicos va un tema por pregunta, y la misma pregunta de dos bases queda en un tema", () => {
    const b = conTipo({ modo: "var", vars: ["docentes$p1", "estudiantes$p1", "docentes$p2"] }, "publico", ctx());
    expect(temasDe(b.vars, b.titulos_grupo).map((t) => t.vars)).toEqual([["docentes$p1", "estudiantes$p1"], ["docentes$p2"]]);
  });
  it("una pregunta sin base entra en la base activa: si no, ninguna línea de público la mostraría", () => {
    expect(temasDesdePreguntas(["p1"], "docentes", (r) => r)[0].vars).toEqual(["docentes$p1"]);
  });
  it("de públicos vuelve la lista que había, no la suma de los temas", () => {
    const publico = { modo: "var_cruce", vars: { tema_1: ["docentes$p1", "estudiantes$p9"] } };
    expect(preguntasDeBloque(conTipo(publico, "pregunta", ctx({ previo: { modo: "var", vars: ["docentes$p1"] } })))).toEqual(["docentes$p1"]);
    expect(preguntasDeBloque(conTipo(publico, "pregunta", ctx()))).toEqual(["docentes$p1", "estudiantes$p9"]);
  });
});

describe("un grupo se guarda en el modo que el motor espera", () => {
  it("con una pregunta es cruce (admite marcas de diferencias); con dos, var_cruce", () => {
    expect(datosDeGrupo(["p1"], "sexo")).toMatchObject({ modo: "cruce", var: "p1", vars: null, cruces: "sexo" });
    expect(datosDeGrupo(["p1", "p2"], "sexo")).toMatchObject({ modo: "var_cruce", vars: ["p1", "p2"], var: null, cruces: "sexo" });
  });
});

describe("bloques del gráfico", () => {
  it.each([
    [{ modo: "var", vars: ["p1"] }, "pregunta"], [{ modo: "cruce", var: "p1", cruces: "sexo" }, "grupo"],
    [{ modo: "var_cruce", vars: ["p1"], cruces: "sexo" }, "grupo"], [{ modo: "var_cruce", vars: { t: ["d$p1"] } }, "publico"],
  ])("%j es un solo bloque de tipo %s, y abrirlo y guardarlo no lo cambia", (args, tipo) => {
    const bloques = bloquesDe(args);
    expect(bloques).toHaveLength(1);
    expect(tipoDeBloque(bloques[0])).toBe(tipo);
    expect(argsConBloques(bloques)).toMatchObject(args);
  });
  it("un gráfico sin nada es un bloque vacío de preguntas", () => {
    expect(bloquesDe({})).toEqual([{ modo: "var", vars: [] }]);
  });
  it("sumar un bloque conserva los temas del primero y su Top Two Box, también el del estilo del informe", () => {
    const temas = { modo: "var_cruce", vars: { tema_1: ["docentes$p1", "estudiantes$p1"] }, titulos_grupo: { tema_1: "Trámites" } };
    const b = bloqueParaLista({ ...temas, top2box_labels: ["De acuerdo"] }, ["top2box"]);
    expect(b).toEqual({ ...temas, barra_extra: ["top2box"], top2box_labels: ["De acuerdo"] });
  });
  it("al quedar uno solo vuelve al modo simple con lo suyo", () => {
    const a = argsConBloques([{ modo: "var", vars: ["p1"], barra_extra: ["top2box"], top2box_labels: ["Sí"] }]);
    expect(a).toMatchObject({ modo: "var", vars: ["p1"], bloques: null, barra_extra: ["top2box"], top2box_labels: ["Sí"] });
  });
  it("si el que queda tiene título, sigue en lista: el modo simple no lo dibujaría", () => {
    expect(argsConBloques([{ modo: "var", vars: ["p1"], titulo: "Servicios" }])).toMatchObject({ modo: "multilista", bloques: [{ titulo: "Servicios" }] });
  });
});

describe("separar por escala", () => {
  it("un bloque por escala, en orden, y el título queda en el primero", () => {
    expect(separarPorEscala({ modo: "var", vars: ["a", "b_sn", "c"], titulo: "Servicios" }, escala))
      .toEqual([{ modo: "var", vars: ["a", "c"], titulo: "Servicios" }, { modo: "var", vars: ["b_sn"] }]);
  });
  it("por públicos parte los temas; un tema que mezcla escalas no se puede partir", () => {
    const partes = separarPorEscala({ modo: "var_cruce", vars: { t1: ["d$a", "e$a"], t2: ["d$b_sn"] } }, escala);
    expect(partes?.map((p) => Object.keys(p.vars as object))).toEqual([["t1"], ["t2"]]);
    expect(separarPorEscala({ modo: "var_cruce", vars: { t1: ["d$a", "e$b_sn"] } }, escala)).toBeNull();
  });
  it("con una sola escala o por grupos no ofrece nada", () => {
    expect(separarPorEscala({ modo: "var", vars: ["a", "c"] }, escala)).toBeNull();
    expect(separarPorEscala({ modo: "var_cruce", vars: ["a", "b_sn"], cruces: "sexo" }, escala)).toBeNull();
  });
});

it("el título de un tema se reconoce como escrito o de fábrica", () => {
  expect(esTituloDeFabrica("Tema 1", 0) && esTituloDeFabrica("  ", 1)).toBe(true);
  expect(esTituloDeFabrica("Tema 2", 0) || esTituloDeFabrica("Actividades culturales", 0)).toBe(false);
});
