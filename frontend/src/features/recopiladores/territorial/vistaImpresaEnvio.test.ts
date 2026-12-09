import { describe, expect, it, vi } from "vitest";

vi.mock("../../../api/vistaImpresa", () => ({ apiVistaImpresa: vi.fn(async () => ({ png: "x", caras: 1 })) }));

import { apiVistaImpresa } from "../../../api/vistaImpresa";
import { olvidarSiCambiaElEnvio, pedirCara } from "./VistaImpresa";

describe("caras impresas guardadas y reenvío de la muestra", () => {
  it("un reenvío olvida las caras guardadas aunque la UMP conserve su id", async () => {
    const pedido = { campaignId: "territorial.f1", pieza: "ficha", unidad: "u1", cara: 1 } as const;
    olvidarSiCambiaElEnvio("2026-12-01T10:00:00Z");
    await pedirCara(pedido, "v");
    await pedirCara(pedido, "v");
    expect(apiVistaImpresa).toHaveBeenCalledTimes(1);
    olvidarSiCambiaElEnvio("2026-12-01T10:00:00Z");
    await pedirCara(pedido, "v");
    expect(apiVistaImpresa).toHaveBeenCalledTimes(1);
    olvidarSiCambiaElEnvio("2026-12-09T14:00:00Z");
    await pedirCara(pedido, "v");
    expect(apiVistaImpresa).toHaveBeenCalledTimes(2);
  });
});
