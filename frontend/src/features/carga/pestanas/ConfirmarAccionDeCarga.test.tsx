// @vitest-environment happy-dom
/**
 * C-11 (segunda pasada de Procesamiento): las confirmaciones destructivas de
 * Carga usan el Dialog del kit y no `window.confirm`. Se prueba el pedido
 * imperativo (acción, Cancelar, Escape y foco de vuelta) y que las acciones
 * de Carga lo usan: con Cancelar no se llama a la API; con la acción, sí.
 */
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({
  apiQuitarInstrumento: vi.fn(async () => undefined),
  apiQuitarData: vi.fn(async () => undefined),
  apiCargaMonitoreoHandoffPromote: vi.fn(async () => ({ data: { n_filas: 10 }, filter_report: {} })),
}));

vi.mock("../../../api/client", async (original) => ({
  ...(await original<typeof import("../../../api/client")>()),
  ...api,
}));

import { confirmacionDeQuitar, quitarInsumo, type EfectosDeInsumos } from "./accionesDeInsumos";
import { pedirConfirmacionDeCarga } from "./ConfirmarAccionDeCarga";
import { confirmacionDeTraer, traerTrabajoDeCampo } from "./traerTrabajoDeCampo";

const leer = (ruta: string) => fs.readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), "utf8");

async function asentar() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function dialogo(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".pulso-confirmar-carga");
}

function boton(nombre: string): HTMLButtonElement {
  const encontrado = Array.from(document.querySelectorAll<HTMLButtonElement>(".pulso-confirmar-carga button")).find(
    (b) => (b.textContent ?? "").trim() === nombre,
  );
  if (!encontrado) throw new Error(`no hay botón "${nombre}"`);
  return encontrado;
}

async function pulsar(nombre: string) {
  await act(async () => {
    boton(nombre).click();
  });
  await asentar();
}

function efectos(): EfectosDeInsumos {
  return {
    setError: vi.fn(),
    setBusy: vi.fn(),
    setInstrumento: vi.fn(),
    setEstructura: vi.fn(),
    setDataPreview: vi.fn(),
    setCambiosRespuestas: vi.fn(),
    setChoiceMappingReview: vi.fn(),
    refresh: vi.fn(async () => undefined),
    leerRevision: vi.fn(async () => undefined),
  };
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.clearAllMocks();
  vi.stubGlobal("confirm", vi.fn(() => true));
});

afterEach(async () => {
  // Un pedido que quedó abierto se cancela; el diálogo sale del documento por React, no a mano.
  if (dialogo()) await pulsar("Cancelar");
  document.querySelectorAll("[data-disparador]").forEach((e) => e.remove());
  vi.unstubAllGlobals();
});

/** Arranca una acción que pide confirmación, dentro de `act`, y espera a que el diálogo se pinte. */
async function iniciar<T>(accion: () => Promise<T>): Promise<{ promesa: Promise<T> }> {
  let promesa: Promise<T> | undefined;
  await act(async () => {
    promesa = accion();
  });
  if (!promesa) throw new Error("la acción no arrancó");
  await asentar();
  // En un objeto: devolver la promesa sola la encadenaría y se esperaría la respuesta del diálogo.
  return { promesa };
}

