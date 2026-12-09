// @vitest-environment happy-dom
// Revisión del PR 43 (2026-12-09): con la fórmula que se guarda al escribir, (1) un cálculo vacío cerraba el campo en la
// primera pausa porque dejaba de estar vacío, y (2) Deshacer volvía a guardarse solo porque el borrador seguía vivo.
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { acnur } from "../reglas/acnurEs.fixture";
import { ESPERA_AL_ESCRIBIR_MS } from "../kit/formulaAlEscribir";
import { PestanaCalculos } from "./PestanaCalculos";
import type { BuilderStructure } from "../types";

const A = acnur();
const objetivo = A.structure.outline.find((n) => n.kind === "calculate")!;

function conFormula(s: BuilderStructure, f: string): BuilderStructure {
  return { ...s, outline: s.outline.map((n) => (n.rowIndex === objetivo.rowIndex ? { ...n, calculation: f } : n)) };
}

let deshacer: (() => void) | null = null;

function Banco({ inicial }: { inicial: string }) {
  const [historia, setHistoria] = useState<string[]>([inicial]);
  const actual = historia[historia.length - 1]!;
  deshacer = () => setHistoria((h) => (h.length > 1 ? h.slice(0, -1) : h));
  return (
    <PestanaCalculos
      structure={conFormula(A.structure, actual)}
      scope={A.base}
      catalogs={A.catalogs}
      seleccionada={objetivo.name}
      onSeleccionar={() => {}}
      onEditar={() => {}}
      onCampo={(_fila, campo, valor) => { if (campo === "calculation") setHistoria((h) => [...h, valor]); }}
    />
  );
}

async function aExpresion(host: HTMLElement) {
  const boton = [...host.querySelectorAll("button, [role=radio], [role=tab]")].find((b) => b.textContent?.trim() === "Expresión XLSForm") as HTMLElement | undefined;
  expect(boton).toBeDefined();
  await act(async () => { boton!.click(); });
}

function escribir(campo: HTMLTextAreaElement, valor: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  set.call(campo, valor);
  campo.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("fórmula al escribir en Cálculos", () => {
  let host: HTMLDivElement;
  beforeEach(() => { vi.useFakeTimers(); host = document.createElement("div"); document.body.appendChild(host); });
  afterEach(() => { vi.useRealTimers(); host.remove(); deshacer = null; });

  test("un cálculo vacío sigue con el campo abierto después de guardarse", async () => {
    const root = createRoot(host);
    await act(async () => { root.render(<Banco inicial="" />); });
    await aExpresion(host);
    const campo = host.querySelector<HTMLTextAreaElement>("#xfp-formula-campo");
    expect(campo).not.toBeNull();
    await act(async () => { escribir(campo!, "1 + 1"); });
    await act(async () => { vi.advanceTimersByTime(ESPERA_AL_ESCRIBIR_MS + 50); });
    expect(host.querySelector("#xfp-formula-campo")).not.toBeNull();
    await act(async () => { root.unmount(); });
  });

  test("Deshacer no vuelve a guardar el borrador", async () => {
    const root = createRoot(host);
    await act(async () => { root.render(<Banco inicial="1" />); });
    const editar = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Editar la fórmula"));
    expect(editar).toBeDefined();
    await act(async () => { editar!.click(); });
    await aExpresion(host);
    const campo = host.querySelector<HTMLTextAreaElement>("#xfp-formula-campo")!;
    await act(async () => { escribir(campo, "2 + 2"); });
    await act(async () => { vi.advanceTimersByTime(ESPERA_AL_ESCRIBIR_MS + 50); });
    await act(async () => { deshacer!(); });
    await act(async () => { vi.advanceTimersByTime(ESPERA_AL_ESCRIBIR_MS * 3); });
    expect(host.querySelector<HTMLTextAreaElement>("#xfp-formula-campo")?.value).toBe("1");
    await act(async () => { root.unmount(); });
  });
});
