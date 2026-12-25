// Las etapas por cerrar y la cifra de una campaña según el campo que ya leyó Monitoreo.
import { describe, expect, it } from "vitest";

import { normalizarCampana, type CampanaMaterial } from "../../../api/materialCampanas";
import { cifraDelCampo, etapasPorCerrar } from "./etapaSegunCampo";

const campana = (extra: Record<string, unknown> = {}): CampanaMaterial => normalizarCampana({
  id: "territorial.principal", tipo: "territorial", name: "Campo territorial", persisted: true, secciones_cerradas: [],
  estado: { kind: ["ump"], titulares: [80], reemplazos: [40], stale: [false], enviado_at: ["2026-11-20T10:00:00Z"] },
  ref: { store: "hojas_ruta_envio", fase: "field" },
  en_campo: { actual: [498], total: [800], unidad: ["entrevistas"], corte: ["2026-12-10T12:00:00Z"] }, ...extra,
}) as CampanaMaterial;

describe("etapa según el campo", () => {
  it("propone cerrar solo las etapas anteriores al campo que siguen abiertas", () => {
    expect(etapasPorCerrar(campana())).toEqual(["preparacion", "revision", "salida"]);
    expect(etapasPorCerrar(campana({ secciones_cerradas: ["preparacion", "salida"] }))).toEqual(["revision"]);
    expect(etapasPorCerrar(campana({ en_campo: undefined }))).toEqual([]);
    expect(etapasPorCerrar(campana({ archived: true }))).toEqual([]);
  });

  it("dice el conteo con su porcentaje, y solo el conteo sin meta o con la meta pasada", () => {
    expect(cifraDelCampo({ actual: 420, total: 1543 })).toBe("420 de 1,543 (27.2 %)");
    expect(cifraDelCampo({ actual: 1, total: 0 })).toBe("1");
    expect(cifraDelCampo({ actual: 618, total: 573 })).toBe("618");
  });
});
