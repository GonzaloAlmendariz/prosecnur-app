// @vitest-environment happy-dom
/**
 * El diálogo de la Matriz PULSO nace del control que lo abrió y sale con animación (W13).
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../components/salidaDeModal";
import { MatrizPulsoDialog } from "./MatrizPulsoDialog";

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
  return (
    <>
      <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
      {abierto ? (
        <MatrizPulsoDialog
          fileName="matriz.xlsx"
          audiences={["Estudiantes", "Docentes"]}
          existingCount={0}
          maxForms={10}
          onCancel={() => setAbierto(false)}
          onConfirm={() => undefined}
        />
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

describe("MatrizPulsoDialog, entrada y salida", () => {
  test("el velo y el panel llevan la marca de movimiento", () => {
    act(() => root.render(<Anfitrion />));
    abrir();
    const fondo = document.querySelector("[data-modal-propio='fondo'][role='dialog']");
    expect(fondo).not.toBeNull();
    expect(fondo?.querySelector("[data-modal-propio='panel']")).not.toBeNull();
  });

  test("Escape deja un fantasma, devuelve el foco al disparador y se retira solo", () => {
    act(() => root.render(<Anfitrion />));
    abrir();
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(document.querySelector("[role='dialog']")).toBeNull();
    expect(document.querySelector("[data-modal-propio='fondo'][data-saliendo]")?.textContent).toContain("Matriz PULSO IAC-CINDA");
    expect(document.activeElement).toBe(document.getElementById("abrir"));
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.querySelector("[data-saliendo]")).toBeNull();
  });
});
