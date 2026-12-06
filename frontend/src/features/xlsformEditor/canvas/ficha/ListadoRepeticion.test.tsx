// @vitest-environment happy-dom
// La repetición por cada fila de un listado, en la ficha. Mata: el modo que no aparece aunque haya un listado antes, la
// cuenta con filtro que vuelve a leerse como "una vuelta por opción marcada" y el dato traído que no se ve para citarlo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import { getCell } from "../../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../../types";
import { CuentaRepeticion } from "./CuentaRepeticion";
import { crearDatoDeVuelta, escribirListado } from "./modeloListado";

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
      ["begin_repeat", "miembros", "Miembros del hogar", "", ""],
      ["text", "nombre", "Nombre", "", ""],
      ["integer", "edad", "Edad", "", ""],
      ["end_repeat", "miembros", "", "", ""],
      ["begin_repeat", "adultos", "Adulto", "", ""],
      ["text", "ocupacion", "Ocupación", "", ""],
      ["end_repeat", "adultos", "", "", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
  settings: { name: "settings", columns: [], rows: [] },
});
const filaDe = (wb: XlsformEditorWorkbook) => wb.survey.rows.findIndex((r) => r[0] === "begin_repeat" && r[1] === "adultos");

function pintar(wb: XlsformEditorWorkbook, onListado = vi.fn(), onDato = vi.fn()) {
  const structure = parseBuilderStructure(wb.survey);
  act(() => root.render(
    <CuentaRepeticion raw={getCell(wb.survey, filaDe(wb), "repeat_count")} structure={structure} filaRepeticion={filaDe(wb)}
      onCambio={() => {}} onListado={onListado} onDatoDeVuelta={onDato} />,
  ));
  return { onListado, onDato };
}
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

describe("repetición por cada fila de un listado", () => {
  it("ofrece el modo cuando hay un listado antes y lo escribe con el último", () => {
    const { onListado } = pintar(libro());
    act(() => { boton("Por cada fila de un listado")!.click(); });
    expect(onListado).toHaveBeenCalledWith("miembros", null);
  });

  it("con filtro se lee como listado, no como opciones marcadas, y muestra el dato traído para citarlo", () => {
    const wb = libro();
    escribirListado(wb, parseBuilderStructure(wb.survey), filaDe(wb), "adultos", "miembros", { pregunta: "edad", op: ">=", valor: "18" });
    crearDatoDeVuelta(wb, filaDe(wb), "adultos", "miembros", "nombre");
    pintar(wb);
    expect(host.querySelector('[data-testid="listado-de-la-repeticion"]')).toBeTruthy();
    expect(host.textContent).not.toContain("Una vuelta por cada opción marcada");
    expect(host.textContent).toContain("Una vuelta por cada fila del listado que cumple la condición");
    expect(host.querySelector(".xfh-vuelta__ref")?.textContent).toBe("${adultos_nombre}");
    expect((host.querySelector('input[aria-label="Valor"]') as HTMLInputElement | null)?.value).toBe("18");
  });
});
