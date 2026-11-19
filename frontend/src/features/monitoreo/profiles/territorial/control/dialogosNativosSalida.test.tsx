// @vitest-environment happy-dom
/**
 * Los diálogos nativos de Monitoreo territorial (anular y manzana en uso) nacen del control que los abrió y salen con
 * animación (W13). Un `<dialog>` cerrado deja un fantasma inerte con una copia del panel y de lo tecleado.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../../../components/salidaDeModal";
import { DialogoDeAnulacion } from "./DialogoDeAnulacion";
import { DialogoDeManzanaEnUso } from "../avance/DialogoDeManzanaEnUso";

vi.mock("../../../../../api/client", async (original) => ({
  ...(await original<typeof import("../../../../../api/client")>()),
  apiMonitoreoTerritorialProductionAnnulmentPreview: vi.fn(() => new Promise(() => undefined)),
  apiMonitoreoTerritorialProductionAnnulmentApply: vi.fn(),
  apiMonitoreoTerritorialManzanaEnUso: vi.fn(),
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

function Anfitrion({ cual }: { cual: "anular" | "manzana" }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
      {abierto && cual === "anular" ? (
        <DialogoDeAnulacion
          pedido={{ alcance: "caso", responseId: "r1", rotulo: "Caso 1" }}
          phase="field"
          panel={{ "data-pulso-panel": "anular" }}
          onCerrar={() => setAbierto(false)}
          onAplicada={() => undefined}
        />
      ) : null}
      {abierto && cual === "manzana" ? (
        <DialogoDeManzanaEnUso
          clave="sustituir"
          umpId="u1"
          rotulo="UMP 1"
          uso={null}
          opciones={[]}
          fase="field"
          panel={{ "data-pulso-panel": "manzana" }}
          onCerrar={() => setAbierto(false)}
          onHecho={() => undefined}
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

describe.each([
  ["Anular", "anular" as const],
  ["Manzana en uso", "manzana" as const],
])("%s", (_nombre, cual) => {
  test("el dialog nativo lleva la marca de movimiento y queda abierto", () => {
    act(() => root.render(<Anfitrion cual={cual} />));
    abrir();
    const dialogo = document.querySelector("dialog[data-modal-propio='panel']");
    expect(dialogo).not.toBeNull();
    expect(dialogo?.hasAttribute("open")).toBe(true);
  });

  test("un evento close con el dialog abierto (cierre y reapertura de StrictMode) no lo cierra; uno con el dialog cerrado sí", () => {
    act(() => root.render(<Anfitrion cual={cual} />));
    abrir();
    const dialogo = document.querySelector("dialog") as HTMLDialogElement;
    act(() => { dialogo.dispatchEvent(new Event("close")); });
    expect(document.querySelector("dialog")).not.toBeNull();
    act(() => { dialogo.close(); });
    expect(document.querySelector("dialog")).toBeNull();
  });

  test("al cerrar deja un fantasma con lo tecleado y se retira solo", () => {
    act(() => root.render(<Anfitrion cual={cual} />));
    abrir();
    const motivo = document.querySelector("dialog textarea") as HTMLTextAreaElement;
    motivo.value = "motivo escrito";
    const cancelar = [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "Cancelar") as HTMLButtonElement;
    act(() => cancelar.click());
    expect(document.querySelector("dialog")).toBeNull();
    const fantasma = document.querySelector(".pulso-modal-propio-fantasma[data-saliendo]");
    expect(fantasma).not.toBeNull();
    expect(fantasma?.querySelector("textarea")?.textContent).toBe("motivo escrito");
    expect(fantasma?.querySelector("[data-pulso-panel]")).toBeNull();
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.querySelector("[data-saliendo]")).toBeNull();
  });
});
