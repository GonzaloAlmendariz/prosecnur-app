// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { SessionState } from "../../../api/core";

const api = vi.hoisted(() => ({ apiV2Limpieza: vi.fn() }));
const sesion = vi.hoisted(() => ({ state: null as SessionState | null }));

vi.mock("../../../api/validacion", () => api);
vi.mock("../../../lib/SessionContext", () => ({ useSession: () => ({ state: sesion.state }) }));

const { CasosQueCuentanEnBanda, EstadoDelEstudioEnBanda } = await import("./BandaDeProcesamiento");

let host: HTMLDivElement;
let root: Root;

async function pintar(nodo: React.ReactNode, ruta = "/validacion") {
  await act(async () => {
    root.render(<MemoryRouter key={ruta} initialEntries={[ruta]}>{nodo}</MemoryRouter>);
  });
  await act(async () => { await Promise.resolve(); });
}

const cierre = (cuentan: number | null, recibidos: number | null) => ({
  cierre: { estado: "cerrada", cadena_casos: { momento: "al_cerrar", recibidos, cuentan, fuera: {}, avisos: [] } },
});

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  sesion.state = { xlsform: { name: "f" }, data: { name: "d" }, active_base: "docentes", auditoria_run: true } as unknown as SessionState;
  api.apiV2Limpieza.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("banda de Procesamiento", () => {
  test("pinta los casos que cuentan de la base activa, leídos de la cadena del cierre", async () => {
    api.apiV2Limpieza.mockResolvedValue(cierre(112, 115));
    await pintar(<CasosQueCuentanEnBanda visible />);
    expect(api.apiV2Limpieza).toHaveBeenCalledWith("docentes");
    const pieza = host.querySelector(".pulso-banda-casos");
    expect(pieza?.textContent).toBe("112de 115casos en la base limpia");
    expect(pieza?.getAttribute("aria-label")).toMatch(/base activa/);
  });

  test("en la banda apretada la frase cede pero la proporción queda a la vista", async () => {
    api.apiV2Limpieza.mockResolvedValue(cierre(112, 115));
    await pintar(<CasosQueCuentanEnBanda visible />);
    const pieza = host.querySelector(".pulso-banda-casos");
    // Lo que se oculta a 1180 px o menos es solo la frase: "de 115" no puede ir dentro.
    expect(pieza?.querySelector(".pulso-banda-casos-de")?.textContent).toBe("de 115");
    expect(pieza?.querySelector(".pulso-banda-casos-resto")?.textContent).toBe("casos en la base limpia");
    const css = readFileSync(resolve(__dirname, "banda.css"), "utf8");
    const compacta = css.slice(css.indexOf("@container pulso-chrome"));
    expect(compacta).toMatch(/\.pulso-banda-casos-resto/);
    expect(compacta).not.toMatch(/\.pulso-banda-casos-de\b/);
  });

  test("la cifra va en el eje de la banda y a la misma distancia del borde que Estado del estudio", () => {
    const css = readFileSync(resolve(__dirname, "banda.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const regla = (selector: string) => {
      const i = css.indexOf(`${selector} {`);
      expect(i, selector).toBeGreaterThanOrEqual(0);
      return css.slice(i, css.indexOf("}", i));
    };
    const casos = regla(".pulso-banda-casos");
    // La caja del grupo va de lo alto de los dígitos a su línea base y se centra en la banda;
    // sin el recorte el descendente y la coma bajaban los dígitos del eje de las secciones.
    expect(casos).toMatch(/align-self:\s*center;/);
    expect(casos).toMatch(/align-items:\s*baseline;/);
    expect(regla(".pulso-banda-casos > *")).toMatch(/text-box:\s*trim-both cap alphabetic;/);
    expect(casos).not.toMatch(/\bgap:/);
    expect(regla(".pulso-banda-casos-de")).toMatch(/margin-left:\s*var\(--pulso-space-2\);/);
    expect(regla(".pulso-banda-casos-resto")).toMatch(/margin-left:\s*var\(--pulso-space-1\);/);
    // La ranura vacía no suma el gap de la zona antes de la cifra.
    expect(regla(".pulso-processing-phase-row .pulso-chrome-slot:empty")).toMatch(/display:\s*none;/);
    // Borde (1 px) más relleno (9 px) de `.pulso-button--sm`, el botón del otro extremo.
    expect(regla(".pulso-chrome-slot:empty + .pulso-banda-casos")).toMatch(/padding-left:\s*calc\(1px \+ 9px\);/);
    const tema = readFileSync(resolve(__dirname, "../../../app/theme.css"), "utf8");
    expect(tema).toMatch(/\.pulso-button--sm \{[^}]*padding-inline: 9px;/);
  });

  test("sin cadena no dibuja nada, y con el informe consolidado ni siquiera la pide", async () => {
    api.apiV2Limpieza.mockResolvedValue({ cierre: { estado: "abierta", cadena_casos: null } });
    await pintar(<CasosQueCuentanEnBanda visible />);
    expect(host.querySelector(".pulso-banda-casos")).toBeNull();

    api.apiV2Limpieza.mockClear();
    await pintar(<CasosQueCuentanEnBanda visible={false} />);
    expect(api.apiV2Limpieza).not.toHaveBeenCalled();
    expect(host.querySelector(".pulso-banda-casos")).toBeNull();
  });

  test("Estado del estudio es un enlace a /procesamiento y se marca como página actual allí", async () => {
    await pintar(<EstadoDelEstudioEnBanda />, "/procesamiento");
    const enlace = host.querySelector("a.pulso-banda-estado");
    expect(enlace?.getAttribute("href")).toBe("/procesamiento");
    expect(enlace?.getAttribute("aria-current")).toBe("page");
    await pintar(<EstadoDelEstudioEnBanda />, "/carga");
    expect(host.querySelector("a.pulso-banda-estado")?.getAttribute("aria-current")).toBeNull();
  });
});
