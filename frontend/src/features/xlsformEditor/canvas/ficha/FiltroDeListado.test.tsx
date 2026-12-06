// @vitest-environment happy-dom
// Filtrar las vueltas de un listado que se ofrecen como opciones (B11). Mata: el filtro que no se puede armar desde la
// ficha, el que se escribe con una forma que pyxform no convierte y Probar mostrando todas las vueltas aunque haya filtro.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { calcularValores } from "../../shell/simulador/calculosPrueba";
import { filtrosDeListado } from "../../shell/simulador/opcionesDeListado";
import { claveInstancia, contextoDePrueba, vistaActiva } from "../../shell/simulador/repeticionesPrueba";
import { escribirFiltroDeListado, FiltroDeListado, leerFiltroDeListado, preguntasDelFiltro } from "./FiltroDeListado";

const filas = (filtro: string) => ({
  columns: ["type", "name", "label", "choice_filter", "repeat_count"],
  rows: [
    ["integer", "n", "Miembros", "", ""],
    ["integer", "minimo", "Edad mínima", "", ""],
    ["begin_repeat", "miembros", "Miembro", "", "${n}"],
    ["text", "nombre", "Nombre", "", ""],
    ["integer", "edad", "Edad", "", ""],
    ["end_repeat", "miembros", "", "", ""],
    ["select_one ${nombre}", "jefe", "Jefe del hogar", filtro, ""],
  ],
});

describe("modelo del filtro de listado", () => {
  it("lee y escribe la forma que pyxform convierte en ruta relativa", () => {
    expect(leerFiltroDeListado("")).toBeNull();
    expect(leerFiltroDeListado("${edad} >= 18")).toEqual({ pregunta: "edad", op: ">=", valor: "18" });
    expect(leerFiltroDeListado("${sexo} = 'f'")).toEqual({ pregunta: "sexo", op: "=", valor: "f" });
    expect(leerFiltroDeListado("position() != 1")).toBe("mano");
    expect(escribirFiltroDeListado({ pregunta: "edad", op: ">=", valor: "18" })).toBe("${edad} >= 18");
    expect(escribirFiltroDeListado({ pregunta: "sexo", op: "=", valor: "f" })).toBe("${sexo} = 'f'");
    expect(escribirFiltroDeListado(null)).toBe("");
  });

  it("ofrece las preguntas de la vuelta del listado", () => {
    const s = parseBuilderStructure(filas(""));
    const jefe = s.outline.find((n) => n.name === "jefe")!;
    expect(preguntasDelFiltro(s, jefe).map((n) => n.name)).toEqual(["nombre", "edad"]);
  });
});

describe("en Probar", () => {
  const respuestas = {
    n: "3",
    minimo: "18",
    [claveInstancia("nombre", 1)]: "Ana",
    [claveInstancia("edad", 1)]: "40",
    [claveInstancia("nombre", 2)]: "Luis",
    [claveInstancia("edad", 2)]: "12",
    [claveInstancia("nombre", 3)]: "Rosa",
    [claveInstancia("edad", 3)]: "19",
  };
  const prueba = (filtro: string) => {
    const s = parseBuilderStructure(filas(filtro));
    const ctx = contextoDePrueba(s, respuestas, 1, () => undefined, {}, calcularValores);
    return { r: filtrosDeListado(s, ctx, vistaActiva(ctx, {})), fila: s.outline.find((n) => n.name === "jefe")!.rowIndex };
  };

  it("deja solo las vueltas que cumplen, también contra una pregunta de fuera", () => {
    const a = prueba("${edad} >= 18");
    expect([...a.r.visibles.get(a.fila)!]).toEqual(["Ana", "Rosa"]);
    const b = prueba("${edad} >= ${minimo} and ${nombre} != 'Ana'");
    expect([...b.r.visibles.get(b.fila)!]).toEqual(["Rosa"]);
  });

  it("un filtro que no sabe evaluar se avisa", () => {
    const c = prueba("pulldata('x', 'y', 'z', ${nombre}) = 1");
    expect(c.r.sinAplicar.has(c.fila)).toBe(true);
  });
});

describe("ficha", () => {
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

  it("pasar a Solo las que cumplen escribe una condición sobre una pregunta numérica del listado", () => {
    const s = parseBuilderStructure(filas(""));
    const onCambio = vi.fn();
    act(() => root.render(<FiltroDeListado node={s.outline.find((n) => n.name === "jefe")!} structure={s} catalogs={[]} onCambio={onCambio} />));
    act(() => [...host.querySelectorAll("button")].find((b) => b.textContent === "Solo las que cumplen")!.click());
    expect(onCambio).toHaveBeenCalledWith("${edad} >= 18");
  });
});
