// @vitest-environment happy-dom
// V-12: los filtros de Explorar se eligen en el Popover del kit (sin <select>
// nativo ni bloque que empuje la barra), las opciones con interruptores y cada
// filtro activo es un chip del kit que se quita con su X.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ExplorarFiltros } from "../../../api/validacion";
import type { ExploradorSeccion } from "../types";

const valores = vi.hoisted(() => vi.fn());
vi.mock("../../../api/validacion", async (original) => ({
  ...(await original<typeof import("../../../api/validacion")>()),
  apiV2ExplorarValores: valores,
}));

import FiltroCascada, { candidatasDeFiltro, resumenDeFiltro } from "./FiltroCascada";
import { buscadorDeFiltro, focoTrasQuitar } from "./focoDeFiltros";

const SECCIONES: ExploradorSeccion[] = [
  {
    nombre: "General",
    variables: [
      { name: "sexo", label: "Sexo", tipo: "so", n_validos: 10, n_nulos: 0 },
      { name: "edad", label: "Edad", tipo: "num", n_validos: 10, n_nulos: 0 },
      { name: "comentario", label: "Comentario", tipo: "texto", n_validos: 4, n_nulos: 6 },
    ],
  },
];

describe("modelo del filtro", () => {
  test("el resumen dice la opción, cuántas son o el rango, sin rayas ni infinitos", () => {
    expect(resumenDeFiltro(["2"], { "2": "Mujer" })).toBe("Mujer");
    expect(resumenDeFiltro(["2"])).toBe("2");
    expect(resumenDeFiltro(["1", "2"])).toBe("2 opciones");
    expect(resumenDeFiltro({ min: 18, max: 30 })).toBe("18 a 30");
    expect(resumenDeFiltro({ min: 18 })).toBe("desde 18");
    expect(resumenDeFiltro({ max: "2026-03-01" })).toBe("hasta 2026-03-01");
  });

  test("las abiertas no se filtran y una variable con filtro no se ofrece otra vez", () => {
    const filtros: ExplorarFiltros = { sexo: ["1"] };
    expect(candidatasDeFiltro(SECCIONES, {}).map((v) => v.name)).toEqual(["sexo", "edad"]);
    expect(candidatasDeFiltro(SECCIONES, filtros).map((v) => v.name)).toEqual(["edad"]);
    expect(candidatasDeFiltro(SECCIONES, filtros, "sexo").map((v) => v.name)).toEqual(["sexo", "edad"]);
  });
});

