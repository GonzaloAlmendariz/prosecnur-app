// @vitest-environment happy-dom
/**
 * El historial de lecturas anota una lectura solo cuando termina un Actualizar. Los perfiles encienden `syncing`
 * también mientras vuelven a pedir el estado al cambiar de sección; antes eso se anotaba como lectura (POST a
 * /api/monitoreo/lecturas) y el proyecto quedaba "sin guardar" sin que nadie cambiara nada.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const espia = vi.hoisted(() => ({ post: vi.fn(async () => []) }));
vi.mock("../../../api/monitoreoLecturas", () => ({
  getMonitoreoLecturas: async () => [],
  postMonitoreoLectura: espia.post,
}));

const { MonitoreoModuleChrome } = await import("./MonitoreoModuleChrome");
const { MONITOREO_MODOS } = await import("../core/monitoreoRegistry");
type BarraDelModo = import("./BarraDelModo").BarraDelModo;

const ruta = MONITOREO_MODOS.find((m) => m.family === "telefonico")!;
const BARRA: BarraDelModo = {
  indicadores: [],
  corte: "03/12/26 18:00",
  estado: { clave: "al-dia" },
  actualizar: { etiqueta: "Actualizar", onElegir: () => {} },
};
const AVANCE = { valor: "105 %", base: "599/573", lectura: "599 de una meta de 573" };

let host: HTMLDivElement;
let root: Root;

function pintar(props: { syncing: boolean; leyendoCampo?: boolean }) {
  act(() => {
    root.render(
      <MemoryRouter>
        <MonitoreoModuleChrome
          routes={[ruta]}
          route={ruta}
          routeSelected
          seccionActiva="control"
          sourceTotal={1}
          activeSources={1}
          nRows={10}
          hasSnapshot
          saving={false}
          syncedAt=""
          viewMetrics={{ avance: AVANCE, control: "4" }}
          barraDelModo={BARRA}
          onCambioSeccion={() => {}}
          {...props}
        />
      </MemoryRouter>,
    );
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  espia.post.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("el historial de lecturas", () => {
  it("recargar el estado al cambiar de sección no anota una lectura", () => {
    pintar({ syncing: false, leyendoCampo: false });
    pintar({ syncing: true, leyendoCampo: false });
    pintar({ syncing: false, leyendoCampo: false });
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(espia.post).not.toHaveBeenCalled();
  });

  it("un Actualizar que termina sí la anota", () => {
    pintar({ syncing: false, leyendoCampo: false });
    pintar({ syncing: true, leyendoCampo: true });
    pintar({ syncing: false, leyendoCampo: false });
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(espia.post).toHaveBeenCalledTimes(1);
  });
});
