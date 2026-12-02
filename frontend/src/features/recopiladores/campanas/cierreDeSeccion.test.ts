import { describe, expect, test } from "vitest";

import { normalizarCampana, seccionesCerradasDe } from "../../../api/materialCampanas";
import { etapasDeTarjeta } from "./TarjetaDeCampana";

describe("secciones cerradas de una campaña", () => {
  test("R manda un escalar o {} y se lee como lista", () => {
    expect(seccionesCerradasDe("origen")).toEqual(["origen"]);
    expect(seccionesCerradasDe({})).toEqual([]);
    expect(seccionesCerradasDe(["a", "a", "b"])).toEqual(["a", "b"]);
  });

  test("la tarjeta pinta el check de las secciones cerradas y deja las demás abiertas", () => {
    const c = normalizarCampana({ id: "aulas.principal", tipo: "aulas", name: "Aulas", secciones_cerradas: ["origen"] });
    expect(c?.secciones_cerradas).toEqual(["origen"]);
    const etapas = etapasDeTarjeta(c!).etapas;
    expect(etapas.find((e) => e.id === "origen")?.cerrada).toBe(true);
    expect(etapas.filter((e) => e.id !== "origen").every((e) => e.cerrada === false)).toBe(true);
  });

  test("sin el dato, queda sin dato y la tarjeta no pinta check", () => {
    const c = normalizarCampana({ id: "aulas.principal", tipo: "aulas", name: "Aulas" });
    expect(c?.secciones_cerradas).toBeUndefined();
    expect(etapasDeTarjeta(c!).etapas.every((e) => e.cerrada === null)).toBe(true);
  });
});
