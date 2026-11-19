// @vitest-environment happy-dom
/**
 * El diálogo del ciclo de vida del proyecto nace del control que lo abrió y sale con animación (W13).
 */
import { act, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../components/salidaDeModal";
import ProjectLifecycleDialog from "../ProjectLifecycleDialog";

// Las hojas no se cargan en vitest: se declara la animación de salida que el fantasma necesita para existir.
function declararAnimacionDeSalida() {
  const estilo = document.createElement("style");
  estilo.textContent = "[data-saliendo] { animation-name: salida-de-prueba; animation-duration: 1s; }";
  document.head.appendChild(estilo);
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  declararAnimacionDeSalida();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  host.remove();
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

function Anfitrion() {
  const [abierto, setAbierto] = useState(false);
  const noop = () => undefined;
  return (
    <>
      <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
      {abierto ? createPortal(
        <ProjectLifecycleDialog
          intent="manage"
          projectName="Egresados"
          projectPath="/ruta/Egresados.pulso"
          dirty
          lastSavedAt={null}
          busy={false}
          action={null}
          error=""
          notice=""
          onCancel={() => setAbierto(false)}
          onSave={noop}
          onSaveAs={noop}
          onSaveAndContinue={noop}
          onContinueWithoutSave={noop}
        />,
        document.body,
      ) : null}
    </>
  );
}

function abrir() {
  const boton = document.getElementById("abrir") as HTMLButtonElement;
  act(() => {
    boton.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    boton.focus();
    boton.click();
  });
}

describe("ProjectLifecycleDialog, entrada y salida", () => {
  test("el velo y el panel llevan la marca de movimiento", () => {
    act(() => root.render(<Anfitrion />));
    abrir();
    const fondo = document.querySelector("[data-modal-propio='fondo'][role='dialog']");
    expect(fondo).not.toBeNull();
    expect(fondo?.querySelector("[data-modal-propio='panel']")).not.toBeNull();
  });

  test("Cancelar deja un fantasma, devuelve el foco al disparador y se retira solo", () => {
    act(() => root.render(<Anfitrion />));
    abrir();
    const cancelar = [...document.querySelectorAll("footer button")].find((b) => b.textContent === "Cancelar") as HTMLButtonElement;
    act(() => cancelar.click());
    expect(document.querySelector("[role='dialog']")).toBeNull();
    expect(document.querySelector("[data-modal-propio='fondo'][data-saliendo]")?.textContent).toContain("Egresados");
    expect(document.activeElement).toBe(document.getElementById("abrir"));
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.querySelector("[data-saliendo]")).toBeNull();
  });

  test("Escape sigue cerrándolo", () => {
    act(() => root.render(<Anfitrion />));
    abrir();
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });
});
