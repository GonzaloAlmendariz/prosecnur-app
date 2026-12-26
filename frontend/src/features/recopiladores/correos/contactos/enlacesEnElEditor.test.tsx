// @vitest-environment happy-dom
// Generar los enlaces en Contactos asocia una columna a "Enlace a la encuesta" en el motor. El editor, que ya había
// leído la lista, la vuelve a leer: sin eso, Personas mostraba "Sin columna" y cualquier cambio mandaba el mapeo viejo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({
  apiMailContactos: vi.fn(() => new Promise(() => {})),
  apiMailContactosPerfil: vi.fn(() => new Promise(() => {})),
  apiMailContactosEnlace: vi.fn(),
}));
vi.mock("../../../../api/mailContactos", async (original) => ({ ...(await original<object>()), ...api }));

import { useListaDelCorreo, type AccionesDeLista } from "../listaDelCorreo";
import { useContactosStore } from "./store";
import { useContactos, type AccionesDeContactos } from "./useContactos";

let acciones: AccionesDeContactos;
function Vista() {
  acciones = useContactos("a");
  return null;
}

let root: Root;
const releer = vi.fn(async () => {});

beforeEach(async () => {
  releer.mockClear();
  useListaDelCorreo.getState().setAcciones({ releer } as unknown as AccionesDeLista);
  root = createRoot(document.createElement("div"));
  await act(async () => { root.render(<Vista />); });
  useContactosStore.setState((st) => ({ enlace: { ...st.enlace, plataforma: "surveymonkey", url: "https://es.surveymonkey.com/r/ABC", variable: "t" } }));
});
afterEach(() => { act(() => root.unmount()); useListaDelCorreo.getState().setAcciones(null); });

const RESULTADO = { generados: 2, conservados: 0, total: 2, url: "https://es.surveymonkey.com/r/ABC", variable: "t", plataforma: "surveymonkey", aviso: null };

test("al generar los enlaces, el editor vuelve a leer la lista", async () => {
  api.apiMailContactosEnlace.mockResolvedValue(RESULTADO);
  await act(async () => { await acciones.generarEnlaces(); });
  expect(api.apiMailContactosEnlace).toHaveBeenCalled();
  expect(releer).toHaveBeenCalledTimes(1);
});

test("si no se generan, no hay nada que releer", async () => {
  api.apiMailContactosEnlace.mockRejectedValue(new Error("sin conexión"));
  await act(async () => { await acciones.generarEnlaces(); });
  expect(releer).not.toHaveBeenCalled();
});