describe("FiltroCascada en el Popover del kit", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    valores.mockReset();
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  test("agregar abre el popover sin select nativo; elegir variable y opción aplica el filtro", async () => {
    valores.mockResolvedValue({
      ok: true,
      var: "sexo",
      tipo: "so",
      opciones: [
        { code: "1", label: "Hombre", n: 6 },
        { code: "2", label: "Mujer", n: 4 },
      ],
      rango: null,
    });
    const onChange = vi.fn();
    act(() => root.render(<FiltroCascada secciones={SECCIONES} filtros={{}} onChange={onChange} baseNombre="b1" fuente="final" />));

    const agregar = Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.includes("Agregar filtro"));
    expect(agregar).toBeTruthy();
    act(() => agregar!.click());
    const panel = document.querySelector<HTMLElement>(".pulso-popover.vx-filtro-popover");
    expect(panel).toBeTruthy();
    expect(document.querySelector("select")).toBeNull();
    // La barra no gana un bloque: el panel vive en el portal, fuera del host.
    expect(host.contains(panel)).toBe(false);
    // Sin la abierta: el filtro sólo ofrece opciones, numéricas y fechas.
    expect(panel!.textContent).not.toContain("comentario");
    expect(panel!.textContent).not.toContain("Abierta");

    const sexo = Array.from(panel!.querySelectorAll("button")).find((b) => b.textContent?.includes("sexo"));
    await act(async () => {
      sexo!.click();
    });
    expect(valores).toHaveBeenCalledWith("sexo", "b1", "final");
    const interruptores = panel!.querySelectorAll("[role='switch']");
    expect(interruptores).toHaveLength(2);
    const aplicar = Array.from(panel!.querySelectorAll("button")).find((b) => b.textContent === "Aplicar filtro");
    expect(aplicar?.disabled).toBe(true);
    act(() => (interruptores[1] as HTMLElement).click());
    expect(aplicar?.disabled).toBe(false);
    act(() => aplicar!.click());
    expect(onChange).toHaveBeenCalledWith({ sexo: ["2"] });
  });

  test("cada filtro activo es un chip del kit que se quita con su X", () => {
    const onChange = vi.fn();
    act(() =>
      root.render(
        <FiltroCascada secciones={SECCIONES} filtros={{ sexo: ["1", "2"], edad: { min: 18 } }} onChange={onChange} baseNombre={null} />,
      ),
    );
    const chips = host.querySelectorAll(".pulso-chip-controles.vx-filtro-chip");
    expect(chips).toHaveLength(2);
    expect(chips[0].textContent).toContain("Sexo");
    expect(chips[0].textContent).toContain("2 opciones");
    expect(chips[1].textContent).toContain("desde 18");
    const quitar = host.querySelector<HTMLButtonElement>("button[aria-label='Quitar el filtro de Edad']");
    act(() => quitar!.click());
    expect(onChange).toHaveBeenCalledWith({ sexo: ["1", "2"] });
    const todos = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Quitar los filtros");
    act(() => todos!.click());
    expect(onChange).toHaveBeenLastCalledWith({});
  });

  test("si no se pueden leer los valores, el panel lo dice y deja reintentar", async () => {
    valores.mockRejectedValueOnce(new Error("Sin conexión con el motor"));
    act(() => root.render(<FiltroCascada secciones={SECCIONES} filtros={{ sexo: ["1"] }} onChange={() => {}} baseNombre={null} />));
    const chip = host.querySelector<HTMLButtonElement>(".vx-filtro-chip-texto");
    await act(async () => {
      chip!.click();
    });
    const panel = document.querySelector<HTMLElement>(".pulso-popover.vx-filtro-popover");
    expect(panel?.textContent).toContain("No se pudieron leer los valores");
    valores.mockResolvedValueOnce({ ok: true, var: "sexo", tipo: "so", opciones: [{ code: "1", label: "Hombre", n: 6 }], rango: null });
    const reintentar = Array.from(panel!.querySelectorAll("button")).find((b) => b.textContent === "Reintentar");
    await act(async () => {
      reintentar!.click();
    });
    expect(valores).toHaveBeenCalledTimes(2);
    // Al reabrir un filtro, la opción que ya tenía viene marcada.
    expect(panel!.querySelector("[role='switch']")?.getAttribute("aria-checked")).toBe("true");
  });
});

