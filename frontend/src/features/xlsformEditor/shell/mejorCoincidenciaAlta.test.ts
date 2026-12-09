import { describe, expect, test } from "vitest";
import type { AddMenuItem } from "../types";
import { mejorCoincidenciaAlta } from "./AddElementMenu";

const pieza = (key: string, label: string, hint = ""): AddMenuItem => ({ key, label, hint, action: () => undefined } as AddMenuItem);

describe("mejorCoincidenciaAlta", () => {
  const items = [
    pieza("bloque:por_persona", "Preguntas por cada persona del listado", "Abre una sección por persona"),
    pieza("begin_group", "Sección"),
    pieza("end_group", "Cerrar sección"),
  ];
  test("el nombre igual gana a la descripción que lo menciona", () => {
    expect(mejorCoincidenciaAlta(items, "seccion")).toBe("begin_group");
  });
  test("el nombre que empieza así gana al que lo contiene", () => {
    expect(mejorCoincidenciaAlta(items, "secc")).toBe("begin_group");
    expect(mejorCoincidenciaAlta(items, "cerrar")).toBe("end_group");
  });
  test("sin calce en el nombre, la primera de la lista", () => {
    expect(mejorCoincidenciaAlta(items, "abre")).toBe("bloque:por_persona");
    expect(mejorCoincidenciaAlta([], "x")).toBeNull();
  });
});
