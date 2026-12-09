// @vitest-environment happy-dom
// Ítem 126: las dos confirmaciones del editor con el diálogo real del kit.
import { act } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  CONFIRMAR_CERRAR_IMPORTACION,
  CONFIRMAR_FORMULARIO_NUEVO,
  seguirSiConfirma,
} from "./confirmacionesDelEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function asentar() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function boton(rotulo: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".pulso-confirmar button"))
    .find((b) => (b.textContent ?? "").trim() === rotulo);
}

async function abrir(confirmacion: typeof CONFIRMAR_FORMULARIO_NUEVO) {
  let respuesta: boolean | null = null;
  await act(async () => {
    void seguirSiConfirma(true, confirmacion).then((r) => { respuesta = r; });
  });
  await asentar();
  return () => respuesta;
}

afterEach(async () => {
  const abierto = boton("Cancelar");
  if (abierto) await act(async () => abierto.click());
  await asentar();
});

describe("confirmaciones del editor (ítem 126)", () => {
  test("sin cambios no se pregunta", async () => {
    const pedir = vi.fn(async () => false);
    expect(await seguirSiConfirma(false, CONFIRMAR_FORMULARIO_NUEVO, pedir)).toBe(true);
    expect(pedir).not.toHaveBeenCalled();
  });

  test("formulario nuevo con cambios: Cancelar no sigue, la acción sí", async () => {
    let leer = await abrir(CONFIRMAR_FORMULARIO_NUEVO);
    expect(document.querySelector(".pulso-confirmar-causa")?.textContent).toBe(CONFIRMAR_FORMULARIO_NUEVO.causa);
    await act(async () => boton("Cancelar")?.click());
    await asentar();
    expect(leer()).toBe(false);

    leer = await abrir(CONFIRMAR_FORMULARIO_NUEVO);
    await act(async () => boton("Empezar uno nuevo")?.click());
    await asentar();
    expect(leer()).toBe(true);
  });

  test("cerrar la importación con Escape no descarta lo configurado", async () => {
    const leer = await abrir(CONFIRMAR_CERRAR_IMPORTACION);
    expect(boton("Cerrar y descartar")).toBeDefined();
    const foco = document.activeElement ?? document.body;
    await act(async () => {
      foco.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    await asentar();
    expect(leer()).toBe(false);
    expect(document.querySelector(".pulso-confirmar")).toBeNull();
  });
});
