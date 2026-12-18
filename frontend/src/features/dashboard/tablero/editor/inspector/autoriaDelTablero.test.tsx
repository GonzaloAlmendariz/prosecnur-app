// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTableroStore } from "../../estado/useTableroStore";
import type { Tablero } from "../../modelo/tipos";
import { tableroDePrueba } from "../../recorridos/recorridosDePrueba";
import { elaborarTablero, encargarTablero } from "./accionesInspector";
import { CampoDeTexto } from "./CampoDeTexto";
import { useClienteDelEstudio } from "./useClienteDelEstudio";

const api = vi.hoisted(() => ({ estado: vi.fn<() => Promise<unknown>>() }));
vi.mock("../../../../../api/planner", () => ({ apiPlannerEstado: api.estado }));
vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
}));

const t0 = tableroDePrueba();
const sinAutoria: Tablero = { ...t0, identidad: { titulo: t0.identidad.titulo, subtitulo: t0.identidad.subtitulo, logos: t0.identidad.logos } };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  useTableroStore.setState({ documento: sinAutoria, guardado: sinAutoria, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const identidad = () => useTableroStore.getState().documento!.identidad;

describe("Elaborado por y Por encargo de", () => {
  it("guardan el texto limpio y un encargo borrado queda como cadena vacía", () => {
    elaborarTablero("  Pulso   Consultores ");
    expect(identidad().elaborado_por).toBe("Pulso Consultores");
    expect(identidad().por_encargo_de).toBeUndefined();
    encargarTablero("");
    expect(identidad().por_encargo_de).toBe("");
  });

  it("el cliente de la Ficha es la partida del encargo mientras la clave falta", async () => {
    api.estado.mockResolvedValue({ planner: { estudio: { cliente: " Universidad del Sur " } } });
    function Campo() {
      const cliente = useClienteDelEstudio();
      const encargo = useTableroStore((s) => s.documento!.identidad.por_encargo_de);
      return <CampoDeTexto rotulo="Por encargo de" valor={encargo ?? cliente} alCambiar={encargarTablero} />;
    }
    act(() => root.render(<Campo />));
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(host.querySelector("input")!.value).toBe("Universidad del Sur");
    // Mostrarlo no escribe el documento.
    expect(identidad().por_encargo_de).toBeUndefined();
  });
});
