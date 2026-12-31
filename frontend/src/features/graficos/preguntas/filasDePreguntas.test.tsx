// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VarWithSource } from "../useVariables";
import { FilasDePreguntas, filaDeVariable } from "./FilasDePreguntas";
import { RespuestasQueSuman } from "./RespuestasQueSuman";

const v = { name: "p1", label: "La Unidad <b>informa</b> a tiempo", tipo: "select_one", seccion: "", source: "docentes", n_non_empty: 1 } as unknown as VarWithSource;
let root: Root | null = null;
let host: HTMLDivElement | undefined;
function montar(nodo: React.ReactNode) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root?.render(nodo));
}
afterEach(() => { act(() => root?.unmount()); root = null; host?.remove(); });
const abrir = (fila: string) => act(() => host!.querySelector<HTMLButtonElement>(`[aria-label="Acciones de ${fila}"]`)!.click());
const accion = (rotulo: string) => [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].reverse().find((b) => b.textContent === rotulo);
const elegir = (fila: string, rotulo: string) => { abrir(fila); act(() => accion(rotulo)!.click()); };

describe("filas de preguntas", () => {
  it("dice enunciado, código, público y casos con el número concordado", () => {
    expect(filaDeVariable("docentes$p1", v, true)).toMatchObject({ texto: "La Unidad informa a tiempo", codigo: "p1", publico: "Docentes", casos: "1 caso", ausente: false });
    expect(filaDeVariable("docentes$p1", v, false).publico).toBeUndefined();
    expect(filaDeVariable("p9", undefined, true)).toMatchObject({ texto: "p9", ausente: true });
  });
  it("ordena y quita; con una sola fila no ofrece ordenar", () => {
    const onChange = vi.fn();
    const f = (ref: string) => ({ ref, texto: ref.toUpperCase() });
    montar(<FilasDePreguntas etiqueta="Preguntas" filas={[f("a"), f("b"), f("c")]} onChange={onChange} />);
    elegir("A", "Bajar");
    expect(onChange).toHaveBeenLastCalledWith(["b", "a", "c"]);
    elegir("B", "Quitar");
    expect(onChange).toHaveBeenLastCalledWith(["a", "c"]);
    act(() => root?.render(<FilasDePreguntas etiqueta="Preguntas" filas={[f("a")]} onChange={onChange} />));
    abrir("A");
    expect(accion("Quitar")).toBeTruthy();
    expect(accion("Subir")).toBeUndefined();
  });
});

describe("respuestas que suman", () => {
  it("cada respuesta es una ficha que se marca y se desmarca", () => {
    const alternar = vi.fn();
    montar(<RespuestasQueSuman rotulo="Respuestas que suman el indicador" escala={[{ codigo: "3", etiqueta: "De acuerdo" }, { codigo: "4", etiqueta: "Muy de acuerdo" }]} marcadas={new Set(["4"])} onAlternar={alternar} />);
    const fichas = [...host!.querySelectorAll<HTMLButtonElement>("button")];
    expect(fichas.map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
    act(() => fichas[0].click());
    expect(alternar).toHaveBeenCalledWith("3", true);
  });
});
