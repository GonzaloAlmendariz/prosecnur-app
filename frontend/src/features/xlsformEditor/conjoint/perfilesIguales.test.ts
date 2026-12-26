// Mata: una cifra de pares iguales que no sale de la simulación, un par igual con "Evitar", un segundo perfil con un
// nivel que no corresponde a su condición, y un diseño con "Evitar" que al volver a abrirlo no se puede editar.
import { describe, expect, it } from "vitest";
import { calcularValores } from "../shell/simulador/calculosPrueba";
import { makeSheet } from "../parsing/sheetUtils";
import type { BuilderNode, XlsformEditorWorkbook } from "../types";
import { textoParesIguales } from "./DisenoPares";
import { textoVinetasRepetidas } from "./DisenoVinetas";
import { disenoInicial } from "./estadoPanelConjoint";
import { leerConjoint } from "./leerConjoint";
import { generarConjoint, parteDeParesIguales, variableNivel, type DisenoConjoint } from "./modeloConjoint";
import { repeticionDeVinetas, vinetasIniciales } from "./modeloVinetas";

const conCondicion: DisenoConjoint = {
  prefijo: "cj",
  tareas: 1,
  rotulosPerfil: ["A", "B"],
  pregunta: "¿Cuál prefiere?",
  atributos: [
    { clave: "motor", rotulo: "Motor", niveles: [{ codigo: "no", texto: "No", peso: 0.2 }, { codigo: "gas", texto: "Gas", peso: 0.3 }, { codigo: "elec", texto: "Eléctrico", peso: 0.5 }] },
    { clave: "potencia", rotulo: "Potencia", niveles: [{ codigo: "baja", texto: "Baja" }, { codigo: "alta", texto: "Alta" }], soloSi: { atributo: "motor", noEs: ["no"] } },
  ],
};

const nodos = (d: DisenoConjoint) => generarConjoint(d).survey.map((f, i) => ({
  ...f, rowIndex: i, kind: f.type === "calculate" ? "calculate" : "note", relevant: "",
  typeInfo: { raw: f.type, base: f.type.split(" ")[0], listName: "" },
})) as unknown as BuilderNode[];

function simular(d: DisenoConjoint, n: number) {
  const filas = nodos(d);
  let iguales = 0;
  const segundo: Record<string, number> = {};
  for (let s = 0; s < n; s += 1) {
    const v = calcularValores(filas, {}, s);
    if (d.atributos.every((a) => v[variableNivel(d, 1, "A", a.clave)] === v[variableNivel(d, 1, "B", a.clave)])) iguales += 1;
    for (const a of d.atributos) {
      const nivel = v[variableNivel(d, 1, "B", a.clave)]!;
      if (a.soloSi) expect(nivel === "NA").toBe(a.soloSi.noEs.includes(v[variableNivel(d, 1, "B", a.soloSi.atributo)]!));
      else expect(a.niveles.map((x) => x.codigo)).toContain(nivel);
      segundo[`${a.clave}=${nivel}`] = (segundo[`${a.clave}=${nivel}`] ?? 0) + 1;
    }
  }
  return { parte: iguales / n, segundo };
}

describe("perfiles iguales en un par", () => {
  it("la parte de pares iguales del diseño inicial es 1 de cada 6", () => {
    const d = disenoInicial("cj");
    expect(parteDeParesIguales(d.atributos)).toBeCloseTo(1 / 6, 10);
    expect(textoParesIguales(1 / 6, 5, false)).toContain("16.7 %");
    expect(textoParesIguales(1 / 6, 5, false)).toContain("59.8 % de las personas");
  });

  it("con pesos y condiciones, la cifra coincide con la simulación", () => {
    const parte = parteDeParesIguales(conCondicion.atributos);
    expect(parte).toBeCloseTo(0.04 + (0.09 + 0.25) / 2, 10);
    expect(Math.abs(simular(conCondicion, 4000).parte - parte)).toBeLessThan(0.025);
  }, 20_000);

  it("con Evitar ningún par sale igual y los niveles del segundo perfil siguen repartidos", () => {
    const inicial = { ...disenoInicial("cj"), tareas: 1, evitarIguales: true };
    const { parte, segundo } = simular(inicial, 3000);
    expect(parte).toBe(0);
    for (const c of ["1", "2", "3"]) expect(Math.abs(segundo[`edad=${c}`]! / 3000 - 1 / 3)).toBeLessThan(0.035);
    expect(simular({ ...conCondicion, evitarIguales: true }, 1500).parte).toBe(0);
  }, 30_000);

  it("un diseño con Evitar se vuelve a leer igual y se puede editar", () => {
    const d: DisenoConjoint = { ...disenoInicial("cj"), intro: undefined, evitarIguales: true };
    const { survey, choices } = generarConjoint(d);
    const columnas = ["type", "name", "label", "calculation", "appearance", "required"] as const;
    const hoja = makeSheet("survey", [...columnas]);
    hoja.rows = survey.map((f) => columnas.map((c) => f[c]));
    const lectura = leerConjoint({ survey: hoja, choices: makeSheet("choices", []), settings: makeSheet("settings", []) } as XlsformEditorWorkbook);
    expect(choices).toHaveLength(2);
    expect(lectura?.motivo).toBeNull();
    expect(lectura?.diseno.evitarIguales).toBe(true);
    expect(lectura?.diseno.atributos).toEqual(d.atributos);
  });

  it("sin Evitar, el experimento se escribe como antes", () => {
    expect(generarConjoint(disenoInicial("cj")).survey.some((f) => /_0$|_igual$|_cambia_r$/.test(f.name))).toBe(false);
  });
});

describe("viñetas repetidas", () => {
  it("el diseño inicial: 4 combinaciones, 4 viñetas, 90.6 % de las personas", () => {
    const d = vinetasIniciales("vi");
    expect(repeticionDeVinetas(d).combinaciones).toBe(4);
    expect(textoVinetasRepetidas(d)).toContain("90.6 % de las personas");
    expect(textoVinetasRepetidas({ ...d, vinetas: 5 })).toContain("Las combinaciones no alcanzan");
  });

  it("un atributo que no aplica no suma combinaciones", () => {
    // Sin motor hay una sola; con cada uno de los otros dos, dos potencias.
    expect(repeticionDeVinetas({ vinetas: 2, atributos: conCondicion.atributos }).combinaciones).toBe(5);
    expect(repeticionDeVinetas({ vinetas: 2, atributos: conCondicion.atributos }).parteConRepetidas).toBeCloseTo(parteDeParesIguales(conCondicion.atributos), 10);
  });
});
