import { describe, expect, it } from "vitest";

import { PANELES_RECORRIDOS } from "../../../../lib/navegacion/catalogos/dashboard";
import { PANELES_POR_MODULO } from "../../../../lib/navegacion/manifiesto";
import { sinPanelRetirado } from "./direccionDeRecorridos";

describe("panel=maquetas, retirado (contrato de escenas, sección 5)", () => {
  it("un enlace guardado con él abre la sección sin panel y conserva el resto de la dirección", () => {
    expect(sinPanelRetirado("?seccion=recorridos&pestana=r-1&foco=s-2&panel=maquetas")).toBe("?seccion=recorridos&pestana=r-1&foco=s-2");
    expect(sinPanelRetirado("?panel=maquetas")).toBe("");
  });

  it("no reescribe una dirección sin el panel retirado ni otro panel", () => {
    expect(sinPanelRetirado("?seccion=recorridos&foco=s-2")).toBeNull();
    expect(sinPanelRetirado("?seccion=recorridos&panel=presentar")).toBeNull();
  });

  it("sale de la lista de paneles registrada de la sección y del manifiesto del módulo", () => {
    expect(PANELES_RECORRIDOS.map((p) => p.id)).toEqual(["presentar", "expositor", "patron"]);
    expect((PANELES_POR_MODULO.dashboard ?? []).some((p) => p.id === "maquetas")).toBe(false);
  });
});
