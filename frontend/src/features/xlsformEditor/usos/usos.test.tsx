// @vitest-environment happy-dom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalizarUsos } from "../../../api/xlsformUsos";
import { BotonEliminarFicha } from "../canvas/ficha/BotonEliminarFicha";
import { CampoCodigo } from "../canvas/ficha/CampoCodigo";
import { UsosFijos, sentidoPendiente, type Usos } from "./UsosEnModulos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
});
const pintar = (nodo: ReactNode) => act(() => root.render(<MemoryRouter>{nodo}</MemoryRouter>));
const pulsar = (texto: string) => {
  const b = [...document.querySelectorAll("button")].filter((x) => (x.getAttribute("aria-label") ?? x.textContent) === texto).pop();
  expect(b, texto).toBeTruthy();
  act(() => b!.click());
};

const usos = (extra: Partial<Usos> = {}): Usos => ({
  de: (codigos) => (codigos.includes("distrito") ? [{ variable: "distrito", modulo: "Gráficos", detalle: ["Lámina 9"] }] : []),
  compartida: () => false, conRespuestas: false, cambiar: vi.fn(), ...extra,
});
const campo = (valor: string, contexto: Usos, onCambio = vi.fn()) => {
  pintar(<UsosFijos value={contexto}><CampoCodigo valor={valor} survey={null} onCambio={onCambio} /></UsosFijos>);
  const input = host.querySelector("input")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "nuevo");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => { input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
  return { input, onCambio };
};

describe("cambio de código con usos en otros módulos", () => {
  it("muestra los usos y cambia en todos los módulos", () => {
    const contexto = usos();
    const { onCambio } = campo("distrito", contexto);
    expect(onCambio).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Lámina 9");
    pulsar("Cambiar en todos los módulos");
    expect(contexto.cambiar).toHaveBeenCalledWith("distrito", "nuevo");
    expect(onCambio).toHaveBeenCalledWith("nuevo");
  });

  it("conservar repone el código anterior en el campo", () => {
    const { input, onCambio } = campo("distrito", usos({ conRespuestas: true }));
    pulsar("Conservar el código anterior");
    expect(input.value).toBe("distrito");
    expect(onCambio).not.toHaveBeenCalled();
  });

  it("con el código en otro formulario, los módulos no se tocan", () => {
    const contexto = usos({ compartida: () => true });
    const { onCambio } = campo("distrito", contexto);
    pulsar("Cambiar solo en el formulario");
    expect(contexto.cambiar).not.toHaveBeenCalled();
    expect(onCambio).toHaveBeenCalledWith("nuevo");
  });

  it("sin usos, el código cambia sin preguntar", () => {
    expect(campo("edad", usos()).onCambio).toHaveBeenCalledWith("nuevo");
  });
});

describe("eliminar", () => {
  it("con usos, los lista antes de confirmar", () => {
    const onEliminar = vi.fn();
    pintar(<UsosFijos value={usos()}><BotonEliminarFicha onEliminar={onEliminar} codigos={["distrito"]} /></UsosFijos>);
    pulsar("Eliminar");
    expect(document.body.textContent).toContain("Gráficos");
    expect(onEliminar).not.toHaveBeenCalled();
    pulsar("Eliminar");
    expect(onEliminar).toHaveBeenCalledOnce();
  });
});

describe("los módulos siguen al historial del cuestionario", () => {
  it("ida, deshacer y rehacer", () => {
    const par = { de: "a", a: "b", hecho: false };
    expect(sentidoPendiente(par, new Set(["a"]))).toBeNull();
    expect(sentidoPendiente(par, new Set(["b"]))).toBe("ida");
    expect(sentidoPendiente({ ...par, hecho: true }, new Set(["b"]))).toBeNull();
    expect(sentidoPendiente({ ...par, hecho: true }, new Set(["a"]))).toBe("vuelta");
    expect(sentidoPendiente({ ...par, hecho: true }, new Set([]))).toBeNull();
  });
});

it("lee la respuesta con un solo detalle como texto", () => {
  expect(normalizarUsos({ usos: [{ variable: "a", modulo: "Monitoreo", detalle: "Sexo" }], compartidas: "a", con_respuestas: false }))
    .toEqual({ usos: [{ variable: "a", modulo: "Monitoreo", detalle: ["Sexo"] }], compartidas: ["a"], conRespuestas: false });
});
