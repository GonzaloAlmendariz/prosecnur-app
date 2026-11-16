/** Z24 punto 4 (ADR 0149 §5): Material avisa el reemplazo asignado a otro encuestador que su titular. */
import { describe, expect, it } from "vitest";
import { normalizeTerritorialReemplazosConOtroEncuestador } from "../../../api/client";
import { textoDeReemplazosConOtroEncuestador } from "./reemplazoOtroEncuestador";

describe("reemplazo con otro encuestador", () => {
  it("lee solo los avisos de ese código y los dice con la manzana y los dos códigos", () => {
    const avisos = normalizeTerritorialReemplazosConOtroEncuestador({
      ok: true,
      avisos: [
        { code: "W_MONITOREO_REEMPLAZO_OTRO_ENCUESTADOR", id_manzana: "150103056000270", titular_id_manzana: "150103014000020", codigo_reemplazo: "P900", codigo_titular: "P375" },
        { code: "W_OTRO", id_manzana: "X" },
      ],
    });
    expect(avisos).toHaveLength(1);
    expect(textoDeReemplazosConOtroEncuestador(avisos)).toBe(
      "1 reemplazo tiene otro encuestador que su titular: 150103056000270 con P900 y su titular con P375. La manzana es la ficha de un solo encuestador.",
    );
  });

  it("sin avisos (o con una respuesta vieja) no dice nada", () => {
    expect(textoDeReemplazosConOtroEncuestador(normalizeTerritorialReemplazosConOtroEncuestador({ ok: true, estado: "sin_campana" }))).toBe("");
  });
});
