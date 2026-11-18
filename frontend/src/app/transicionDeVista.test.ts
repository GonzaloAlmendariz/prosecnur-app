// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  instalarSimulacroDeTransicion,
  instalarTransicionQueLanza,
  retirarSimulacroDeTransicion,
} from "./transicionDeVista.simulacro";

type Modulo = typeof import("./transicionDeVista");

function simularMovimientoReducido(reducido: boolean) {
  vi.stubGlobal("matchMedia", (consulta: string) => ({
    matches: reducido && consulta.includes("reduce"),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function simularSoporte(registro: string[]) {
  const simulacro = instalarSimulacroDeTransicion(() => {
    registro.push(`inicia:${document.documentElement.dataset.transicionVista ?? ""}`);
  });
  return { llamadas: simulacro.llamadas, terminar: simulacro.terminar };
}

async function cargar(): Promise<Modulo> {
  vi.resetModules();
  return import("./transicionDeVista");
}

beforeEach(() => {
  simularMovimientoReducido(false);
});

afterEach(() => {
  retirarSimulacroDeTransicion();
  delete document.documentElement.dataset.transicionVista;
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("conTransicionDeVista", () => {
  test("sin soporte: ejecuta el cambio y no toca el documento", async () => {
    const { conTransicionDeVista } = await cargar();
    const cambio = vi.fn();
    const antes = vi.fn();
    conTransicionDeVista("abre-modulo", cambio, { antes });
    expect(cambio).toHaveBeenCalledTimes(1);
    expect(antes).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.transicionVista).toBeUndefined();
  });

  test("con soporte: pone el tipo, llama antes, cambio y despues en orden y limpia al terminar", async () => {
    const { conTransicionDeVista, nombrarParaTransicion } = await cargar();
    const registro: string[] = [];
    const { llamadas, terminar } = simularSoporte(registro);
    const tarjeta = document.createElement("div");
    document.body.appendChild(tarjeta);

    conTransicionDeVista("abre-modulo", () => registro.push("cambio"), {
      antes: () => {
        registro.push(`antes:${document.documentElement.dataset.transicionVista ?? ""}`);
        nombrarParaTransicion(tarjeta, "pulso-modulo");
      },
      despues: () => registro.push("despues"),
    });

    expect(llamadas()).toBe(1);
    expect(registro).toEqual(["antes:abre-modulo", "inicia:abre-modulo", "cambio", "despues"]);
    expect(document.documentElement.dataset.transicionVista).toBe("abre-modulo");
    expect(tarjeta.style.getPropertyValue("view-transition-name")).toBe("pulso-modulo");

    terminar();
    await vi.waitFor(() => expect(document.documentElement.dataset.transicionVista).toBeUndefined());
    expect(tarjeta.style.getPropertyValue("view-transition-name")).toBe("");
  });

  test("abrir un módulo: la tarjeta se nombra con el tipo puesto y la superficie nueva recién tras el cambio", async () => {
    const { conTransicionDeVista, cambiarTipoDeTransicion } = await cargar();
    const { terminar } = simularSoporte([]);
    const tipos: string[] = [];
    const leer = () => document.documentElement.dataset.transicionVista ?? "";
    conTransicionDeVista("abre-modulo", () => tipos.push(`cambio:${leer()}`), {
      antes: () => tipos.push(`antes:${leer()}`),
      despues: () => cambiarTipoDeTransicion("abre-modulo-fin"),
    });
    tipos.push(`fin del callback:${leer()}`);
    expect(tipos).toEqual(["antes:abre-modulo", "cambio:abre-modulo", "fin del callback:abre-modulo-fin"]);
    terminar();
    await vi.waitFor(() => expect(document.documentElement.dataset.transicionVista).toBeUndefined());
  });

  test("con una transición en curso, la siguiente corre directo", async () => {
    const { conTransicionDeVista } = await cargar();
    const { llamadas, terminar } = simularSoporte([]);
    conTransicionDeVista("cambia-modulo", () => undefined);
    const segundo = vi.fn();
    conTransicionDeVista("cambia-modulo", segundo);
    expect(segundo).toHaveBeenCalledTimes(1);
    expect(llamadas()).toBe(1);
    terminar();
    await vi.waitFor(() => expect(document.documentElement.dataset.transicionVista).toBeUndefined());
  });

  test("con movimiento reducido: ejecuta el cambio directo", async () => {
    simularMovimientoReducido(true);
    const { conTransicionDeVista } = await cargar();
    const { llamadas } = simularSoporte([]);
    const cambio = vi.fn();
    conTransicionDeVista("vuelve-home", cambio);
    expect(cambio).toHaveBeenCalledTimes(1);
    expect(llamadas()).toBe(0);
    expect(document.documentElement.dataset.transicionVista).toBeUndefined();
  });

  test("si startViewTransition lanza, el cambio corre igual y el documento queda limpio", async () => {
    const { conTransicionDeVista } = await cargar();
    instalarTransicionQueLanza();
    const cambio = vi.fn();
    conTransicionDeVista("abre-modulo", cambio);
    expect(cambio).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.transicionVista).toBeUndefined();
  });

  test("cambiarTipoDeTransicion solo actúa durante una transición", async () => {
    const { conTransicionDeVista, cambiarTipoDeTransicion } = await cargar();
    cambiarTipoDeTransicion("vuelve-home-fin");
    expect(document.documentElement.dataset.transicionVista).toBeUndefined();
    simularSoporte([]);
    conTransicionDeVista("vuelve-home", () => undefined, {
      despues: () => cambiarTipoDeTransicion("vuelve-home-fin"),
    });
    expect(document.documentElement.dataset.transicionVista).toBe("vuelve-home-fin");
  });
});

describe("esClicConModificador", () => {
  const base = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, defaultPrevented: false };
  test("un clic primario simple se intercepta", async () => {
    const { esClicConModificador } = await cargar();
    expect(esClicConModificador(base)).toBe(false);
  });
  test.each([
    ["cmd", { metaKey: true }],
    ["ctrl", { ctrlKey: true }],
    ["shift", { shiftKey: true }],
    ["alt", { altKey: true }],
    ["botón medio", { button: 1 }],
    ["ya atendido", { defaultPrevented: true }],
  ])("%s no se intercepta", async (_nombre, cambio) => {
    const { esClicConModificador } = await cargar();
    expect(esClicConModificador({ ...base, ...cambio })).toBe(true);
  });
});
