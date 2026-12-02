// @vitest-environment happy-dom
// Checklist gráficos ACNUR lámina a lámina, ítem 5, y revamp del formato (fase 1): la barra del informe dice en qué
// formato sale el informe, también cuando es Pulso, y enlaza a la pestaña Formato.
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
  act(() => root.render(createElement(MemoryRouter, { initialEntries: ["/graficos?seccion=graficos&pestana=laminas&foco=s1"] }, createElement(EstiloEnBarra))));
  return host.querySelector("a");
};

describe("formato del informe en la barra", () => {
  it("sin perfil aplicado el formato es Pulso", () => {
    const a = pintar({});
    expect(a?.textContent).toBe("Formato Pulso");
    expect(a?.getAttribute("data-estilo-informe")).toBe("pulso");
  });

  it("con ACNUR aplicado lo dice y enlaza a la pestaña Formato, sin pieza elegida", () => {
    const a = pintar({ global: { profile_id: "acnur_kobo_cruncher_plus" } });
    expect(a?.textContent).toBe("Formato ACNUR");
    expect(a?.getAttribute("data-estilo-informe")).toBe("acnur_kobo_cruncher_plus");
    const href = new URL(a?.getAttribute("href") ?? "", "http://x");
    expect(href.pathname).toBe("/graficos");
    expect(href.searchParams.get("pestana")).toBe("identidad");
    expect(href.searchParams.get("foco")).toBeNull();
    // La pila dibuja la portada azul de ACNUR y la lámina blanca.
    const capas = a?.querySelectorAll(".pulso-formato-pila > i");
    expect((capas?.[0] as HTMLElement | undefined)?.style.background).toMatch(/0072bc|0, 114, 188/i);
  });
});
