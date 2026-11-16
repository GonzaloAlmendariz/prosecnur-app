/**
 * Z24 punto 7 (ADR 0149 §8): Control › Recorrido pasa a ser el GPS de la jornada. El trazo se dibuja dentro de cada
 * `recorrido_grupo` (la UMP que reportó la encuesta) y nunca une dos grupos; el punto cuya UMP no calza lleva su motivo
 * en llano. Sin la marca del motor se agrupa por manzana, así tampoco cruza de una manzana a otra.
 */
import { describe, expect, it } from "vitest";
import { grupoDeFormulario, marcasDeGps, tramosPorGrupo } from "./recorridoModel";

const f = (id: string, orden: number, idManzana: string) => ({ id, orden, idManzana, ump: "" });

describe("GPS de la jornada", () => {
  const marcas = marcasDeGps([
    { response_id: "a", recorrido_grupo: "U1", ump_no_calza: false, ump_no_calza_motivo: "" },
    { response_id: "b", recorrido_grupo: "U2", ump_no_calza: true, ump_no_calza_motivo: "gps_en_otra_ump" },
    { response_id: "c", recorrido_grupo: "U1", ump_no_calza: false },
    { response_id: "d", recorrido_grupo: "U2", ump_no_calza: true, ump_no_calza_motivo: "ump_reportada_fuera_de_muestra" },
    { response_id: "e" },
    null,
  ]);

  it("lee el grupo y el motivo en llano de la capa del motor", () => {
    expect(marcas.get("b")).toEqual({ grupo: "U2", noCalza: true, motivo: "El GPS cae en otra UMP" });
    expect(marcas.get("d")?.motivo).toBe("La UMP reportada no está en la muestra");
    expect(marcas.has("e")).toBe(false);
  });

  it("el trazo une los formularios de una UMP en orden de hora y nunca cruza a otra UMP", () => {
    // Orden de la jornada: a (U1), b (U2), c (U1), d (U2). La línea vieja unía a-b-c-d.
    const tramos = tramosPorGrupo([f("a", 1, "M1"), f("b", 2, "M2"), f("c", 3, "M1"), f("d", 4, "M2")], marcas);
    expect(tramos.map((tramo) => tramo.map((x) => x.id))).toEqual([["a", "c"], ["b", "d"]]);
  });

  it("sin marca del motor agrupa por manzana; un grupo de un solo punto no traza nada", () => {
    expect(grupoDeFormulario(f("z", 1, "M9"), marcas)).toBe("M9");
    const tramos = tramosPorGrupo([f("x", 1, "M1"), f("y", 2, "M2"), f("w", 3, "M1")], new Map());
    expect(tramos.map((tramo) => tramo.map((x) => x.id))).toEqual([["x", "w"]]);
  });
});
