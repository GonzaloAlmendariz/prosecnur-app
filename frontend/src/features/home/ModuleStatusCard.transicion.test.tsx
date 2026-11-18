// @vitest-environment happy-dom
/**
 * La tarjeta del Home abre su módulo con una transición de vista cuando el
 * navegador la soporta, y navega igual cuando no. La geometría del morph se
 * mira en el navegador: happy-dom no pinta.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PROSECNUR_PRIMARY_ACTIVE_MODULES } from "../../lib/modules";
import type { ModuleCardView } from "./moduleCardModel";
import {
  instalarSimulacroDeTransicion,
  retirarSimulacroDeTransicion,
} from "../../app/transicionDeVista.simulacro";

vi.mock("./importEnCurso", () => ({ useImportEnCurso: () => null }));

const { ModuleStatusCard } = await import("./ModuleStatusCard");

const modulo = PROSECNUR_PRIMARY_ACTIVE_MODULES.find((item) => item.slug === "monitoreo")
  ?? PROSECNUR_PRIMARY_ACTIVE_MODULES[0];

const vista: ModuleCardView = {
  state: "active",
  statusLabel: "En curso",
  viz: { kind: "stat", value: "12", label: "casos" },
  sub: "",
  facts: [],
  action: { label: "Abrir", route: modulo.to },
};

let host: HTMLDivElement;
let root: Root;

function Ruta() {
  const location = useLocation();
  return <output data-ruta>{location.pathname}</output>;
}

function montar() {
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route
            path="/"
            element={<ModuleStatusCard module={modulo} view={vista} index={0} onRequestRemove={() => undefined} />}
          />
          <Route path="*" element={<Ruta />} />
        </Routes>
      </MemoryRouter>,
    ),
  );
}

function entrar() {
  const boton = host.querySelector<HTMLButtonElement>(".home-mc-enter");
  expect(boton).not.toBeNull();
  act(() => boton?.click());
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: false,
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  retirarSimulacroDeTransicion();
  delete document.documentElement.dataset.transicionVista;
  vi.unstubAllGlobals();
});

describe("tarjeta del Home y transición de vista", () => {
  test("la raíz declara el módulo que representa", () => {
    montar();
    expect(host.querySelector(`.home-mc-card[data-tarjeta-modulo="${modulo.slug}"]`)).not.toBeNull();
  });

  test("sin soporte: el clic navega al módulo", () => {
    montar();
    entrar();
    expect(host.querySelector("[data-ruta]")?.textContent).toBe(modulo.to);
  });

  test("con soporte: nombra la tarjeta antes de capturar y navega dentro de la transición", async () => {
    let nombreAlIniciar = "";
    const { terminar } = instalarSimulacroDeTransicion(() => {
      nombreAlIniciar = host.querySelector<HTMLElement>(".home-mc-card")
        ?.style.getPropertyValue("view-transition-name") ?? "";
    });
    montar();
    entrar();
    expect(nombreAlIniciar).toBe("pulso-modulo");
    // La superficie nueva recibe el nombre recién con el DOM del módulo escrito.
    expect(document.documentElement.dataset.transicionVista).toBe("abre-modulo-fin");
    expect(host.querySelector("[data-ruta]")?.textContent).toBe(modulo.to);
    await act(async () => {
      terminar();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(document.documentElement.dataset.transicionVista).toBeUndefined());
  });
});
