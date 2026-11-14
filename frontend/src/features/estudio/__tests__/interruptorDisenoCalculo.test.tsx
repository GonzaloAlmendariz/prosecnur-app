// @vitest-environment happy-dom
/**
 * Hallazgo H1 (decisión de Gonzalo, 2026-11-14): en la Ficha del estudio, Telefónico y Acreditación llevan el
 * interruptor "La muestra se diseña en Cálculo de muestra". Lo que se guarda es el `diseno` del perfil, que el
 * backend lee para abrir Cálculo (`calc-muestra`) o dejarlo cerrado (`cliente`).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { PlannerDiseno, PlannerEstado, PlannerTipoPerfil } from "../../../api/planner";

const llamadas: Array<{ seccion: string; valor: unknown }> = [];
let estadoInicial: PlannerEstado;

vi.mock("../../../api/planner", async (original) => {
  const real = await original<typeof import("../../../api/planner")>();
  return {
    ...real,
    apiPlannerEstado: vi.fn(async () => estadoInicial),
    apiPlannerDeclarar: vi.fn(async (seccion: string, valor: unknown) => {
      llamadas.push({ seccion, valor });
      return real.normalizarPlannerEstado({
        revision: 2,
        planner: { estudio: { nombre: "Estudio" }, perfiles: seccion === "perfiles" ? valor : [] },
        origen: { estudio: "declarado", perfiles: "declarado" },
      });
    }),
  };
});

import { normalizarPlannerEstado } from "../../../api/planner";
import FichaDelEstudio from "../FichaDelEstudio";

const ROTULO = "La muestra se diseña en Cálculo de muestra";

function estadoCon(tipo: PlannerTipoPerfil, diseno: PlannerDiseno): PlannerEstado {
  return normalizarPlannerEstado({
    revision: 1,
    planner: { estudio: { nombre: "Estudio" }, perfiles: [{ tipo, diseno, poblaciones: [{ id: "principal" }] }] },
    origen: { estudio: "declarado", perfiles: "declarado" },
  });
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  llamadas.length = 0;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
});

async function abrir(estado: PlannerEstado) {
  estadoInicial = estado;
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={["/?panel=estudio"]}>
        <FichaDelEstudio />
      </MemoryRouter>,
    );
  });
  await act(async () => { await Promise.resolve(); });
}

function interruptor(): HTMLButtonElement | null {
  const etiqueta = Array.from(document.querySelectorAll("label")).find((l) => l.textContent?.trim() === ROTULO);
  if (!etiqueta) return null;
  return document.getElementById(etiqueta.htmlFor) as HTMLButtonElement | null;
}

async function pulsar(el: HTMLElement) {
  await act(async () => { el.click(); });
  await act(async () => { await Promise.resolve(); });
}

function guardar(): HTMLButtonElement {
  const boton = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === "Guardar");
  if (!boton) throw new Error("sin botón Guardar");
  return boton as HTMLButtonElement;
}

function disenoGuardado(): unknown {
  const paso = llamadas.find((l) => l.seccion === "perfiles");
  return (paso?.valor as Array<{ diseno: unknown }> | undefined)?.[0]?.diseno;
}

describe("Ficha del estudio: interruptor del diseño en Cálculo de muestra", () => {
  test("un telefónico encendido guarda calc-muestra", async () => {
    await abrir(estadoCon("telefonico", "cliente"));
    const sw = interruptor();
    expect(sw?.getAttribute("role")).toBe("switch");
    expect(sw?.getAttribute("aria-checked")).toBe("false");
    expect(guardar().disabled).toBe(true);
    await pulsar(sw!);
    expect(interruptor()?.getAttribute("aria-checked")).toBe("true");
    await pulsar(guardar());
    expect(disenoGuardado()).toBe("calc-muestra");
  });

  test("una acreditación guardada con cliente pasa a calc-muestra", async () => {
    await abrir(estadoCon("acreditacion", "cliente"));
    expect(interruptor()?.getAttribute("aria-checked")).toBe("false");
    await pulsar(interruptor()!);
    await pulsar(guardar());
    expect(disenoGuardado()).toBe("calc-muestra");
  });

  test("apagarlo vuelve a cliente", async () => {
    await abrir(estadoCon("acreditacion", "calc-muestra"));
    expect(interruptor()?.getAttribute("aria-checked")).toBe("true");
    await pulsar(interruptor()!);
    await pulsar(guardar());
    expect(disenoGuardado()).toBe("cliente");
  });

  test("reabrir muestra el valor guardado", async () => {
    await abrir(estadoCon("telefonico", "calc-muestra"));
    expect(interruptor()?.getAttribute("aria-checked")).toBe("true");
  });

  test("aulas no lo muestra", async () => {
    await abrir(estadoCon("aulas", "calc-muestra"));
    expect(document.body.textContent).toContain("Tipo de estudio");
    expect(interruptor()).toBeNull();
  });
});
