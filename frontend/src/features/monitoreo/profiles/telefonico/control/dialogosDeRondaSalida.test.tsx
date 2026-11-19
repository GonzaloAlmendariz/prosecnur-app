// @vitest-environment happy-dom
/**
 * Los diálogos de ronda nacen del control que los abrió y salen con animación (W13): el velo y el panel llevan la
 * marca de movimiento y, al desmontarse, queda un fantasma inerte que se retira solo.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../../../components/salidaDeModal";
import { DialogoNuevaRonda } from "./DialogoNuevaRonda";
import { DialogoPublicarRonda } from "./DialogoPublicarRonda";

vi.mock("../../../../../api/monitoreoTelefonico", () => ({
  apiSupervisionPreviaRonda: vi.fn(() => new Promise(() => undefined)),
  apiSupervisionNuevaRonda: vi.fn(),
  apiSupervisionPublicarRonda: vi.fn(),
}));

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

function Anfitrion({ cual }: { cual: "nueva" | "publicar" }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <MemoryRouter>
      <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
      {abierto && cual === "nueva" ? (
        <DialogoNuevaRonda numero={2} base={[]} nuevas={4} porcentajeInicial={30} onCerrar={() => setAbierto(false)} onHecha={() => undefined} />
      ) : null}
      {abierto && cual === "publicar" ? (
        <DialogoPublicarRonda numero={2} hoja={null} preguntas={[]} onCerrar={() => setAbierto(false)} onIrAFuentes={() => undefined} onHecha={() => undefined} />
      ) : null}
    </MemoryRouter>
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

describe.each([
  ["Nueva ronda", "nueva" as const],
  ["Publicar la ronda", "publicar" as const],
])("%s", (_nombre, cual) => {
  test("el velo y el panel llevan la marca de movimiento al abrir", () => {
    act(() => root.render(<Anfitrion cual={cual} />));
    abrir();
    const fondo = document.querySelector("[data-modal-propio='fondo']");
    expect(fondo).not.toBeNull();
    expect(fondo?.querySelector("[data-modal-propio='panel'][role='dialog']")).not.toBeNull();
  });

  test("al cerrar con Cancelar queda un fantasma que se retira y el foco vuelve al disparador", () => {
    act(() => root.render(<Anfitrion cual={cual} />));
    abrir();
    const cancelar = [...document.querySelectorAll("footer button")].find((b) => b.textContent === "Cancelar") as HTMLButtonElement;
    act(() => cancelar.click());
    expect(document.querySelector("[role='dialog']")).toBeNull();
    const fantasma = document.querySelector("[data-modal-propio='fondo'][data-saliendo]");
    expect(fantasma).not.toBeNull();
    expect(fantasma?.getAttribute("aria-hidden")).toBe("true");
    expect(document.activeElement).toBe(document.getElementById("abrir"));
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.querySelector("[data-saliendo]")).toBeNull();
  });

  test("Escape sigue cerrándolo", () => {
    act(() => root.render(<Anfitrion cual={cual} />));
    abrir();
    act(() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(document.querySelector("[role='dialog']")).toBeNull();
  });
});