describe("el foco en los filtros (QA 5, H3) y el buscador que dice qué cuenta (H8)", () => {
  let host: HTMLDivElement;
  let root: Root;
  const OPCIONES = {
    ok: true,
    var: "sexo",
    tipo: "so",
    opciones: [
      { code: "1", label: "Hombre", n: 6 },
      { code: "2", label: "Mujer", n: 4 },
    ],
    rango: null,
  };

  function ConEstado({ inicial }: { inicial: ExplorarFiltros }) {
    const [filtros, setFiltros] = useState<ExplorarFiltros>(inicial);
    return <FiltroCascada secciones={SECCIONES} filtros={filtros} onChange={setFiltros} baseNombre="b1" />;
  }
  const boton = (dentro: ParentNode, texto: string) =>
    Array.from(dentro.querySelectorAll<HTMLButtonElement>("button")).find((b) => b.textContent?.includes(texto)) ?? null;
  const panel = () => document.querySelector<HTMLElement>(".pulso-popover.vx-filtro-popover");
  const espera = () => act(async () => { await new Promise((r) => setTimeout(r, 150)); });

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    valores.mockReset();
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = "";
  });

  test("tras quitar un filtro el foco va al chip siguiente, si no al anterior, y sin chips a Agregar filtro", () => {
    expect(focoTrasQuitar(["a", "b", "c"], "a")).toBe("b");
    expect(focoTrasQuitar(["a", "b", "c"], "b")).toBe("c");
    expect(focoTrasQuitar(["a", "b", "c"], "c")).toBe("b");
    expect(focoTrasQuitar(["a"], "a")).toBeNull();
  });

  test("el buscador nombra lo que cuenta: no son todas las variables de la base", () => {
    expect(buscadorDeFiltro(188)).toBe("Buscar entre las 188 variables que se pueden filtrar");
    expect(buscadorDeFiltro(1)).toBe("Buscar la variable que se puede filtrar");
    act(() => root.render(<ConEstado inicial={{}} />));
    act(() => boton(host, "Agregar filtro")!.click());
    expect(panel()?.querySelector("input")?.getAttribute("placeholder")).toBe("Buscar entre las 2 variables que se pueden filtrar");
  });

  test("al elegir la variable el foco entra a sus opciones y al aplicar va al chip nuevo", async () => {
    valores.mockResolvedValue(OPCIONES);
    act(() => root.render(<ConEstado inicial={{}} />));
    act(() => boton(host, "Agregar filtro")!.click());
    await act(async () => { boton(panel()!, "sexo")!.click(); });
    expect(document.activeElement?.getAttribute("role")).toBe("switch");
    expect(panel()!.contains(document.activeElement)).toBe(true);
    act(() => (panel()!.querySelectorAll<HTMLElement>("[role='switch']")[1]).click());
    act(() => boton(panel()!, "Aplicar filtro")!.click());
    // Mientras el Popover se cierra no vuelve a la lista: su buscador le quitaba el foco al chip nuevo.
    expect(panel()?.querySelector("input[type='search']") ?? null).toBeNull();
    await espera();
    const chip = host.querySelector('[data-filtro="sexo"] .vx-filtro-chip-texto');
    expect(chip).not.toBeNull();
    expect(document.activeElement).toBe(chip);
  });

  test("Esc en el panel de un chip devuelve el foco al chip", async () => {
    valores.mockResolvedValue(OPCIONES);
    act(() => root.render(<ConEstado inicial={{ sexo: ["1"] }} />));
    const chip = host.querySelector<HTMLButtonElement>(".vx-filtro-chip-texto")!;
    await act(async () => { chip.click(); });
    expect(panel()!.contains(document.activeElement)).toBe(true);
    await act(async () => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await espera();
    expect(document.activeElement).toBe(host.querySelector(".vx-filtro-chip-texto"));
  });

  test("al quitar un chip el foco va al siguiente y, sin chips, a Agregar filtro", async () => {
    act(() => root.render(<ConEstado inicial={{ sexo: ["1"], edad: { min: 18 } }} />));
    act(() => host.querySelector<HTMLButtonElement>("button[aria-label='Quitar el filtro de Sexo']")!.click());
    expect(document.activeElement).toBe(host.querySelector('[data-filtro="edad"] .vx-filtro-chip-texto'));
    act(() => host.querySelector<HTMLButtonElement>("button[aria-label='Quitar el filtro de Edad']")!.click());
    expect(document.activeElement).toBe(host.querySelector(".vx-filtro-agregar"));
  });
});

test("el texto del chip va centrado en su alto, a la altura de la X (QA 5, H9)", () => {
  const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "crossBar.css"), "utf8");
  const regla = /\.vx-filtro-chip-texto\s*\{([^}]*)\}/.exec(hoja)?.[1] ?? "";
  expect(regla).toMatch(/align-items:\s*center/);
  expect(regla).toMatch(/min-height:\s*0/);
});
