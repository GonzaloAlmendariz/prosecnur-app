// @vitest-environment happy-dom
/**
 * Los grupos de la pregunta de comparar en la app (contrato comparar-guardar-publicar, 3.1 y 6): sin corte, los de la
 * fuente que ya tiene la sección; con el corte de un bloque, `GET /fuente?filtro=`, una vez por base y corte. Mientras
 * llega, `undefined` (la entrada queda cargando, nunca "sin grupos").
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Filtro, FuenteDelTablero, VariableDeFuente } from "../modelo/tipos";
import type { GruposDe } from "../escenas/pedidoComparado";
import { gruposEnLaFuente, useGruposDeLaFuente } from "./useCargasEnVivo";
import { useTableroStore } from "./useTableroStore";

const variable = (n1: number, n2: number): VariableDeFuente => ({
  variable: "E2_sex",
  etiqueta: "Sexo",
  tipo: "unica",
  opciones: [],
  sirve_como_corte: true,
  categorias: [
    { codigo: "1", etiqueta: "Hombre", n: n1, menos_del_minimo: false },
    { codigo: "2", etiqueta: "Mujer", n: n2, menos_del_minimo: false },
  ],
  seccion: null,
  seccion_raiz: null,
  lista: null,
  ordinal: null,
  contexto: null,
  bateria: 1,
});
const fuente = (n1: number, n2: number): FuenteDelTablero => ({ base: "personas", bases: ["personas"], casos: { cuentan: n1 + n2, con_peso: n1 + n2 }, ponderado: false, variables: [variable(n1, n2)], avisos: [], bases_estudio: [], por_base: {} });

let visto: GruposDe | null = null;
function Prueba({ pedir }: { pedir: (b: readonly string[] | undefined, f: readonly Filtro[]) => Promise<FuenteDelTablero> }) {
  visto = useGruposDeLaFuente(null, pedir);
  return null;
}

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  root = createRoot(host);
  useTableroStore.setState({ fuente: fuente(640, 655), cargaDeFuente: "listo" });
});
afterEach(() => {
  act(() => root.unmount());
  useTableroStore.setState({ fuente: null, cargaDeFuente: "inicial" });
});

describe("grupos de la pregunta de comparar en la app", () => {
  it("sin corte, los de la fuente; con corte, los de GET /fuente?filtro=, pedidos una vez", async () => {
    const pedir = vi.fn(async () => fuente(90, 100));
    await act(async () => root.render(<Prueba pedir={pedir} />));
    expect(visto?.("E2_sex", [], null)).toEqual([
      { codigo: "1", etiqueta: "Hombre", n: 640 },
      { codigo: "2", etiqueta: "Mujer", n: 655 },
    ]);
    const corte = [{ variable: "M4_zona", codigo: "2" }];
    expect(visto?.("E2_sex", corte, null)).toBeUndefined();
    expect(visto?.("E2_sex", corte, null)).toBeUndefined();
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(pedir).toHaveBeenCalledWith(undefined, corte);
    const contados = visto?.("E2_sex", corte, null);
    expect(typeof contados === "object" && contados !== null ? contados.map((g) => g.n) : contados).toEqual([90, 100]);
    expect(visto?.("Z9", corte, null)).toBeNull();
  });

  it("si el motor no los cuenta con el corte, los de la fuente sin él: nunca dice que no hay grupos", async () => {
    const pedir = vi.fn(async (): Promise<FuenteDelTablero> => {
      throw new Error("sin motor");
    });
    await act(async () => root.render(<Prueba pedir={pedir} />));
    const corte = [{ variable: "M4_zona", codigo: "2" }];
    expect(visto?.("E2_sex", corte, null)).toBeUndefined();
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    const sinCorte = visto?.("E2_sex", corte, null);
    expect(typeof sinCorte === "object" && sinCorte !== null ? sinCorte.map((g) => g.n) : sinCorte).toEqual([640, 655]);
  });

  it("la base del bloque manda si la fuente la trae", () => {
    const f = { ...fuente(1, 2), por_base: { hogares: { ...fuente(7, 8), preparada: true, configurada: true, motivo: null, mensaje: null, rotulo: "Hogares", origen_rotulo: "nombre" as const } } } as unknown as FuenteDelTablero;
    expect(gruposEnLaFuente(f, "E2_sex", "hogares")?.map((g) => g.n)).toEqual([7, 8]);
    expect(gruposEnLaFuente(f, "E2_sex", null)?.map((g) => g.n)).toEqual([1, 2]);
  });
});
