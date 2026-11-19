// @vitest-environment happy-dom
// El panel "Configurar cuota" lo monta y lo quita de golpe su anfitrión: al irse deja una copia inerte del velo que
// hace la salida y se retira sola. Escape y clic fuera siguen siendo del panel.
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { normalizeMonitoreoCuotasEstado } from "../../../../api/monitoreoCuotas";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../../components/salidaDeModal";
import { AvanceCuotasPanel } from "./AvanceCuotasPanel";
import { borradorDeCuota } from "./avanceCuotasModelo";

const ESTADO = normalizeMonitoreoCuotasEstado({
  ok: true,
  avisos: [],
  publicos: [{ actor: "Docentes Campus", universo: 2599, efectivas: 481, meta: 811, variables: [{ variable: "Dedicación", categorias: 3 }] }],
  cuotas: [{
    id: "q1", actor: "Docentes Campus", variable: "Dedicación", cobertura: 0.312, universo: 2599, meta: 812, efectivas: 481,
    avance: 0.592, categorias_cumplidas: 0, categorias_total: 1, sin_dato: 0,
    categorias: [{ categoria: "TPA", universo: 1939, meta: 605, efectivas: 350, falta: 255, avance: 0.578, tasa: 0.18, estado: "en_curso" }],
  }],
});

// Las hojas no se cargan en vitest: se declara la animación de salida que el fantasma necesita para existir.
function declararAnimacionDeSalida() {
  const estilo = document.createElement("style");
  estilo.textContent = "[data-saliendo] { animation-name: salida-de-prueba; animation-duration: 1s; }";
  document.head.appendChild(estilo);
}

let host: HTMLDivElement;
let root: Root;
let cierres = 0;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  declararAnimacionDeSalida();
  cierres = 0;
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
  const [abierto, setAbierto] = useState(true);
  return (
    <>
      <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
      {abierto ? (
        <AvanceCuotasPanel
          borrador={borradorDeCuota(ESTADO.cuotas[0])} publicos={ESTADO.publicos} cuotas={ESTADO.cuotas}
          proponiendo={false} guardando={false} error="" panelProps={{ "data-pulso-panel": "cuota" }}
          onBorrador={() => undefined} onProponer={() => undefined} onGuardar={() => undefined} onQuitar={() => undefined}
          onCerrar={() => { cierres += 1; setAbierto(false); }}
        />
      ) : null}
    </>
  );
}

const velos = () => [...document.querySelectorAll<HTMLElement>(".mon-cuotas-velo")];

describe("AvanceCuotasPanel, salida", () => {
  test("abierto hay un solo velo, con su diálogo, y no hay copia", () => {
    act(() => root.render(<Anfitrion />));
    expect(velos()).toHaveLength(1);
    expect(document.querySelectorAll("[data-saliendo]")).toHaveLength(0);
    expect(document.querySelectorAll("[role='dialog']")).toHaveLength(1);
  });

  test("al cerrar queda una copia inerte que sale, sin diálogo ni dirección de panel, y se retira sola", () => {
    act(() => root.render(<Anfitrion />));
    act(() => { (document.querySelector("button[aria-label='Cerrar']") as HTMLButtonElement).click(); });
    const copia = document.querySelector<HTMLElement>("[data-saliendo]");
    expect(copia).not.toBeNull();
    expect(copia?.classList.contains("mon-cuotas-velo")).toBe(true);
    expect(copia?.getAttribute("aria-hidden")).toBe("true");
    expect(copia?.hasAttribute("data-pulso-panel")).toBe(false);
    expect(document.querySelectorAll("[role='dialog']")).toHaveLength(0);
    for (const hijo of Array.from(copia?.children ?? [])) expect(hijo.hasAttribute("inert")).toBe(true);
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 20); });
    expect(velos()).toHaveLength(0);
  });

  test("Escape cierra una sola vez y la copia no escucha teclas", () => {
    act(() => root.render(<Anfitrion />));
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(cierres).toBe(1);
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(cierres).toBe(1);
  });

  test("el clic sobre el velo cierra y no deja que el mousedown se lleve el foco devuelto al botón que abrió", () => {
    act(() => root.render(<Anfitrion />));
    const evento = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => { velos()[0].dispatchEvent(evento); });
    expect(cierres).toBe(1);
    expect(evento.defaultPrevented).toBe(true);
  });
});
