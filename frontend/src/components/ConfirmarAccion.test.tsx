// @vitest-environment happy-dom
/**
 * B13 (auditoría estética 2026-12-09): la confirmación de una acción que borra
 * o reemplaza tiene una sola forma en la app. Volver atrás a la izquierda, la
 * acción a la derecha en rojo relleno, y la causa en una frase. Con
 * `tono="modulo"` la acción no destruye y va en el acento del módulo.
 */
import { act } from "react";
import { afterEach, describe, expect, test } from "vitest";

import { pedirConfirmacion } from "./ConfirmarAccion";

async function asentar() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function botones(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>(".pulso-confirmar .pulso-dialog-footer button, .pulso-confirmar footer button"));
}

afterEach(async () => {
  const abierto = botones().find((b) => (b.textContent ?? "").trim() === "Cancelar");
  if (abierto) await act(async () => abierto.click());
  await asentar();
});

describe("ConfirmarAccion del kit", () => {
  test("una acción destructiva: causa, Cancelar primero y la acción en rojo relleno", async () => {
    let respuesta: boolean | null = null;
    await act(async () => {
      void pedirConfirmacion({ titulo: "Borrar el correo", causa: "Se pierden sus tres envíos.", accion: "Borrar" }).then((r) => {
        respuesta = r;
      });
    });
    await asentar();

    const raiz = document.querySelector(".pulso-confirmar");
    expect(raiz).not.toBeNull();
    expect(raiz?.querySelector(".pulso-confirmar-causa")?.textContent).toBe("Se pierden sus tres envíos.");
    const rotulos = botones().map((b) => (b.textContent ?? "").trim());
    expect(rotulos.indexOf("Cancelar")).toBeLessThan(rotulos.indexOf("Borrar"));
    const accion = botones().find((b) => (b.textContent ?? "").trim() === "Borrar");
    expect(accion?.className).toContain("pulso-button--danger-confirm");

    await act(async () => accion?.click());
    await asentar();
    expect(respuesta).toBe(true);
  });

  test("con tono modulo la acción no se pinta de peligro", async () => {
    await act(async () => {
      void pedirConfirmacion({ titulo: "Rehacer el plan", causa: "Se recalculan las asignaciones.", accion: "Rehacer", tono: "modulo" });
    });
    await asentar();
    const accion = botones().find((b) => (b.textContent ?? "").trim() === "Rehacer");
    expect(accion?.className).toContain("pulso-button--primary");
    expect(accion?.className).not.toContain("danger");
  });
});
