import { describe, expect, it } from "vitest";

import { PANELES_RECORRIDOS } from "../../../../lib/navegacion/catalogos/dashboard";
import { PANELES_POR_MODULO } from "../../../../lib/navegacion/manifiesto";
import { focoRetirado, sinPanelRetirado } from "./direccionDeRecorridos";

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
    expect(PANELES_RECORRIDOS.map((p) => p.id)).toEqual(["presentar", "expositor", "formato"]);
    expect((PANELES_POR_MODULO.dashboard ?? []).some((p) => p.id === "maquetas")).toBe(false);
  });
});

describe("panel=patron, pasado al formato del recorrido", () => {
  it("un enlace guardado con él abre el formato y conserva el resto de la dirección", () => {
    expect(sinPanelRetirado("?seccion=recorridos&pestana=r-1&panel=patron")).toBe("?seccion=recorridos&pestana=r-1&panel=formato");
  });
  it("no reescribe el formato ya abierto", () => {
    expect(sinPanelRetirado("?seccion=recorridos&panel=formato")).toBeNull();
  });
  it("el patrón sale de la lista de paneles de la sección", () => {
    expect((PANELES_POR_MODULO.dashboard ?? []).some((p) => p.id === "patron")).toBe(false);
  });
});

describe("foco de una escena que ya no existe", () => {
  const pasos = [{ id: "e_01" }, { id: "e_02" }];
  it("avisa si el enlace nombra una escena que el recorrido no tiene", () => {
    expect(focoRetirado("zzz", pasos, new Set())).toBe(true);
  });
  it("no avisa con una escena del recorrido (en la forma de la dirección), sin foco o si la borró un deshacer", () => {
    expect(focoRetirado("e-02", pasos, new Set())).toBe(false);
    expect(focoRetirado(null, pasos, new Set())).toBe(false);
    expect(focoRetirado("e-03", pasos, new Set(["e-03"]))).toBe(false);
  });
});
