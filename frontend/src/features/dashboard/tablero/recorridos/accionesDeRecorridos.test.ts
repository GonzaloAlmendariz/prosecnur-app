import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

import { useTableroStore } from "../estado/useTableroStore";
import { creditosRecorrido, nuevoRecorrido } from "./accionesDeRecorridos";
import type { DatosParaProponer } from "./laminasDePartida";
import { tableroDePrueba } from "./recorridosDePrueba";

const datos: DatosParaProponer = { categorias: () => [], seccion: () => null };

describe("Nuevo recorrido", () => {
  beforeEach(() => {
    const doc = tableroDePrueba();
    useTableroStore.setState({ documento: doc, guardado: doc, carga: "listo", estadoDeGuardado: "guardado" });
  });

  it("nace con el cliente de la Ficha en Por encargo de, como el Dashboard", () => {
    const id = nuevoRecorrido(datos, undefined, { estilo: "editorial" }, "  Universidad Ejemplo ");
    const r = useTableroStore.getState().documento!.recorridos.find((x) => x.id === id);
    expect(r?.por_encargo_de).toBe("Universidad Ejemplo");
    expect(r?.elaborado_por).toBeUndefined();
  });

  it("sin cliente en la Ficha no escribe el encargo", () => {
    const id = nuevoRecorrido(datos, undefined, { estilo: "editorial" }, "  ");
    const r = useTableroStore.getState().documento!.recorridos.find((x) => x.id === id);
    expect(r).toBeDefined();
    expect(r && "por_encargo_de" in r).toBe(false);
  });

  it("los créditos se ocultan con \"\" y vuelven a heredar con null", () => {
    const id = nuevoRecorrido(datos, undefined, { estilo: "editorial" }, "Universidad Ejemplo")!;
    const r = () => useTableroStore.getState().documento!.recorridos.find((x) => x.id === id)!;
    creditosRecorrido(id, { por_encargo_de: "" });
    expect(r().por_encargo_de).toBe("");
    creditosRecorrido(id, { por_encargo_de: null });
    expect("por_encargo_de" in r()).toBe(false);
  });
});
