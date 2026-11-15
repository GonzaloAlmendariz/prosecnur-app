// @vitest-environment happy-dom
// X10 (1): con varias bases, el chip y el menú de la banda no llaman "Base única" a la principal.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EstudioBase, EstudioPayload } from "../api/estudio";

function base(nombre: string, extra: Partial<EstudioBase> = {}): EstudioBase {
  return {
    nombre,
    xlsform_file_id: `x-${nombre}`,
    data_file_id: `d-${nombre}`,
    data_ext: "xlsx",
    n_filas: 10,
    n_columnas: 5,
    added_at: "2026-11-13",
    ...extra,
  };
}

const ESTUDIO: EstudioPayload = {
  nombre: "Estudio",
  processing_mode: "multibase",
  active_base: "default",
  n_bases: 2,
  max_bases: 10,
  bases: {
    default: base("default", { data_file_name: "Encuesta hogares.xlsx" }),
    rpt_hhmnames: base("rpt_hhmnames", { repeat_group: "rpt_hhmnames", parent_base: "default" }),
  },
} as EstudioPayload;

vi.mock("../api/client", () => ({
  apiEstudioGet: vi.fn(async () => ESTUDIO),
  apiEstudioActiveBaseSet: vi.fn(),
}));
vi.mock("../lib/SessionContext", () => ({ useSession: () => ({ refresh: async () => undefined }) }));

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("selector de base de la banda con varias bases", () => {
  it("el chip nombra la base principal por su archivo y no como Base única", async () => {
    const { ChromeBaseSelector } = await import("./ChromeBaseSelector");
    await act(async () => {
      root.render(<ChromeBaseSelector />);
    });
    await act(async () => { await Promise.resolve(); });
    const chip = host.querySelector(".pulso-bases-inspector-trigger-label");
    expect(chip?.textContent).toBe("Encuesta hogares");
    expect(host.textContent).not.toContain("Base única");
  });

  it("el menú tampoco llama Base única a la principal", async () => {
    const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
    const etiquetas = basesDesdeEstudio(ESTUDIO).map((b) => b.etiqueta);
    expect(etiquetas).not.toContain("Base única");
    expect(etiquetas[0]).toBe("Encuesta hogares");
  });

  it("con una sola base sigue diciendo Base única", async () => {
    const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
    const sola = { ...ESTUDIO, n_bases: 1, bases: { default: base("default", { data_file_name: "Encuesta hogares.xlsx" }) } };
    expect(basesDesdeEstudio(sola).map((b) => b.etiqueta)).toEqual(["Base única"]);
  });
});
