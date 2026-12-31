import { describe, expect, it } from "vitest";

import { normalizarMaterialPorEncuestador } from "../../../api/materialPorEncuestador";
import { causaDelCambio, conCambios, resumenDelReparto, rotuloDeGenerar } from "./modeloPorEncuestador";

const leido = normalizarMaterialPorEncuestador({
  kind: "ump", stale: false, equipo: 3, titulares: 4, sin_encuestador: 1, opciones: { piezas: ["relacion", "ruteo"], con_reemplazos: true, doble_cara: false },
  personas: [
    { codigo: "P1", nombre: "Ana", titulares: 2, reemplazos: 1, encuestas: 16, distritos: ["LIMA"], umps: ["UMP 1", "UMP 2"], estado: "cambio", generado_en: "2026-12-25T15:00:00Z", entran: ["UMP 2"], salen: ["UMP 7"] },
    { codigo: "P2", nombre: "Luis", titulares: 1, reemplazos: 0, encuestas: 8, distritos: "LIMA", umps: "UMP 3", estado: "al_dia", generado_en: "2026-12-25T15:00:00Z", entran: [], salen: [] },
    { codigo: "P3", nombre: "Eva", titulares: 0, reemplazos: 0, encuestas: 0, distritos: [], umps: [], estado: "cambio", generado_en: "2026-12-25T15:00:00Z", entran: [], salen: ["UMP 4"] },
  ],
});

describe("material por encuestador", () => {
  it("cuenta el material al día sobre quienes tienen algo asignado", () => {
    expect(resumenDelReparto(leido)).toEqual({ personas: 2, alDia: 1, cambio: 2, sinGenerar: 0 });
    expect(leido.personas[1].distritos).toEqual(["LIMA"]);
  });
  it("dice qué cambió", () => {
    expect(leido.personas.map(causaDelCambio)).toEqual(["Entra UMP 2, sale UMP 7", "", "Sale UMP 4"]);
    expect(causaDelCambio({ ...leido.personas[0], entran: [], salen: [] })).toBe("Otros datos impresos");
    expect(causaDelCambio({ ...leido.personas[0], entran: ["UMP 1", "R 1"], salen: [] })).toBe("Entran 2");
  });
  it("los cambios incluyen a quien se quedó sin UMP: tiene material por devolver", () => {
    expect(conCambios(leido.personas, [])).toEqual(["P1", "P3"]);
    expect(conCambios(leido.personas, ["P1", "P2"])).toEqual(["P1"]);
  });
  it("el botón nombra a cuántas personas", () => {
    expect([rotuloDeGenerar(0, 14), rotuloDeGenerar(3, 14), rotuloDeGenerar(1, 14), rotuloDeGenerar(0, 1)]).toEqual([
      "Generar PDF de las 14 personas", "Generar PDF de 3 personas", "Generar PDF de 1 persona", "Generar PDF de 1 persona",
    ]);
  });
});
