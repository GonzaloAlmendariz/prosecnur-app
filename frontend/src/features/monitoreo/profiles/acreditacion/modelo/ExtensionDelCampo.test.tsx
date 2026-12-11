// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { MonitoreoFieldExtension } from "../../../../../api/monitoreo";
import { ExtensionDelCampo } from "./ExtensionDelCampo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const visto: { extensiones: MonitoreoFieldExtension[] } = { extensiones: [] };

function Arnes({ finDelPlan = "2026-12-04" }: { finDelPlan?: string }) {
  const [extensiones, setExtensiones] = useState<MonitoreoFieldExtension[]>([]);
  visto.extensiones = extensiones;
  return (
    <ExtensionDelCampo
      extensiones={extensiones}
      publicos={["Estudiantes", "Docentes Campus", "Administrativos"]}
      finDelPlan={finDelPlan}
      onChange={setExtensiones}
    />
  );
}

let raiz: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
});

const boton = (texto: string) =>
  [...host.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent ?? "").includes(texto)) as HTMLButtonElement;

describe("Plan de campo, extensión del campo", () => {
  it("se agrega una extensión desde el día siguiente al cierre, se eligen públicos y se quita", () => {
    act(() => raiz.render(<Arnes />));
    expect(host.textContent).toContain("Todos los públicos cierran el");
    act(() => boton("Agregar extensión").click());
    expect(visto.extensiones).toEqual([{ actors: [], end_date: "2026-12-05" }]);
    act(() => boton("Docentes Campus").click());
    act(() => boton("Administrativos").click());
    expect(visto.extensiones[0].actors).toEqual(["Docentes Campus", "Administrativos"]);
    expect(boton("Docentes Campus").getAttribute("aria-pressed")).toBe("true");
    act(() => boton("Docentes Campus").click());
    expect(visto.extensiones[0].actors).toEqual(["Administrativos"]);
    act(() => boton("Quitar extensión").click());
    expect(visto.extensiones).toEqual([]);
  });

  it("sin fin del campo declarado no se puede agregar una extensión", () => {
    act(() => raiz.render(<Arnes finDelPlan="" />));
    expect(boton("Agregar extensión").disabled).toBe(true);
    expect(host.textContent).toContain("Sin fin del campo declarado.");
  });
});
