// @vitest-environment happy-dom
/**
 * Fuente sin declarar (checklist Procesamiento segunda pasada, X7). La fuente
 * empieza vacía; mientras lo esté, las notas al pie de Frecuencias y Cruces
 * avisan que los entregables saldrán sin la línea Fuente y llevan al campo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_CONFIG, normalizeAnaliticaConfig, useAnaliticaStore } from "../store";
import { NotasPieEditor } from "./NotasPieEditor";
import { DEFAULT_NOTAS_PIE, normalizeNotasPie } from "./notasPieModel";

const AVISO = "Sin fuente declarada: los entregables saldrán sin la línea Fuente.";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useAnaliticaStore.setState({ config: DEFAULT_CONFIG, hydrated: false, dirty: false });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function montar(variante: "frecuencias" | "cruces") {
  await act(async () => {
    root.render(<NotasPieEditor variante={variante} variables={[]} crucesVars={[]} abierta />);
  });
}

function campoFuente() {
  return host.querySelector('input[data-campo="fuente"]') as HTMLInputElement;
}

function botonIrAlCampo() {
  return Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Escribir la fuente");
}

describe("fuente sin declarar", () => {
  it("el default no trae fuente y una guardada se conserva", () => {
    expect(DEFAULT_NOTAS_PIE.fuente).toBe("");
    expect(DEFAULT_CONFIG.notas.fuente).toBe("");
    expect(normalizeNotasPie({}).fuente).toBe("");
    // Un estudio que guardó "Pulso PUCP" por el autosave sigue con esa fuente.
    expect(normalizeNotasPie({ fuente: "Pulso PUCP" }).fuente).toBe("Pulso PUCP");
    expect(normalizeAnaliticaConfig({ ...DEFAULT_CONFIG, notas: { ...DEFAULT_NOTAS_PIE, fuente: "Pulso PUCP" } }).notas.fuente)
      .toBe("Pulso PUCP");
  });

  it.each(["frecuencias", "cruces"] as const)("en %s avisa y el botón lleva al campo Fuente", async (variante) => {
    await montar(variante);
    expect(host.textContent).toContain(AVISO);
    expect(host.querySelector(".pulso-alert-warn")).not.toBeNull();
    const boton = botonIrAlCampo();
    expect(boton).toBeDefined();
    expect(document.activeElement).not.toBe(campoFuente());
    await act(async () => { boton!.click(); });
    expect(document.activeElement).toBe(campoFuente());
  });

  it("solo espacios cuenta como sin fuente", async () => {
    useAnaliticaStore.getState().setNotas({ fuente: "   " });
    await montar("frecuencias");
    expect(host.textContent).toContain(AVISO);
  });

  it("con fuente declarada no hay aviso", async () => {
    useAnaliticaStore.getState().setNotas({ fuente: "Encuesta 2026" });
    await montar("frecuencias");
    expect(host.textContent).not.toContain(AVISO);
    expect(botonIrAlCampo()).toBeUndefined();
    expect(campoFuente().value).toBe("Encuesta 2026");
  });
});
