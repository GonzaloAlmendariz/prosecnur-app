// @vitest-environment happy-dom
// V-07 de la segunda pasada de Procesamiento: con la lista de preguntas todavía
// sin leer (o con la lectura fallida) los dos selectores decían "No está en
// esta base" sobre columnas que sí estaban, y el panel publicaba su marca de
// lista antes de que llegara la lectura.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ExploradorVariable, ExploradorVariablesList, InstrumentoOperationalConfig } from "../types";
import { defaultOperationalConfig } from "../operationalControlsModel";

const pedirInventario = vi.fn<(base: string | null | undefined) => Promise<ExploradorVariablesList>>();
vi.mock("../inventarioDeBase", () => ({ pedirInventario: (b: string | null | undefined) => pedirInventario(b) }));
vi.mock("../../../api/client", () => ({
  apiV2RolesSugerencias: vi.fn(async () => ({ ok: true, identidad: { llaves: [], agentes: [] }, abiertas: [] })),
}));

const { FichaDelCaso } = await import("./FichaDelCaso");
const { default: RolesDeclarados } = await import("./RolesDeclarados");

const v = (name: string, label: string, tipo: ExploradorVariable["tipo"]): ExploradorVariable =>
  ({ name, label, tipo, n_validos: 10, n_nulos: 0 });
const NRO = v("nro_encuesta", "Número de encuesta", "num");
const DIGITADOR = v("digitador", "Digitador", "so");
const inventarioCon = (variables: ExploradorVariable[]) =>
  ({ secciones: [{ variables }] }) as unknown as ExploradorVariablesList;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  pedirInventario.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function disparador(rotulo: string): HTMLButtonElement {
  const b = host.querySelector<HTMLButtonElement>(`button[aria-label='${rotulo}']`);
  if (!b) throw new Error(`sin selector ${rotulo}`);
  return b;
}

describe("FichaDelCaso", () => {
  test("ofrece elegir el número de encuesta y el digitador, y quitar uno declarado", () => {
    const cambios: Array<Record<string, string>> = [];
    act(() => {
      root.render(
        <FichaDelCaso variables={[NRO, DIGITADOR]} inventario="lista" numero="nro_encuesta" digitador="" onChange={(c) => cambios.push(c)} />,
      );
    });
    expect(disparador("Número de encuesta").textContent).toContain("Número de encuesta");
    const quitar = host.querySelector<HTMLButtonElement>("button[aria-label='Quitar el número de encuesta']");
    expect(quitar).not.toBeNull();
    expect(host.querySelector("button[aria-label='Quitar el digitador']")).toBeNull();
    act(() => quitar?.click());
    expect(cambios).toEqual([{ survey_number_variable: "" }]);
  });

  test("mientras se lee la lista, muestra lo declarado y no dice que falte", () => {
    act(() => {
      root.render(<FichaDelCaso variables={[]} inventario="leyendo" numero="nro_encuesta" digitador="digitador" onChange={() => undefined} />);
    });
    expect(host.textContent).not.toContain("No está en esta base");
    expect(disparador("Número de encuesta").textContent).toContain("nro_encuesta");
    expect(disparador("Digitador").textContent).toContain("digitador");
    expect(disparador("Digitador").getAttribute("aria-busy")).toBe("true");
  });

  test("si la lectura falla, dice la causa y no que falte", () => {
    act(() => {
      root.render(<FichaDelCaso variables={[]} inventario="error" numero="nro_encuesta" digitador="digitador" onChange={() => undefined} />);
    });
    expect(host.textContent).not.toContain("No está en esta base");
    expect(host.querySelector("[role='alert']")?.textContent).toContain("No se pudo leer la lista de preguntas de la base");
    expect(disparador("Número de encuesta").textContent).toContain("nro_encuesta");
  });

  test("con la lista leída sin la variable, sí avisa que no está", () => {
    act(() => {
      root.render(<FichaDelCaso variables={[NRO]} inventario="lista" numero="nro_encuesta" digitador="digitador" onChange={() => undefined} />);
    });
    expect(disparador("Digitador").textContent).toContain("No está en esta base");
    expect(disparador("Número de encuesta").textContent).not.toContain("No está en esta base");
  });
});

describe("RolesDeclarados", () => {
  const config = (): InstrumentoOperationalConfig => {
    const c = defaultOperationalConfig();
    return { ...c, identity: { ...c.identity, survey_number_variable: "nro_encuesta", typist_variable: "digitador" } };
  };
  const montar = () =>
    act(async () => {
      root.render(
        <MemoryRouter>
          <RolesDeclarados baseNombre="default" value={config()} onChange={() => undefined} />
        </MemoryRouter>,
      );
    });
  const marca = () => host.querySelector(".pulso-roles")?.getAttribute("data-audit-ready");

  test("con la lista de preguntas pendiente no publica su marca de lista", async () => {
    pedirInventario.mockReturnValue(new Promise(() => undefined));
    await montar();
    expect(marca()).toBe("false");
    expect(host.textContent).not.toContain("No está en esta base");
  });

  test("con la lista leída publica la marca y los selectores muestran las preguntas", async () => {
    pedirInventario.mockResolvedValue(inventarioCon([NRO, DIGITADOR]));
    await montar();
    expect(marca()).toBe("validacion-roles");
    expect(disparador("Número de encuesta").textContent).toContain("Número de encuesta");
    expect(host.textContent).not.toContain("No está en esta base");
  });

  test("sin la configuración guardada no dibuja los roles por defecto como no declarados", async () => {
    pedirInventario.mockResolvedValue(inventarioCon([NRO, DIGITADOR]));
    await act(async () => {
      root.render(
        <MemoryRouter>
          <RolesDeclarados baseNombre="default" configuracion="leyendo" value={defaultOperationalConfig()} onChange={() => undefined} />
        </MemoryRouter>,
      );
    });
    expect(marca()).toBe("false");
    expect(host.textContent).not.toContain("Sin declarar");
    expect(host.querySelector("button[role='switch']")).toBeNull();
  });

  test("con la lectura fallida publica la marca con la causa a la vista", async () => {
    pedirInventario.mockRejectedValue(new Error("caída"));
    await montar();
    expect(marca()).toBe("validacion-roles");
    expect(host.textContent).toContain("No se pudo leer la lista de preguntas de la base");
    expect(host.textContent).not.toContain("No está en esta base");
  });
});
