// @vitest-environment happy-dom
/**
 * Lo recién agregado se nota en Codificación: al agregar un rango o una categoría la fila nueva lleva
 * data-recien-agregado y las demás no; en reposo, ninguna. Los códigos de una pregunta de texto abierto
 * (PanelCodigos) se prueban con la lista que cambia entre dos renders.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AgrupacionResponse, Grupo, RespuestasResponse } from "../../api/codificacion";
import { tarjetasDeCodigos } from "./codificar/modeloDeCodificar";

const api = vi.hoisted(() => ({ respuestas: vi.fn(), grupos: vi.fn(), agrupGet: vi.fn(), agrupSet: vi.fn() }));
vi.mock("../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/codificacion")>()),
  apiCodifRespuestas: api.respuestas,
  apiCodifGrupos: api.grupos,
  apiCodifAgrupacionGet: api.agrupGet,
  apiCodifAgrupacionSet: api.agrupSet,
}));

const { IntegerCodificador } = await import("./IntegerCodificador");
const { AgruparCategoriasCodificador } = await import("./AgruparCategoriasCodificador");
const { PanelCodigos } = await import("./codificar/PanelCodigos");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  api.respuestas.mockReset();
  api.grupos.mockReset().mockResolvedValue({ ok: true });
  api.agrupGet.mockReset();
  api.agrupSet.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const nuevas = () => [...host.querySelectorAll("[data-recien-agregado]")];
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(texto)) as HTMLButtonElement;
const clic = (b: HTMLButtonElement) => act(() => { b.click(); });

describe("rangos de una pregunta numérica", () => {
  const rango = (id: string, codigo: string): Grupo => ({ id, codigo, etiqueta: `Rango ${codigo}`, respuestas: [], origen: "nuevo", regla: { tipo: "between", min: 1, max: 5 } });

  test("el rango que se agrega entra marcado y los guardados no", async () => {
    api.respuestas.mockResolvedValue({
      ok: true, parent: "edad", col_efectiva: "edad", tipo: "integer", modo_so: "",
      respuestas: [{ texto_normalizado: "3", texto: "3", variantes: 1, frecuencia: 2, uuids: ["a"] }],
      grupos: [rango("g1", "1"), rango("g2", "2")], opciones_existentes: [], sm_otros: null,
    } satisfies RespuestasResponse);
    await act(async () => { root.render(<IntegerCodificador parent="edad" />); });
    expect(host.querySelectorAll(".pulso-cn-rango")).toHaveLength(2);
    expect(nuevas()).toHaveLength(0);
    clic(boton("Nuevo rango"));
    const filas = [...host.querySelectorAll(".pulso-cn-rango")];
    expect(filas).toHaveLength(3);
    expect(nuevas()).toEqual([filas[2]]);
  });
});

describe("categorías nuevas de una agrupación", () => {
  const respuesta: AgrupacionResponse = {
    base: "b", parent: "p1", parent_label: "P1", spec: null, target_sugerido: "p1_agr", text_col_sugerida: null,
    nombres_ocupados: [], codigos: [], textos_otro: [],
  };

  test("la categoría que se agrega entra marcada y las anteriores no", async () => {
    api.agrupGet.mockResolvedValue(respuesta);
    await act(async () => { root.render(<AgruparCategoriasCodificador parent="p1" />); });
    expect(nuevas()).toHaveLength(0);
    clic(boton("Agregar categoría"));
    clic(boton("Agregar categoría"));
    const filas = [...host.querySelectorAll(".pulso-agrupar-cat")];
    expect(filas).toHaveLength(2);
    expect(nuevas()).toEqual([filas[1]]);
  });
});

describe("códigos de una pregunta de texto abierto", () => {
  const g = (id: string): Grupo => ({ id, codigo: id, etiqueta: `Código ${id}`, respuestas: [], origen: "nuevo" });
  const noop = () => undefined;

  function Panel({ ids }: { ids: string[] }) {
    return (
      <PanelCodigos
        tarjetas={tarjetasDeCodigos(ids.map(g), [])}
        grupos={ids.map(g)}
        respuestas={[]}
        casosConTexto={0}
        permiteVarios={false}
        arrastrando={false}
        avisos={new Map()}
        siguiente="9"
        pendientesDeNuevo={null}
        onAbrirNuevo={noop}
        onCrear={noop}
        onCancelarNuevo={noop}
        onCambiar={noop}
        onEliminar={noop}
        onMover={noop}
        onQuitarRespuesta={noop}
        onAgregarRespuesta={noop}
      />
    );
  }

  test("el código creado entra marcado y los que ya estaban no", async () => {
    await act(async () => { root.render(<Panel ids={["1", "2"]} />); });
    expect(nuevas()).toHaveLength(0);
    await act(async () => { root.render(<Panel ids={["1", "2", "3"]} />); });
    const celdas = [...host.querySelectorAll(".pulso-cc-codigos-lista > li")];
    expect(nuevas()).toEqual([celdas[2]]);
  });
});