describe("Confirmaciones de Carga con el Dialog del kit (C-11)", () => {
  test("ninguna acción de Carga usa window.confirm", () => {
    for (const ruta of ["./accionesDeInsumos.ts", "./traerTrabajoDeCampo.ts", "./traslado/TrasladoPorPublico.tsx"]) {
      expect(leer(ruta), ruta).not.toMatch(/window\.confirm|\bconfirm\(/);
    }
  });

  test("quitar el formulario abre el diálogo de peligro y Cancelar no llama a la API", async () => {
    const disparador = document.createElement("button");
    disparador.textContent = "Quitar";
    disparador.setAttribute("data-disparador", "");
    document.body.appendChild(disparador);
    disparador.focus();

    let terminado = false;
    void (await iniciar(() => quitarInsumo("xlsform", efectos()))).promesa.then(() => { terminado = true; });

    expect(window.confirm).not.toHaveBeenCalled();
    const d = dialogo();
    expect(d).not.toBeNull();
    expect(d?.getAttribute("role")).toBe("dialog");
    expect(d?.textContent).toContain("Quitar el formulario");
    expect(d?.textContent).toContain("Se vacían el formulario, su lectura, las respuestas y el estudio.");
    expect(d?.querySelector(".pulso-dialog__tile--peligro")).not.toBeNull();
    expect(boton("Quitar el formulario").className).toContain("pulso-button--danger-confirm");
    expect(d?.contains(document.activeElement)).toBe(true);

    await pulsar("Cancelar");
    expect(terminado).toBe(true);
    expect(api.apiQuitarInstrumento).not.toHaveBeenCalled();
    expect(dialogo()).toBeNull();
    expect(document.activeElement).toBe(disparador);
  });

  test("quitar las respuestas con la acción roja llama a la API y vacía la vista", async () => {
    const e = efectos();
    const { promesa: hecho } = await iniciar(() => quitarInsumo("data", e));
    expect(dialogo()?.textContent).toContain("El formulario sigue cargado");
    await pulsar("Quitar las respuestas");
    await hecho;
    expect(api.apiQuitarData).toHaveBeenCalledTimes(1);
    expect(e.setDataPreview).toHaveBeenCalledWith(null);
    expect(e.refresh).toHaveBeenCalled();
  });

  test("Escape responde como Cancelar", async () => {
    const { promesa: respuesta } = await iniciar(() => pedirConfirmacionDeCarga(confirmacionDeQuitar("data")));
    await act(async () => {
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    });
    await expect(respuesta).resolves.toBe(false);
  });

  test("traer el trabajo de campo sobre una base pide reemplazarla y, confirmado, la trae", async () => {
    const setAviso = vi.fn();
    const { promesa: hecho } = await iniciar(() => traerTrabajoDeCampo({
      traspaso: {
        source: { label: "Campo territorial" },
        counts: { processable: 1240 },
        existing_base: { present: true, n_filas: 1283 },
      } as unknown as Parameters<typeof traerTrabajoDeCampo>[0]["traspaso"],
      perfil: "territorial",
      fuenteSeleccionada: null,
      setError: vi.fn(),
      setBusy: vi.fn(),
      setAviso,
      refresh: vi.fn(async () => undefined),
      leerRevision: vi.fn(async () => undefined),
    }));
    expect(dialogo()?.textContent).toContain("Reemplazar la base con el trabajo de campo");
    expect(dialogo()?.textContent).toContain('"Campo territorial" trae 1,240 respuestas procesables. Reemplazan la base actual de 1,283 filas.');
    expect(api.apiCargaMonitoreoHandoffPromote).not.toHaveBeenCalled();
    await pulsar("Reemplazar la base");
    await hecho;
    expect(api.apiCargaMonitoreoHandoffPromote).toHaveBeenCalledTimes(1);
    expect(setAviso).toHaveBeenLastCalledWith(expect.stringContaining("10 respuestas traídas"));
  });
});

describe("textos de las confirmaciones", () => {
  test("sin base previa, traer no es destructivo: acción en el acento del módulo", () => {
    expect(confirmacionDeTraer({ fuente: "", procesables: 1, filasDeLaBaseActual: null })).toEqual({
      titulo: "Traer el trabajo de campo",
      causa: "El trabajo de campo trae 1 respuesta procesable. Se crea la base de procesamiento con esta fuente.",
      accion: "Traer las respuestas",
      tono: "modulo",
    });
  });

  test("reemplazar concuerda con el número", () => {
    expect(confirmacionDeTraer({ fuente: "Ronda 1", procesables: 2, filasDeLaBaseActual: 1 }).causa)
      .toBe('"Ronda 1" trae 2 respuestas procesables. Reemplazan la base actual de 1 fila.');
  });
});
