import { describe, expect, it } from "vitest";

import type { ReemplazoEntregado } from "../../../api/materialPorEncuestador";
import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import { avisoDeReemplazoPropio, filtrarTitulares, titularesParaReemplazo } from "./modeloReemplazos";

const ump = (unit_id: string, label: string, titular_id: string | null = null, distrito = "BREÑA"): UnidadTerritorial => ({
  unit_id, label, role: titular_id ? "reemplazo" : "titular", titular_id, distrito, ubigeo: "150105", zona: "00300", manzana: "011", rango_inicio: 1, rango_fin: 8, viviendas: 80,
} as UnidadTerritorial);
const entregado = (id_manzana: string, titular_id: string): ReemplazoEntregado => ({
  id_manzana, label: `R ${id_manzana}`, titular_id, titular_label: "", distrito: "", zona: "", manzana: "", motivo: "", en: "", vigente: true,
});
const units = [ump("a", "UMP 1"), ump("b", "UMP 2"), ump("c", "UMP 3"), ump("r1", "R 1", "a"), ump("n1", "R 1.2", "a")];

describe("titulares para pedir un reemplazo puntual", () => {
  it("separa el reemplazo de la muestra de los puntuales y pone primero las que fallaron", () => {
    const filas = titularesParaReemplazo(units, [entregado("n1", "a")], new Map([["c", "Reemplazada"], ["a", "Pendiente"]]), (id) => (id === "b" ? "muy grande" : ""));
    expect(filas.map((f) => f.label)).toEqual(["UMP 3", "UMP 2", "UMP 1"]);
    expect(filas[2]).toMatchObject({ deLaMuestra: ["R 1"], puntuales: ["R n1"], estado: "" });
    expect(filas[1].observacion).toBe("Muy grande");
  });
  it("un puntual recién quitado no pasa por reemplazo de la muestra", () => {
    const [a] = titularesParaReemplazo(units, [], new Map(), () => "", new Set(["n1"]));
    expect(a).toMatchObject({ deLaMuestra: ["R 1"], puntuales: [] });
  });
  it("busca por distrito sin tildes ni eñes y avisa del reemplazo que ya tiene", () => {
    const filas = titularesParaReemplazo(units, [], new Map(), () => "");
    expect(filtrarTitulares(filas, "brena ump 2").map((f) => f.id)).toEqual(["b"]);
    expect(avisoDeReemplazoPropio(filas)).toBe("UMP 1 ya tiene reemplazo en la muestra: R 1, R 1.2. El puntual se usa si ese también falla.");
    expect(avisoDeReemplazoPropio([filas[1]])).toBe("");
  });
});
