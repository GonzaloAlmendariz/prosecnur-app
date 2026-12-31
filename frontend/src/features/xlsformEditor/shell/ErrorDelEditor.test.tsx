// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../../../api/core";
import { BloqueErrorDelEditor, errorDeImportacion } from "./ErrorDelEditor";

let host: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const archivo = new File(["x"], "Lista de docentes.xlsx");
const pintar = (tipo: string, hayCuestionario: boolean, alAbrir = vi.fn()) => {
  const error = errorDeImportacion(archivo, new ApiError("E_NOT_AN_XLSFORM", "El archivo es una base de datos, no un cuestionario.", { archivo: { tipo } }));
  act(() => raiz.render(
    <BloqueErrorDelEditor error={error} hayCuestionario={hayCuestionario} onElegirOtro={vi.fn()} onAbrirEnCarga={alAbrir} onCerrar={vi.fn()} />,
  ));
  return alAbrir;
};
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === texto);

it("una base elegida como cuestionario se ofrece en Carga y el cuestionario abierto no cambia", () => {
  const alAbrir = pintar("base", true);
  expect(host.textContent).toContain('No se importó "Lista de docentes.xlsx"');
  expect(host.textContent).toContain("El cuestionario abierto no cambió");
  act(() => boton("Abrir en Carga")!.click());
  expect(alAbrir).toHaveBeenCalledWith(archivo);
});

it("un archivo dañado solo ofrece elegir otro", () => {
  pintar("ilegible", false);
  expect(boton("Abrir en Carga")).toBeUndefined();
  expect(boton("Elegir otro archivo")).toBeDefined();
  expect(host.textContent).not.toContain("El cuestionario abierto no cambió");
});
