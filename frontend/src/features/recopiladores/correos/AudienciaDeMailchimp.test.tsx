// Entrega > Audiencia cuando el seguimiento no se pudo leer: la pestaña dice la causa y ofrece reintentar,
// en vez de quedar en blanco.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { StateCreator } from "zustand";

// El render en servidor lee el estado inicial del store; se le da el actual.
vi.mock("zustand", async (importOriginal) => {
  const real = await importOriginal<typeof import("zustand")>();
  const create = <T,>(init: StateCreator<T, [], []>) => {
    const api = real.createStore<T>()(init);
    api.getInitialState = api.getState;
    return Object.assign(<U,>(selector: (s: T) => U) => real.useStore(api, selector), api);
  };
  return { ...real, create };
});

const { AudienciaDeMailchimp } = await import("./AudienciaDeMailchimp");
const { useSeguimientoStore } = await import("../seguimiento/store");

describe("Audiencia de Mailchimp sin seguimiento", () => {
  it("con la lectura fallida muestra la causa y Reintentar", () => {
    useSeguimientoStore.setState({ estado: null, carga: "error", error: "El servidor no respondió." });
    const html = renderToStaticMarkup(<AudienciaDeMailchimp campaignId="c1" plataforma="mailchimp" />);
    expect(html).toContain("No se pudo leer la audiencia del estudio");
    expect(html).toContain("El servidor no respondió.");
    expect(html).toContain("Reintentar");
  });

  it("mientras lee muestra la carga", () => {
    useSeguimientoStore.setState({ estado: null, carga: "cargando", error: "" });
    const html = renderToStaticMarkup(<AudienciaDeMailchimp campaignId="c1" plataforma="mailchimp" />);
    expect(html).toContain("Leyendo la audiencia del estudio");
  });
});
