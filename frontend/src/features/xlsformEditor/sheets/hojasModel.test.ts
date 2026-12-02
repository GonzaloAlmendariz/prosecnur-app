// Mata: la hoja activa que se pierde al recargar, un foco ajeno que deja la tabla sin hoja, y columnas fijas que no van
// pegadas a # (sticky con huecos se monta sobre las vecinas).
import { describe, expect, test } from "vitest";
import { columnaProtegida, columnasFijas, focoDeHoja, hojaDesdeFoco, ordenarConFijas } from "./hojasModel";

describe("hojasModel: dirección y columnas fijas", () => {
  test("la hoja viaja en el foco; survey no se escribe", () => {
    expect(hojaDesdeFoco("choices")).toBe("choices");
    expect(hojaDesdeFoco(null)).toBe("survey");
    expect(hojaDesdeFoco("p_edad")).toBe("survey");
    expect(focoDeHoja("survey")).toBeNull();
    expect(focoDeHoja("settings")).toBe("settings");
  });

  test("survey fija type y name; choices fija list_name y name", () => {
    expect(columnasFijas("survey", ["label", "name", "type"])).toEqual(["type", "name"]);
    expect(ordenarConFijas("survey", ["label", "type", "hint", "name"])).toEqual(["type", "name", "label", "hint"]);
    expect(ordenarConFijas("choices", ["list_name", "name", "label"])).toEqual(["list_name", "name", "label"]);
    expect(columnasFijas("settings", ["form_title"])).toEqual([]);
  });
});

describe("hojasModel: columnas que no se quitan", () => {
  test("se protegen los identificadores y el texto visible; una columna propia se puede quitar", () => {
    expect(columnaProtegida("survey", "type")).toBe(true);
    expect(columnaProtegida("survey", "name")).toBe(true);
    expect(columnaProtegida("survey", "label")).toBe(true);
    expect(columnaProtegida("choices", "list_name")).toBe(true);
    expect(columnaProtegida("survey", "uyuyuyu")).toBe(false);
    expect(columnaProtegida("survey", "relevant")).toBe(false);
    expect(columnaProtegida("settings", "label")).toBe(false);
  });
});
