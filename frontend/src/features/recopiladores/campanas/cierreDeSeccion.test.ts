import { describe, expect, test } from "vitest";

import { normalizarCampana, seccionesCerradasDe } from "../../../api/materialCampanas";
import { clavesQueCierran } from "./etapasDeMaterial";
import { etapasDeTarjeta } from "./TarjetaDeCampana";

describe("secciones cerradas de una campaña", () => {
  test("R manda un escalar o {} y se lee como lista", () => {
    expect(seccionesCerradasDe("origen")).toEqual(["origen"]);
    expect(seccionesCerradasDe({})).toEqual([]);
    expect(seccionesCerradasDe(["a", "a", "b"])).toEqual(["a", "b"]);
  });

  test("la tarjeta pinta el check de las etapas cerradas y deja las demás abiertas", () => {
    const c = normalizarCampana({ id: "aulas.principal", tipo: "aulas", name: "Aulas", secciones_cerradas: ["revision"] });
    expect(c?.secciones_cerradas).toEqual(["revision"]);
    const etapas = etapasDeTarjeta(c!).etapas;
    expect(etapas.map((e) => e.id)).toEqual(["preparacion", "revision", "salida", "seguimiento", "cierre"]);
    expect(etapas.find((e) => e.id === "revision")?.cerrada).toBe(true);
    expect(etapas.filter((e) => e.id !== "revision").every((e) => e.cerrada === false)).toBe(true);
  });

  test("las secciones cerradas antes del ADR 0161 cierran la etapa si la componían enteras", () => {
    const cerradas = (secciones_cerradas: string[]) => {
      const c = normalizarCampana({ id: "aulas.principal", tipo: "aulas", name: "Aulas", secciones_cerradas });
      return etapasDeTarjeta(c!).etapas.filter((e) => e.cerrada).map((e) => e.id);
    };
    // Preparación eran Origen, Accesos y Material: con una sola no basta.
    expect(cerradas(["origen"])).toEqual([]);
    expect(cerradas(["origen", "accesos", "material"])).toEqual(["preparacion"]);
    // Entrega cerraba Plantillas y el traspaso: con Revisión (Paquetes) cierra Salida a campo, y sola, el Cierre.
    expect(cerradas(["entrega"])).toEqual(["cierre"]);
    expect(cerradas(["revision", "entrega"])).toEqual(["revision", "salida", "cierre"]);
    // Las claves nuevas se leen tal cual.
    expect(cerradas(["salida"])).toEqual(["salida"]);
  });

  test("reabrir una etapa quita su clave y las de antes que la cerraban", () => {
    const c = normalizarCampana({ id: "telefonica.principal", tipo: "telefonica", name: "Barrido", secciones_cerradas: ["origen", "material", "supervision", "cierre"] })!;
    expect(clavesQueCierran(c, "preparacion")).toEqual(["origen", "material"]);
    expect(clavesQueCierran(c, "seguimiento")).toEqual(["supervision"]);
    expect(clavesQueCierran(c, "cierre")).toEqual(["cierre"]);
  });

  test("sin el dato, queda sin dato y la tarjeta no pinta check", () => {
    const c = normalizarCampana({ id: "aulas.principal", tipo: "aulas", name: "Aulas" });
    expect(c?.secciones_cerradas).toBeUndefined();
    expect(etapasDeTarjeta(c!).etapas.every((e) => e.cerrada === null)).toBe(true);
  });
});
