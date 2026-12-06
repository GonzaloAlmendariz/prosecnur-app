// @vitest-environment happy-dom
// F3.4 (ADR 0153 §4): la tarjeta de los cuadrantes de indicadores. Cada eje se elige con un selector que sólo ofrece
// indicadores de 0 a 100 y escribe su posición en `vars`; el otro eje no se mueve.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { VarWithSource } from "../../useVariables";
import type { EstadoIndicadores } from "../../useIndicadoresDeBase";
import { conEje, ejesDe } from "./EjesIndicadores";

const variables: VarWithSource[] = [{ name: "ciclo", label: "Ciclo", tipo: "select_one", seccion: "", list_name: "l", source: "estudiantes" }];
vi.mock("../../useVariables", async (orig) => ({
  ...(await orig<typeof import("../../useVariables")>()),
  useVariables: () => ({ sources: [{ name: "estudiantes", variables }, { name: "docentes", variables: [] }], multi: true, variables, relacionBases: null, baseActiva: "estudiantes", scope: "active", loading: false, error: "" }),
}));

const estado: EstadoIndicadores = {
  fase: "lista",
  indicadores: [
    { id: "tec", nombre: "Competencias técnicas", tipo: "puntaje", unidad: "" },
    { id: "sat", nombre: "Satisfechos", tipo: "porcentaje", unidad: "%" },
    { id: "edad", nombre: "Edad", tipo: "promedio", unidad: "años" },
    { id: "saldo", nombre: "Balance", tipo: "neto", unidad: "puntos" },
  ],
};
vi.mock("../../useIndicadoresDeBase", () => ({
  useIndicadoresDeBase: (base: string | null, activo: boolean) => (base && activo ? estado : { fase: "inactivo" }),
}));

let root: Root | null = null;
let host: HTMLDivElement | null = null;

async function montar(args: Record<string, unknown>, onCambio = vi.fn()) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const { EjesIndicadores } = await import("./EjesIndicadores");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const r = root;
  act(() => r.render(createElement(MemoryRouter, null, createElement(EjesIndicadores, { args, onCambio }))));
  return { host, onCambio };
}

afterEach(() => {
  const r = root;
  if (r) act(() => r.unmount());
  host?.remove();
  root = null;
  host = null;
  document.body.innerHTML = "";
});

describe("modelo de los ejes", () => {
  test("lee las dos posiciones y deja vacío lo que falta", () => {
    expect(ejesDe({})).toEqual(["", ""]);
    expect(ejesDe({ vars: ["estudiantes$ind:tec"] })).toEqual(["estudiantes$ind:tec", ""]);
  });
  test("elegir el eje vertical no mueve el horizontal; quitarlo deja el hueco", () => {
    expect(conEje({ vars: ["estudiantes$ind:tec"] }, 1, "estudiantes$ind:sat")).toEqual({ vars: ["estudiantes$ind:tec", "estudiantes$ind:sat"] });
    expect(conEje({ vars: ["estudiantes$ind:tec", "estudiantes$ind:sat"] }, 0, null)).toEqual({ vars: ["", "estudiantes$ind:sat"] });
  });
});

describe("EjesIndicadores", () => {
  test("cada eje se rotula y nombra su indicador, nunca por su id", async () => {
    const { host: h } = await montar({ vars: ["estudiantes$ind:tec", "estudiantes$ind:sat"] });
    const rotulos = [...h.querySelectorAll(".pulso-f6-dato-rotulo")].map((e) => e.textContent);
    expect(rotulos).toEqual(["Eje horizontal", "Eje vertical", "Nombres de los cuadrantes"]);
    expect(h.textContent).toContain("Competencias técnicas");
    expect(h.textContent).toContain("Satisfechos");
    expect(h.textContent).not.toContain("ind:tec");
  });

  test("el selector del eje vertical sólo ofrece indicadores de 0 a 100 y escribe su posición", async () => {
    const { host: h, onCambio } = await montar({ vars: ["estudiantes$ind:tec"] });
    const disparadores = h.querySelectorAll<HTMLButtonElement>(".pulso-gv2-variable-trigger");
    expect(disparadores).toHaveLength(2);
    act(() => disparadores[1].click());
    const lista = document.querySelector('[role="listbox"][aria-label="Indicadores disponibles"]');
    const opciones = [...(lista?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
    expect(opciones.map((o) => o.querySelector("strong")?.textContent)).toEqual(["Competencias técnicas", "Satisfechos"]);
    act(() => opciones[1].click());
    expect(onCambio).toHaveBeenCalledWith({ vars: ["estudiantes$ind:tec", "estudiantes$ind:sat"] });
  });

  test("los nombres de los cuadrantes parten de los neutros", async () => {
    const { host: h } = await montar({ vars: [] });
    const placeholders = [...h.querySelectorAll<HTMLInputElement>(".pulso-f6-matriz-cuadrante input")].map((i) => i.placeholder);
    expect(placeholders).toEqual(["Alto en el eje vertical", "Altos en ambos", "Bajos en ambos", "Alto en el eje horizontal"]);
  });
});
