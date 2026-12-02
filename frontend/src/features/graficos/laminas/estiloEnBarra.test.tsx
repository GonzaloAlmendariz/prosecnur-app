// @vitest-environment happy-dom
// Checklist gráficos ACNUR lámina a lámina, ítem 5: nada en la barra del informe decía que el informe va en estilo ACNUR.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../usePptStyleProfiles", () => ({ usePptStyleProfiles: () => ({ profiles: [], loading: false, error: "" }) }));

import { usePlanStore } from "../store";
import { EstiloEnBarra } from "./EstiloEnBarra";

let host: HTMLDivElement;
let root: Root;
const inicial = usePlanStore.getState().scopeRules;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  usePlanStore.setState({ scopeRules: inicial });
});

const pintar = (scopeRules: unknown) => {
  usePlanStore.setState({ scopeRules: scopeRules as never });
  act(() => root.render(createElement(MemoryRouter, { initialEntries: ["/graficos?seccion=graficos&pestana=laminas"] }, createElement(EstiloEnBarra))));
  return host.querySelector("a");
};

describe("estilo del informe en la barra", () => {
  it("sin estilo aplicado no hay marca", () => {
    expect(pintar({})).toBeNull();
  });

  it("con ACNUR aplicado lo dice y enlaza a la pieza Estilo de Identidad", () => {
    const a = pintar({ global: { profile_id: "acnur_kobo_cruncher_plus" } });
    expect(a?.textContent).toBe("EstiloACNUR");
    expect(a?.getAttribute("data-estilo-informe")).toBe("acnur_kobo_cruncher_plus");
    const href = new URL(a?.getAttribute("href") ?? "", "http://x");
    expect(href.pathname).toBe("/graficos");
    expect(href.searchParams.get("pestana")).toBe("identidad");
    expect(href.searchParams.get("foco")).toBe("linea");
  });
});
