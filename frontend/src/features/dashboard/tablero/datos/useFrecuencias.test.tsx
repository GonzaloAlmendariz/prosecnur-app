// @vitest-environment happy-dom
/**
 * La lectura de las respuestas del estudio cuenta como trabajo pendiente de la vista: mientras Datos > Agrupaciones
 * o Datos > Preguntas dicen "Leyendo las respuestas del estudio", la vista no se marca lista.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useFrecuencias, useLecturasPendientes } from "./useFrecuencias";

let responder: (r: unknown) => void = () => undefined;
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroResolver: vi.fn(() => new Promise((ok) => { responder = ok; })),
}));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function Lector({ variables }: { variables: readonly string[] }) {
  const f = useFrecuencias(variables);
  return <span>{f.estado}</span>;
}

const VARIABLES = ["M4"];

describe("lecturas pendientes de Datos", () => {
  it("cuenta la lectura mientras dura y la suelta al llegar", async () => {
    expect(useLecturasPendientes.getState().pendientes).toBe(0);
    act(() => root.render(<Lector variables={VARIABLES} />));
    expect(host.textContent).toBe("cargando");
    expect(useLecturasPendientes.getState().pendientes).toBe(1);
    await act(async () => { responder({ revision: 1, resultados: {}, consultas: {} }); });
    expect(host.textContent).toBe("listo");
    expect(useLecturasPendientes.getState().pendientes).toBe(0);
  });

  it("al salir de la pestaña con la lectura en curso, deja de contar", () => {
    act(() => root.render(<Lector variables={VARIABLES} />));
    expect(useLecturasPendientes.getState().pendientes).toBe(1);
    act(() => root.render(<span />));
    expect(useLecturasPendientes.getState().pendientes).toBe(0);
  });

  it("sin preguntas que leer no hay nada pendiente", () => {
    act(() => root.render(<Lector variables={[]} />));
    expect(useLecturasPendientes.getState().pendientes).toBe(0);
  });
});
