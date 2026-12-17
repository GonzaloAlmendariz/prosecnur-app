// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTableroStore } from "../../estado/useTableroStore";
import type { Tablero } from "../../modelo/tipos";
import { tableroDePrueba } from "../../recorridos/recorridosDePrueba";
import { GaleriaDeApariencia } from "./GaleriaDeApariencia";
import { usePreviaDeApariencia } from "./usePreviaDeApariencia";

vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

vi.mock("./fuentes", () => ({
  CATALOGO_DE_FORMATOS: [
    { id: "sala", nombre: "Sala", descripcion: "Fondo oscuro para proyectar.", grupo: "Presentación", modo: "oscuro", muestra: [] },
    { id: "informe", nombre: "Informe", descripcion: "Como un informe impreso.", grupo: "Informe", paleta: "sobria", muestra: [] },
  ],
  CATALOGO_DE_PALETAS: [{ id: "sobria", nombre: "Sobria", tokens: ["--pulso-tablero-cat-1"] }],
  avisosDeApariencia: (t: Tablero) => (t.tema.modo === "oscuro" ? [{ nivel: "consejo", texto: "Consejo de prueba." }] : []),
}));

let host: HTMLDivElement;
let root: Root;
const alCerrar = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  alCerrar.mockReset();
  usePreviaDeApariencia.setState({ previa: null, volverAlFoco: false });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

function Galeria() {
  const t = useTableroStore((s) => s.documento)!;
  return <GaleriaDeApariencia tablero={t} fuente={null} alCerrar={alCerrar} panelProps={{ "data-pulso-panel": "apariencia" }} />;
}

function pintar(tema: Tablero["tema"] = {}) {
  const t = { ...tableroDePrueba(), tema };
  useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
  act(() => root.render(<Galeria />));
}

const radio = (nombre: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) => b.querySelector(".tablero-apa-nombre-texto")?.textContent === nombre)!;
const esperar = () => act(() => { vi.advanceTimersByTime(200); });

describe("galería de formatos", () => {
  it("un solo grupo de radios con la familia de cada formato y el de la casa elegido", () => {
    pintar();
    const grupo = host.querySelector('[role="radiogroup"][aria-label="Formato del tablero"]')!;
    expect([...grupo.querySelectorAll(".tablero-apa-grupo-tit")].map((h) => h.textContent)).toEqual(["De la casa", "Presentación", "Informe"]);
    expect(radio("Pulso").getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(grupo.querySelector('[role="radio"]'));
  });

  it("apuntar muestra la vista previa sin tocar el documento y salir la quita", () => {
    pintar();
    act(() => { radio("Sala").dispatchEvent(new PointerEvent("pointerenter", { bubbles: false })); });
    // React escucha pointerenter por pointerover.
    act(() => { radio("Sala").dispatchEvent(new PointerEvent("pointerover", { bubbles: true })); });
    esperar();
    expect(usePreviaDeApariencia.getState().previa?.tema).toEqual({ modo: "oscuro", formato: "sala" });
    expect(useTableroStore.getState().documento?.tema).toEqual({});
    act(() => { radio("Sala").closest('[role="radiogroup"]')!.dispatchEvent(new PointerEvent("pointerout", { bubbles: true })); });
    expect(usePreviaDeApariencia.getState().previa).toBeNull();
  });

  it("las flechas recorren y muestran la vista previa; Intro aplica y se puede deshacer", () => {
    pintar();
    const grupo = host.querySelector<HTMLElement>('[role="radiogroup"][aria-label="Formato del tablero"]')!;
    act(() => { grupo.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); });
    esperar();
    expect(document.activeElement).toBe(radio("Sala"));
    expect(usePreviaDeApariencia.getState().previa?.rotulo).toBe("Formato Sala");
    act(() => { radio("Sala").click(); });
    expect(useTableroStore.getState().documento?.tema).toEqual({ modo: "oscuro", formato: "sala" });
    expect(usePreviaDeApariencia.getState().previa).toBeNull();
    expect(radio("Sala").getAttribute("aria-checked")).toBe("true");
    expect(useTableroStore.getState().historial.atras.length).toBe(1);
  });

  it("la paleta de un formato queda elegida y los avisos de buenas prácticas aparecen con lo aplicado", () => {
    pintar({ modo: "oscuro" });
    expect(host.textContent).toContain("Consejo de prueba.");
    act(() => { radio("Informe").click(); });
    expect(radio("Sobria").getAttribute("aria-checked")).toBe("true");
  });

  it("Esc vuelve al inspector y deja dicho que el foco regresa al botón", () => {
    pintar();
    act(() => { host.querySelector(".tablero-apa")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(alCerrar).toHaveBeenCalledTimes(1);
    expect(usePreviaDeApariencia.getState().volverAlFoco).toBe(true);
  });
});
