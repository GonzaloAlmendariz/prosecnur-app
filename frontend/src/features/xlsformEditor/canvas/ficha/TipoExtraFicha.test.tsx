// @vitest-environment happy-dom
// Variantes del tipo desde la ficha. Mata: el interruptor de "Otro" que pierde la lista y el archivo que no llega al type.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseType } from "../../parsing/parseType";
import type { BuilderNode } from "../../types";
import { tipoDesdeArchivo, TipoExtraFicha } from "./TipoExtraFicha";
import { aparienciasDe } from "./modeloFicha";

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

const nodo = (type: string) => ({ rowIndex: 3, name: "p5", kind: "question", typeInfo: parseType(type), appearance: "" }) as BuilderNode;

describe("tipos que faltaban en la ficha (D7)", () => {
  it("Otro con especifique agrega y quita or_other sin tocar la lista", () => {
    const onTipo = vi.fn();
    act(() => root.render(<TipoExtraFicha node={nodo("select_one sector")} onTipo={onTipo} />));
    act(() => (host.querySelector("[role=switch]") as HTMLElement).click());
    expect(onTipo).toHaveBeenLastCalledWith("select_one sector or_other");
    act(() => root.render(<TipoExtraFicha node={nodo("select_multiple sector or_other")} onTipo={onTipo} />));
    act(() => (host.querySelector("[role=switch]") as HTMLElement).click());
    expect(onTipo).toHaveBeenLastCalledWith("select_multiple sector");
  });

  it("una selección desde archivo edita el nombre del archivo", () => {
    expect(tipoDesdeArchivo("select_one_from_file", " lugares.csv ")).toBe("select_one_from_file lugares.csv");
    act(() => root.render(<TipoExtraFicha node={nodo("select_one_from_file")} onTipo={() => {}} />));
    expect(host.textContent).toContain("Archivo de opciones");
    expect(host.querySelector("[role=switch]")).toBeNull();
  });

  it("una sección ofrece la batería en tabla", () => {
    expect(aparienciasDe("begin_group")?.some((a) => a.valor === "table-list")).toBe(true);
  });
});
