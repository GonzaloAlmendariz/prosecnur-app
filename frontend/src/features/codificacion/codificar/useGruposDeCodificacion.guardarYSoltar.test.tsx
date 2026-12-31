// @vitest-environment happy-dom
/**
 * Unir un "Otro" con su pregunta mueve en el motor los códigos guardados del texto. Antes de unir, lo último que se
 * asignó tiene que haber llegado al motor (el autoguardado espera dos segundos), y después el autoguardado ya no
 * vuelve a escribir esos códigos bajo el texto.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Grupo } from "../../../api/codificacion";
import { useGruposDeCodificacion } from "./useGruposDeCodificacion";

const api = vi.hoisted(() => ({ respuestas: vi.fn(), grupos: vi.fn() }));
vi.mock("../../../api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/client")>()),
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
}));

type Mesa = ReturnType<typeof useGruposDeCodificacion>;
let mesa: Mesa;
function Sonda() {
  mesa = useGruposDeCodificacion("canales_otro", () => undefined);
  return null;
}

let raiz: Root;
let contenedor: HTMLDivElement;
const codigo: Grupo = { id: "g1", codigo: "1", etiqueta: "Compañeros", respuestas: [], origen: "nuevo" };

beforeEach(async () => {
  vi.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  api.respuestas.mockResolvedValue({
    ok: true,
    parent: "canales_otro",
    modo_so: "",
    respuestas: [{ texto_normalizado: "por companeros", texto: "por companeros", variantes: 1, frecuencia: 1, uuids: ["c1"] }],
    grupos: [codigo],
    opciones_existentes: [],
    tipo: "text",
    col_efectiva: "canales_otro",
  });
  api.grupos.mockReset().mockResolvedValue({ ok: true });
  contenedor = document.createElement("div");
  raiz = createRoot(contenedor);
  await act(async () => raiz.render(<Sonda />));
  await act(async () => undefined);
});

afterEach(() => {
  act(() => raiz.unmount());
  vi.useRealTimers();
});

const asignar = () =>
  act(() => {
    mesa.cambiar((gs) => gs.map((g) => ({ ...g, respuestas: ["por companeros"] })), "Asignar");
  });

test("guarda ya lo último asignado, sin esperar los dos segundos, y luego deja de autoguardar", async () => {
  expect(mesa.errorDeCarga).toBe("");
  expect(mesa.carga).not.toBeNull();
  asignar();
  expect(api.grupos).not.toHaveBeenCalled();
  await act(async () => mesa.guardarYSoltar());
  expect(api.grupos).toHaveBeenCalledTimes(1);
  expect(api.grupos.mock.calls[0][1][0].respuestas).toEqual(["por companeros"]);
  await act(async () => {
    vi.advanceTimersByTime(5000);
  });
  expect(api.grupos).toHaveBeenCalledTimes(1);
});

test("sin cambios pendientes no reescribe lo que el motor ya tiene", async () => {
  await act(async () => mesa.guardarYSoltar());
  expect(api.grupos).not.toHaveBeenCalled();
});

test("si el guardado falla, unir no sigue", async () => {
  api.grupos.mockRejectedValueOnce(new Error("sin conexión"));
  asignar();
  await expect(act(async () => mesa.guardarYSoltar())).rejects.toThrow("No se pudieron guardar");
});

test("un código que cambia de número al cargar se guarda sin que nadie edite", async () => {
  await act(async () => vi.advanceTimersByTime(5000));
  expect(api.grupos).not.toHaveBeenCalled();

  act(() => raiz.unmount());
  const carga = await api.respuestas();
  api.respuestas.mockResolvedValue({ ...carga, opciones_existentes: [{ codigo: "1", etiqueta: "Correo" }] });
  raiz = createRoot(contenedor);
  await act(async () => raiz.render(<Sonda />));
  await act(async () => undefined);
  await act(async () => vi.advanceTimersByTime(5000));
  expect(api.grupos).toHaveBeenCalledTimes(1);
  expect(api.grupos.mock.calls[0][1].map((g: Grupo) => [g.codigo, g.etiqueta])).toEqual([["1", "Correo"], ["2", "Compañeros"]]);
});
