// @vitest-environment happy-dom
// Una vuelta por cada opción de una lista. Mata: la cuenta que no se escribe, los códigos copiados que se quedan viejos
// sin aviso, el texto de cada vuelta que no se reconoce para citarlo y la segunda copia que duplica los cálculos.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { getCell } from "../../parsing/sheetUtils";
import type { CatalogSummary, XlsformEditorWorkbook } from "../../types";
import { CuentaRepeticion } from "./CuentaRepeticion";
import { calculosDeVuelta } from "./modeloRepeticion";
import { escribirVueltaPorLista, formulaTextoPorLista, leerVueltaPorLista, literalXpath } from "./modeloVueltaPorLista";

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

const libro = (): XlsformEditorWorkbook => ({
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "calculation", "repeat_count"],
    rows: [
      ["text", "intro", "Nombre", "", ""],
      ["begin_repeat", "programas", "Programa", "", ""],
      ["integer", "beneficiarios", "Beneficiarios de ${programas_nombre}", "", ""],
      ["end_repeat", "programas", "", "", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
  settings: { name: "settings", columns: [], rows: [] },
});

const programas = (items: [string, string][]): CatalogSummary => ({
  listName: "programas",
  title: "programas",
  items: items.map(([name, label], rowIndex) => ({ rowIndex, name, label })),
});

const estructura = (wb: XlsformEditorWorkbook) => parseBuilderStructure(wb.survey);
const filaDe = (wb: XlsformEditorWorkbook, nombre = "programas") =>
  wb.survey.rows.findIndex((r) => r[0] === "begin_repeat" && r[1] === nombre);

describe("modelo de la vuelta por cada opción de una lista", () => {
  it("copia los códigos antes de la repetición y cuenta con count-selected", () => {
    const wb = libro();
    const lista = programas([["pvl", "Vaso de Leche"], ["qw", "Qali Warma"], ["j", "Juntos"]]);
    const r = escribirVueltaPorLista(wb, filaDe(wb), "programas", lista);
    expect(r.opciones).toBe("opciones_programas");
    expect(wb.survey.rows[1]!.slice(0, 2)).toEqual(["calculate", "opciones_programas"]);
    expect(getCell(wb.survey, 1, "calculation")).toBe("'pvl qw j'");
    expect(r.filaRepeticion).toBe(2);
    expect(getCell(wb.survey, 2, "repeat_count")).toBe("count-selected(${opciones_programas})");
    expect(getCell(wb.survey, 3, "calculation")).toBe("selected-at(${opciones_programas}, position(..) - 1)");
    expect(getCell(wb.survey, 4, "calculation")).toBe(
      "if(${programas_codigo} = 'pvl', 'Vaso de Leche', if(${programas_codigo} = 'qw', 'Qali Warma', if(${programas_codigo} = 'j', 'Juntos', '')))",
    );
    // El texto escrito con los textos copiados se reconoce como el texto de la opción (para citarlo).
    const c = calculosDeVuelta(estructura(wb), 2);
    expect(c.codigo?.name).toBe("programas_codigo");
    expect(c.texto?.name).toBe("programas_nombre");
  });

  it("lee la lista, y avisa cuando la lista cambió después de copiar", () => {
    const wb = libro();
    const lista = programas([["pvl", "Vaso de Leche"], ["qw", "Qali Warma"]]);
    escribirVueltaPorLista(wb, filaDe(wb), "programas", lista);
    const raw = getCell(wb.survey, filaDe(wb), "repeat_count") ?? "";
    const igual = leerVueltaPorLista(raw, estructura(wb), filaDe(wb), [lista]);
    expect(igual?.lista?.listName).toBe("programas");
    expect(igual?.calculo.codigos).toEqual(["pvl", "qw"]);
    expect(igual?.codigosDesactualizados).toBe(false);
    expect(igual?.textosDesactualizados).toBe(false);

    const otra = programas([["pvl", "Vaso de Leche"], ["qw", "Qali Warma"], ["j", "Juntos"]]);
    expect(leerVueltaPorLista(raw, estructura(wb), filaDe(wb), [otra])?.codigosDesactualizados).toBe(true);
    const renombrada = programas([["pvl", "Programa Vaso de Leche"], ["qw", "Qali Warma"]]);
    const r = leerVueltaPorLista(raw, estructura(wb), filaDe(wb), [renombrada]);
    expect(r?.codigosDesactualizados).toBe(false);
    expect(r?.textosDesactualizados).toBe(true);
  });

  it("volver a copiar pone al día los mismos cálculos sin duplicarlos", () => {
    const wb = libro();
    escribirVueltaPorLista(wb, filaDe(wb), "programas", programas([["a", "A"]]));
    const filas = wb.survey.rows.length;
    escribirVueltaPorLista(wb, filaDe(wb), "programas", programas([["a", "A"], ["b", "B"]]));
    expect(wb.survey.rows.length).toBe(filas);
    expect(getCell(wb.survey, 1, "calculation")).toBe("'a b'");
    expect(getCell(wb.survey, 4, "calculation")).toContain("'b', 'B'");
  });

  it("otra cuenta (un número fijo o una pregunta) no se lee como vuelta por lista", () => {
    const wb = libro();
    expect(leerVueltaPorLista("3", estructura(wb), filaDe(wb), [])).toBeNull();
    expect(leerVueltaPorLista("count-selected(${intro})", estructura(wb), filaDe(wb), [])).toBeNull();
  });

  it("un texto con comillas sigue siendo un literal válido", () => {
    expect(literalXpath("Niño's")).toBe(`"Niño's"`);
    expect(literalXpath(`Dijo "sí" y 'no'`)).toBe(`'Dijo "sí" y ’no’'`);
    expect(formulaTextoPorLista("c", [])).toBe("''");
  });
});

describe("ficha de la repetición", () => {
  it("ofrece el modo, escribe con la primera lista y muestra el aviso con el botón para actualizar", () => {
    const wb = libro();
    const lista = programas([["pvl", "Vaso de Leche"], ["qw", "Qali Warma"]]);
    const onVueltaPorLista = vi.fn();
    const pintar = () =>
      act(() => {
        root.render(
          <CuentaRepeticion raw={getCell(wb.survey, filaDe(wb), "repeat_count") ?? ""} structure={estructura(wb)} filaRepeticion={filaDe(wb)}
            onCambio={() => undefined} catalogs={[lista]} onVueltaPorLista={onVueltaPorLista} />,
        );
      });
    pintar();
    const boton = [...host.querySelectorAll("button")].find((b) => b.textContent === "Por cada opción de una lista");
    expect(boton).toBeTruthy();
    act(() => boton!.click());
    expect(onVueltaPorLista).toHaveBeenCalledWith("programas");

    escribirVueltaPorLista(wb, filaDe(wb), "programas", lista);
    pintar();
    expect(host.querySelector("[data-testid=vuelta-por-lista]")?.textContent).toContain("2 vueltas, una por cada opción");
    expect(host.querySelector("[data-testid=lista-cambio]")).toBeNull();
    expect(host.textContent).toContain("${programas_nombre}");

    lista.items.push({ rowIndex: 2, name: "j", label: "Juntos" });
    pintar();
    const aviso = host.querySelector("[data-testid=lista-cambio]");
    expect(aviso?.textContent).toContain("tiene 3 opciones y la repetición da 2 vueltas");
    onVueltaPorLista.mockClear();
    act(() => [...aviso!.querySelectorAll("button")].find((b) => b.textContent === "Actualizar códigos")!.click());
    expect(onVueltaPorLista).toHaveBeenCalledWith("programas");
  });
});

describe("en Probar", () => {
  it("da una vuelta por opción, con su código y su texto", async () => {
    const { contextoDePrueba, claveInstancia } = await import("../../shell/simulador/repeticionesPrueba");
    const { calcularValores } = await import("../../shell/simulador/calculosPrueba");
    const wb = libro();
    escribirVueltaPorLista(wb, filaDe(wb), "programas", programas([["pvl", "Vaso de Leche"], ["qw", "Qali Warma"], ["j", "Juntos"]]));
    const ctx = contextoDePrueba(estructura(wb), {}, 1, () => undefined, {}, calcularValores);
    expect(ctx.instancias.get("programas")).toBe(3);
    expect(ctx.valores[claveInstancia("programas_codigo", 2)]).toBe("qw");
    expect(ctx.valores[claveInstancia("programas_nombre", 3)]).toBe("Juntos");
  });
});

describe("con una repetición de adentro", () => {
  it("no toma ni reescribe los cálculos de vuelta de la repetición de adentro", () => {
    const wb: XlsformEditorWorkbook = {
      ...libro(),
      survey: {
        name: "survey",
        columns: ["type", "name", "label", "calculation", "repeat_count"],
        rows: [
          ["begin_repeat", "programas", "Programa", "", ""],
          ["begin_repeat", "servicios", "Servicio", "", "count-selected(${marcados})"],
          ["calculate", "servicios_codigo", "", "selected-at(${marcados}, position(..) - 1)", ""],
          ["calculate", "servicios_nombre", "", "jr:choice-name(${servicios_codigo}, '${marcados}')", ""],
          ["end_repeat", "servicios", "", "", ""],
          ["end_repeat", "programas", "", "", ""],
        ],
      },
    };
    const r = escribirVueltaPorLista(wb, 0, "programas", programas([["a", "A"]]));
    expect(r.codigo).toBe("programas_codigo");
    const calc = (n: string) => getCell(wb.survey, wb.survey.rows.findIndex((row) => row[1] === n), "calculation");
    expect(calc("servicios_codigo")).toBe("selected-at(${marcados}, position(..) - 1)");
    expect(calc("servicios_nombre")).toBe("jr:choice-name(${servicios_codigo}, '${marcados}')");
    expect(calc("programas_codigo")).toBe("selected-at(${opciones_programas}, position(..) - 1)");
  });
});
