// @vitest-environment happy-dom
// Dimensiones, paso 2: con 65 listas el final de la lista quedaba en blanco casi tres segundos.
// Cada fila entraba con `animationDelay: i * 40ms` desde opacidad 0 y `fill-mode: both`, así que la
// fila 64 esperaba 2560 ms invisible, y el movimiento reducido acortaba la duración pero no el retraso
// (diagnóstico A2, sección 1). El mismo patrón estaba en el paso 3, el paso 4 y el árbol del paso 5.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { DimensionesEscalaDetectada } from "../../../../api/dashboard";

const escalas: DimensionesEscalaDetectada[] = Array.from({ length: 65 }, (_, i) => ({
  list_name: `lista_${String(i).padStart(2, "0")}`,
  n: 2,
  vars: [`p${i}a`, `p${i}b`],
  choices: [{ code: "1", label: "Sí" }, { code: "2", label: "No" }],
  es_default_evaluativa: i < 3,
}));

vi.mock("../../../../api/dashboard", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboard")>()),
  apiAnaliticaDimensionesDetect: vi.fn(async () => ({ escalas })),
}));
vi.mock("../../../../api/analitica", async (original) => ({
  ...(await original<typeof import("../../../../api/analitica")>()),
  apiAnaliticaVariables: vi.fn(async () => ({ variables: [] })),
}));

import { Step2_ListasEvaluativas } from "./Step2_ListasEvaluativas";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const DIMENSIONES = path.resolve(AQUI, "..");

/** El retraso más largo que el ratchet de movimiento deja escalonar (4 × 30 ms). */
const TOPE_MS = 90;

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
  document.body.innerHTML = "";
});

function ms(valor: string): number {
  const m = /(\d+(?:\.\d+)?)(ms|s)/.exec(valor);
  if (!m) return 0;
  return Number(m[1]) * (m[2] === "s" ? 1000 : 1);
}

/** Lo que una fila hereda de sus contenedores hasta el lienzo: retraso en línea y keyframe que parte de opacidad 0. */
function animacionEnLinea(el: HTMLElement): { retraso: number; desdeTransparente: boolean } {
  let retraso = 0;
  let desdeTransparente = false;
  for (let e: HTMLElement | null = el; e && e !== host; e = e.parentElement) {
    retraso = Math.max(retraso, ms(e.style.animationDelay));
    if (/pulso-lens-slide-in-kf/.test(e.style.animation)) desdeTransparente = true;
  }
  return { retraso, desdeTransparente };
}

describe("Dimensiones, paso 2 con 65 listas", () => {
  test("ninguna fila espera más del tope ni entra desde opacidad 0", async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={["/analitica"]}>
          <Step2_ListasEvaluativas />
        </MemoryRouter>,
      );
    });
    for (let i = 0; i < 50 && host.querySelectorAll('[aria-label^="Activar lista"]').length < 65; i += 1) {
      await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
    }
    const filas = [...host.querySelectorAll<HTMLElement>('[aria-label^="Activar lista"]')];
    expect(filas).toHaveLength(65);

    const lentas = filas
      .map((f, i) => ({ i, ...animacionEnLinea(f) }))
      .filter((f) => f.retraso > TOPE_MS || f.desdeTransparente);
    expect(lentas.map((f) => `fila ${f.i}: ${f.retraso} ms${f.desdeTransparente ? ", desde opacidad 0" : ""}`)).toEqual([]);

    // Solo las primeras filas escalonan; el orden declarado no pasa del tope.
    const ordenes = [...host.querySelectorAll<HTMLElement>("[data-orden]")].map((e) => Number(e.dataset.orden));
    expect(ordenes.every((n) => n * 30 <= TOPE_MS)).toBe(true);
  });
});

describe("Entrada escalonada de los pasos del asistente", () => {
  const ARCHIVOS = [
    "steps/Step2_ListasEvaluativas.tsx",
    "steps/Step3_Bloques.tsx",
    "steps/Step4_Indices.tsx",
    "shared/DiagramaArbol.tsx",
  ];
  const escalonadoSinTope = (fuente: string) =>
    /animationDelay\s*:/.test(fuente) || /pulso-lens-slide-in-kf/.test(fuente);

  test("el detector reconoce el patrón que prohíbe", () => {
    expect(escalonadoSinTope("animationDelay: `${i * 40}ms`")).toBe(true);
    expect(escalonadoSinTope("animation: `pulso-lens-slide-in-kf var(--anim-dur-med) both`")).toBe(true);
    expect(escalonadoSinTope('<li className="dimensiones-entra" data-orden={2}>')).toBe(false);
  });

  test.each(ARCHIVOS)("%s no escalona en línea", (archivo) => {
    const fuente = fs.readFileSync(path.join(DIMENSIONES, archivo), "utf8");
    expect(escalonadoSinTope(fuente)).toBe(false);
  });

  test("la entrada no parte de opacidad 0 y el movimiento reducido la quita", () => {
    const css = fs.readFileSync(path.join(DIMENSIONES, "dimensiones.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const kf = /@keyframes\s+dimensiones-entra-kf\s*\{\s*from\s*\{([^}]*)\}/.exec(css);
    expect(kf, "falta @keyframes dimensiones-entra-kf").not.toBeNull();
    const opacidad = /opacity\s*:\s*([\d.]+)/.exec(kf?.[1] ?? "");
    expect(Number(opacidad?.[1] ?? 1)).toBeGreaterThanOrEqual(0.4);
    const reducido = /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[^@]*\.dimensiones-entra[^{]*\{[^}]*animation\s*:\s*none/.exec(css);
    expect(reducido, "con movimiento reducido .dimensiones-entra va sin animación ni retraso").not.toBeNull();
    const retrasos = [...css.matchAll(/\.dimensiones-entra[^{]*\{[^}]*animation-delay\s*:\s*(\d+)ms/g)].map((m) => Number(m[1]));
    expect(retrasos.every((n) => n <= TOPE_MS)).toBe(true);
  });
});
