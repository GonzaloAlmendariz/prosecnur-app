// @vitest-environment happy-dom
/**
 * "Efecto de ponderar" recién activada (H21 de la segunda pasada): sin peso
 * base ni variables de ajuste el panel dice su vacío al instante, sin el
 * esqueleto de las cuatro cifras mientras espera al motor. Se monta en el DOM
 * porque el panel lee la config del store, que el render estático no ve.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { CalculoDePonderacion } from "../ponderacion/calculoDePonderacion";
import { lecturaDelEfecto } from "../ponderacion/calculoDePonderacion";
import { useAnaliticaStore, type PonderacionConfig } from "../store";
import { PonderacionEfecto } from "./PonderacionEfecto";

const CONFIG_INICIAL = useAnaliticaStore.getState().config;
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  useAnaliticaStore.setState({ config: CONFIG_INICIAL });
});

async function montar(ponderacion: PonderacionConfig, calculo: CalculoDePonderacion) {
  useAnaliticaStore.setState({ config: { ...CONFIG_INICIAL, ponderacion } });
  await act(async () => {
    root.render(<PonderacionEfecto lectura={lecturaDelEfecto(calculo)} etiquetaDe={(x) => x} onReintentar={() => undefined} />);
  });
}

const estado = () => [...host.querySelectorAll("[data-pond-efecto]")].map((e) => e.getAttribute("data-pond-efecto"));

describe("Efecto de ponderar sin nada declarado", () => {
  it("activada sin peso base ni variables: el vacío propio, no el esqueleto de las cifras", async () => {
    await montar({ enabled: true, rake: { margins: [] } }, { fase: "calculando", previo: null });
    expect(estado()).toEqual(["sin-efecto"]);
    expect(host.textContent).toContain("Sin efecto que mostrar");
    expect(host.textContent).toContain("Falta un peso base o una variable de ajuste con metas.");
    expect(host.querySelector("[aria-busy='true']")).toBeNull();
    expect(host.querySelector(".pulso-skeleton")).toBeNull();
  });

  it("un error del motor con la misma config sigue a la vista: dice otra causa", async () => {
    await montar({ enabled: true, rake: { margins: [] } }, { fase: "error", mensaje: "Failed to fetch" });
    expect(estado()).toEqual(["error"]);
    expect(host.textContent).toContain("Failed to fetch");
  });

  it("con una meta declarada sí espera al motor con el esqueleto", async () => {
    await montar({ enabled: true, rake: { margins: [{ var: "sexo", targets: { "1": 0.5, "2": 0.5 } }] } }, { fase: "calculando", previo: null });
    expect(estado()).toEqual(["calculando"]);
  });
});
