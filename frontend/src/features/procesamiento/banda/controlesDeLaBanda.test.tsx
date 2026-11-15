// @vitest-environment happy-dom
// Los controles de los dos extremos de la banda de Procesamiento: el selector de base y
// "Estado del estudio" comparten alto y radio con el control de la banda, y el selector
// nombra la base como Carga, nunca con su identificador interno.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({ apiEstudioGet: vi.fn(), apiEstudioActiveBaseSet: vi.fn() }));
vi.mock("../../../api/client", () => api);
vi.mock("../../../lib/SessionContext", () => ({ useSession: () => ({ refresh: vi.fn() }) }));

const { ChromeBaseSelector } = await import("../../../components/ChromeBaseSelector");

const sinComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const regla = (css: string, selector: string) => {
  const i = css.indexOf(`${selector} {`);
  expect(i, selector).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf("}", i));
};

const base = (nombre: string, extra: Record<string, unknown> = {}) => ({
  nombre, xlsform_file_id: "x", data_file_id: "d", data_ext: "xlsx", n_filas: 10, n_columnas: 5, ...extra,
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  api.apiEstudioGet.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function pintarSelector() {
  await act(async () => { root.render(<ChromeBaseSelector />); });
  await act(async () => { await Promise.resolve(); });
}

describe("controles de la banda de Procesamiento", () => {
  // X10: con varias bases la principal no se llama "Base única"; sin título ni archivo es "Base principal".
  test("el selector nombra la base como Carga: \"Base principal\" y no \"default\" ni \"Base única\"", async () => {
    api.apiEstudioGet.mockResolvedValue({
      n_bases: 3,
      active_base: "default",
      processing_mode: "independent_siblings",
      bases: { default: base("default"), rep_servicios: base("rep_servicios", { repeat_group: "rep_servicios" }), docentes: base("docentes", { source_title: "Docentes 2026" }) },
    });
    await pintarSelector();
    const disparador = host.querySelector(".pulso-bases-inspector-trigger");
    expect(disparador?.querySelector(".pulso-bases-inspector-trigger-label")?.textContent).toBe("Base principal");
    expect(disparador?.textContent).not.toMatch(/default|Base única/);
    // "Base Base principal" repetiría la palabra: con ese nombre el rótulo no va.
    expect(disparador?.querySelector("small")).toBeNull();
  });

  test("con un nombre propio el rótulo \"Base\" va delante del nombre", async () => {
    api.apiEstudioGet.mockResolvedValue({
      n_bases: 2,
      active_base: "docentes",
      processing_mode: "independent_siblings",
      bases: { default: base("default"), docentes: base("docentes", { source_title: "Docentes 2026" }) },
    });
    await pintarSelector();
    const disparador = host.querySelector(".pulso-bases-inspector-trigger");
    expect(disparador?.querySelector("small")?.textContent).toBe("Base");
    expect(disparador?.querySelector(".pulso-bases-inspector-trigger-label")?.textContent).toBe("docentes");
  });

  test("selector y Estado del estudio llevan el alto y el radio del control de la banda", () => {
    const inspector = sinComentarios(readFileSync(resolve(__dirname, "../../../components/bases-inspector.css"), "utf8"));
    const selector = regla(inspector, ".pulso-bases-inspector-trigger.is-selector");
    expect(selector).toMatch(/min-height:\s*var\(--command-bar-control-height,/);
    expect(selector).toMatch(/border-radius:\s*var\(--command-bar-control-radius,/);

    const banda = sinComentarios(readFileSync(resolve(__dirname, "banda.css"), "utf8"));
    const estado = regla(banda, ".pulso-button.pulso-banda-estado");
    expect(estado).toMatch(/--pulso-button-height:\s*var\(--command-bar-control-height\);/);
    expect(estado).toMatch(/border-radius:\s*var\(--command-bar-control-radius\);/);
  });

  test("el selector va en una línea, con el rótulo en castellano normal delante del nombre", () => {
    const inspector = sinComentarios(readFileSync(resolve(__dirname, "../../../components/bases-inspector.css"), "utf8"));
    const copia = regla(inspector, ".pulso-bases-inspector-trigger-copy");
    expect(copia).not.toMatch(/flex-direction:\s*column/);
    expect(copia).toMatch(/align-items:\s*baseline;/);
    const rotulo = regla(inspector, ".pulso-bases-inspector-trigger-copy small");
    expect(rotulo).not.toMatch(/text-transform:\s*uppercase/);
    expect(rotulo).not.toMatch(/letter-spacing/);
  });
});
