import { describe, expect, it } from "vitest";
import type { VariableDeFuente } from "../../modelo/tipos";
import { SIN_SECCION, gruposDeBloques, gruposDePreguntas, totalDePreguntas } from "./modeloBiblioteca";

const v = (variable: string, etiqueta: string, raiz: string | null, tipo: VariableDeFuente["tipo"] = "unica"): VariableDeFuente => ({
  variable,
  etiqueta,
  tipo,
  opciones: [],
  sirve_como_corte: false,
  categorias: [],
  seccion: null,
  seccion_raiz: raiz ? { id: raiz, etiqueta: raiz === "g1" ? "Datos generales" : "Actitudes centrales" } : null,
  lista: null,
  ordinal: null,
  contexto: null,
  bateria: 1,
});
const fuente = [
  v("M5", "¿En qué distrito vive actualmente?", "g1"),
  v("A1", "La mayoría de las personas refugiadas suelen huir", "g2", "escala"),
  v("E2", "¿Cuál es su sexo?", "g1"),
  v("nota", "Observaciones", null),
  v("oculta", "Pregunta excluida", "g1"),
];
const tablero = { excluidas: ["oculta"], rotulos: {} };

describe("biblioteca de preguntas", () => {
  it("agrupa por sección del cuestionario, en orden, con las sueltas al final y sin las excluidas", () => {
    const g = gruposDePreguntas(fuente, tablero, "");
    expect(g.map((x) => x.seccion)).toEqual(["Datos generales", "Actitudes centrales", SIN_SECCION]);
    expect(g[0].preguntas.map((p) => p.variable)).toEqual(["M5", "E2"]);
    expect(totalDePreguntas(fuente, tablero.excluidas)).toBe(4);
  });

  it("busca sin tildes en el enunciado, la sección y el tipo", () => {
    expect(gruposDePreguntas(fuente, tablero, "DISTRITO")[0].preguntas.map((p) => p.variable)).toEqual(["M5"]);
    expect(gruposDePreguntas(fuente, tablero, "actitudes").flatMap((x) => x.preguntas.map((p) => p.variable))).toEqual(["A1"]);
    expect(gruposDePreguntas(fuente, tablero, "escala").flatMap((x) => x.preguntas.map((p) => p.variable))).toEqual(["A1"]);
    expect(gruposDePreguntas(fuente, tablero, "excluida")).toEqual([]);
  });
});

describe("biblioteca de bloques", () => {
  it("solo los tipos con vista, por familia; sin territorio no hay mapas", () => {
    const conVista = (t: string) => ["cifra", "barras", "dona", "tabla", "mapa_cobertura"].includes(t);
    const g = gruposDeBloques(false, conVista, "");
    expect(g.map((x) => x.familia)).toEqual(["Cifras", "Distribuciones", "Datos"]);
    expect(gruposDeBloques(true, conVista, "").some((x) => x.familia === "Territorio")).toBe(true);
    expect(gruposDeBloques(false, conVista, "dona").flatMap((x) => x.tipos.map((t) => t.tipo))).toEqual(["dona"]);
  });
});
