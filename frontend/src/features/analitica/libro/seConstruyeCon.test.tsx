// @vitest-environment happy-dom
/**
 * H25 (segunda pasada, P8): "Se construye con" repetía el selector de la versión
 * de la base (Datos listos, Original y Codificada, Plantilla) que vive en
 * Variables. Ahora es una línea con el enlace a donde se decide.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { dependenciasEnUnaLinea, SeConstruyeCon } from "./SeConstruyeCon";

const sesion = { analitica_fuente: "originales" as string | null };
vi.mock("../../../lib/SessionContext", () => ({ useSession: () => ({ state: sesion }) }));

describe("dependencias en una línea", () => {
  it("cambia el selector de la versión por su nombre y el enlace a Variables", () => {
    const deps = dependenciasEnUnaLinea(
      [{ clave: "base", titulo: "Versión de la base", detalle: <div className="pulso-analitica-sourcebar" /> }, { clave: "orden", titulo: "Orden", detalle: "Categorías", pestana: "orden" }],
      "adaptados_v1",
    );
    expect(deps[0]).toEqual({ clave: "base", titulo: "Versión de la base", detalle: "Codificada", pestana: "datos" });
    expect(deps[1]?.detalle).toBe("Categorías");
  });
});

describe("SeConstruyeCon", () => {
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

  it("dibuja la versión como texto con Abrir hacia Variables, sin la barra de fuente", () => {
    act(() => root.render(
      <MemoryRouter initialEntries={["/procesamiento?seccion=analitica&pestana=entrega&foco=script"]}>
        <SeConstruyeCon dependencias={[{ clave: "base", titulo: "Versión de la base", detalle: <div className="pulso-analitica-sourcebar">Datos listos</div> }]} />
      </MemoryRouter>,
    ));
    expect(host.querySelector(".pulso-analitica-sourcebar")).toBeNull();
    expect(host.textContent).toContain("Cargada");
    expect(host.textContent).not.toContain("Datos listos");
    const enlace = host.querySelector<HTMLAnchorElement>("a.libro-deps-ir");
    expect(enlace?.getAttribute("href")).toContain("pestana=datos");
    expect(enlace?.getAttribute("href")).not.toContain("foco=");
  });
});
