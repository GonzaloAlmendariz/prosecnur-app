// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { notificarFallo, notificarRespuesta, reiniciarEstadoDelMotor } from "../../api/motorDisponible";
import { AvisoSinMotor } from "./AvisoSinMotor";

describe("AvisoSinMotor", () => {
  let nodo: HTMLDivElement;
  let raiz: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    reiniciarEstadoDelMotor();
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
    nodo = document.createElement("div");
    document.body.appendChild(nodo);
    raiz = createRoot(nodo);
  });
  afterEach(() => {
    act(() => raiz.unmount());
    nodo.remove();
    reiniciarEstadoDelMotor();
    vi.unstubAllGlobals();
  });

  test("con el motor caído pone la banda encima sin desmontar la vista, y se va al volver", () => {
    act(() => {
      raiz.render(<><AvisoSinMotor latido={false} /><textarea defaultValue="cambio en pantalla" /></>);
    });
    expect(nodo.querySelector("[data-audit-ready='aviso-sin-motor']")).toBeNull();
    const area = nodo.querySelector("textarea");
    act(() => notificarFallo(new TypeError("Failed to fetch")));
    const banda = nodo.querySelector("[data-audit-ready='aviso-sin-motor']");
    expect(banda?.getAttribute("role")).toBe("alert");
    expect(banda?.textContent).toContain("Se perdió la conexión con el motor de la app");
    // La vista sigue montada: el mismo nodo, con lo que tenía escrito.
    expect(nodo.querySelector("textarea")).toBe(area);
    act(() => notificarRespuesta({ status: 200, headers: new Headers() } as Response));
    expect(nodo.querySelector("[data-audit-ready='aviso-sin-motor']")).toBeNull();
    expect(nodo.querySelector("textarea")).toBe(area);
  });
});
