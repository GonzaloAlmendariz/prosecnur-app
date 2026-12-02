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
    rpt_hhmnames: base("rpt_hhmnames", { repeat_group: "rpt_hhmnames", parent_base: "default", rol: "tabla_dependiente" }),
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
      root.render(<ChromeBaseSelector conTablas />);
    });
    await act(async () => { await Promise.resolve(); });
    const chip = host.querySelector(".pulso-bases-inspector-trigger-label");
    expect(chip?.textContent).toBe("Encuesta hogares");
    expect(host.textContent).not.toContain("Base única");
  });

  it("el menú tampoco llama Base única a la principal", async () => {
    const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
    const etiquetas = basesDesdeEstudio(ESTUDIO, { conTablas: true }).map((b) => b.etiqueta);
    expect(etiquetas).not.toContain("Base única");
    expect(etiquetas[0]).toBe("Encuesta hogares");
  });

  it("con una sola base sigue diciendo Base única", async () => {
    const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
    const sola = { ...ESTUDIO, n_bases: 1, bases: { default: base("default", { data_file_name: "Encuesta hogares.xlsx" }) } };
    expect(basesDesdeEstudio(sola).map((b) => b.etiqueta)).toEqual(["Base única"]);
  });

  // ADR 0157: la tabla de un grupo que se repite no es otra base.
  it("sin conTablas, una encuesta con su tabla no muestra selector", async () => {
    const { ChromeBaseSelector } = await import("./ChromeBaseSelector");
    await act(async () => {
      root.render(<ChromeBaseSelector />);
    });
    await act(async () => { await Promise.resolve(); });
    expect(host.querySelector(".pulso-bases-inspector-trigger-label")).toBeNull();
  });

  it("sin conTablas, el menú lista solo las encuestas", async () => {
    const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
    expect(basesDesdeEstudio(ESTUDIO).map((b) => b.nombre)).toEqual(["default"]);
    const tabla = basesDesdeEstudio(ESTUDIO, { conTablas: true }).find((b) => b.nombre === "rpt_hhmnames");
    expect(tabla?.repeat).toBe("rpt_hhmnames");
  });

  it("si la base activa quedó en la tabla, el selector la muestra y deja volver a la encuesta", async () => {
    const previa = ESTUDIO.active_base;
    ESTUDIO.active_base = "rpt_hhmnames";
    try {
      const { ChromeBaseSelector } = await import("./ChromeBaseSelector");
      await act(async () => {
        root.render(<ChromeBaseSelector />);
      });
      await act(async () => { await Promise.resolve(); });
      const chip = host.querySelector(".pulso-bases-inspector-trigger-label");
      expect(chip).not.toBeNull();
      expect(chip?.textContent).not.toBe("Encuesta hogares");
      const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
      expect(basesDesdeEstudio(ESTUDIO, { incluir: "rpt_hhmnames" }).map((b) => b.nombre)).toEqual(["default", "rpt_hhmnames"]);
    } finally {
      ESTUDIO.active_base = previa;
    }
  });

  it("con dos encuestas y la activa en la tabla, el chip nombra la tabla y no la primera encuesta", async () => {
    const previa = { active_base: ESTUDIO.active_base, bases: ESTUDIO.bases };
    ESTUDIO.bases = { ...ESTUDIO.bases, docentes: base("docentes", { data_file_name: "Encuesta docentes.xlsx", rol: "principal" }) };
    ESTUDIO.active_base = "rpt_hhmnames";
    try {
      const { ChromeBaseSelector } = await import("./ChromeBaseSelector");
      const { basesDesdeEstudio } = await import("./BasesInspectorMenu");
      await act(async () => {
        root.render(<ChromeBaseSelector />);
      });
      await act(async () => { await Promise.resolve(); });
      const esperada = basesDesdeEstudio(ESTUDIO, { incluir: "rpt_hhmnames" }).find((b) => b.nombre === "rpt_hhmnames")?.etiqueta;
      expect(esperada).toBeTruthy();
      expect(host.querySelector(".pulso-bases-inspector-trigger-label")?.textContent).toBe(esperada);
    } finally {
      ESTUDIO.active_base = previa.active_base;
      ESTUDIO.bases = previa.bases;
    }
  });
});
