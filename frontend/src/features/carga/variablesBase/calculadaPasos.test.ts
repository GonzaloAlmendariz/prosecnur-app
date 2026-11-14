// C-02: el motivo de "Guardar y calcular" deshabilitado y los pasos del panel.
import { describe, expect, it } from "vitest";
import { PANELES_CARGA, PANEL_ANEXAR_COLUMNAS, PANEL_CALCULADA } from "../panelesCarga";
import { revisarCalculada, rotuloDePreguntas } from "./calculadaPasos";
import { borradorCalculadaDesde, reducirCalculada, type AccionCalculada, type BorradorCalculada } from "./variablesBaseModel";

const con = (...acciones: AccionCalculada[]): BorradorCalculada =>
  acciones.reduce(reducirCalculada, borradorCalculadaDesde(null));

describe("pasos de la calculada", () => {
  it("sin nada elegido no se puede guardar y el motivo es el del paso de preguntas", () => {
    const r = revisarCalculada(con(), ["P1", "P2"]);
    expect(r.motivo).toBe("Elige al menos una pregunta.");
    expect(r.pasos).toEqual({ regla: "hecho", preguntas: "actual", nombre: "pendiente" });
    expect(r.deNombre).toContain("Falta el nombre de la variable.");
  });

  it("con preguntas y códigos, el motivo pasa al nombre", () => {
    const b = con(
      { tipo: "alguna", accion: { tipo: "agregar", base: "", variable: "P1" } },
      { tipo: "alguna", accion: { tipo: "codigos", base: "", valor: "1" } },
    );
    const r = revisarCalculada(b, ["P1", "P2"]);
    expect(r.deRegla).toEqual([]);
    expect(r.motivo).toBe("Falta el nombre de la variable.");
    expect(r.pasos).toEqual({ regla: "hecho", preguntas: "hecho", nombre: "actual" });
  });

  it("completa, no hay motivo y los tres pasos están hechos", () => {
    const b = con(
      { tipo: "alguna", accion: { tipo: "agregar", base: "", variable: "P1" } },
      { tipo: "alguna", accion: { tipo: "codigos", base: "", valor: "1" } },
      { tipo: "etiqueta", valor: "Usó algún servicio" },
    );
    const r = revisarCalculada(b, ["P1", "P2"]);
    expect(r.motivo).toBeNull();
    expect(r.pasos).toEqual({ regla: "hecho", preguntas: "hecho", nombre: "hecho" });
  });

  it("un nombre que ya existe es del paso de nombre, no de la regla", () => {
    const b = con(
      { tipo: "alguna", accion: { tipo: "agregar", base: "", variable: "P1" } },
      { tipo: "alguna", accion: { tipo: "codigos", base: "", valor: "1" } },
      { tipo: "etiqueta", valor: "P2" },
    );
    const r = revisarCalculada(b, ["P1", "P2"]);
    expect(r.deRegla).toEqual([]);
    expect(r.motivo).toBe('"p2" ya existe en la base.');
  });

  it("la fórmula sin escribir pide la fórmula", () => {
    const r = revisarCalculada(con({ tipo: "regla", valor: "formula" }), ["P8"]);
    expect(r.motivo).toBe("Escribe la fórmula.");
    expect(rotuloDePreguntas("formula")).toBe("Fórmula");
    expect(rotuloDePreguntas("recodificar")).toBe("Pregunta y escala");
  });
});

describe("paneles de Variables", () => {
  it("calculada y anexar-columnas son sideovers declarados en Carga", () => {
    expect(PANEL_CALCULADA).toMatchObject({ id: "calculada", clase: "sideover" });
    expect(PANEL_ANEXAR_COLUMNAS).toMatchObject({ id: "anexar-columnas", clase: "sideover", label: "Anexar columnas" });
    expect(PANELES_CARGA).toContain(PANEL_CALCULADA);
    expect(PANELES_CARGA).toContain(PANEL_ANEXAR_COLUMNAS);
  });
});
