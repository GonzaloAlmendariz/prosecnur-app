import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { XlsformEditorWorkbook } from "../types";
import { getCell } from "../parsing/sheetUtils";
import { aplicarEnlacePersonal, leerEnlacePersonal } from "./enlacePersonalModel";
import { EnlacePersonal } from "./EnlacePersonal";

const libro = (extra: string[][] = []): XlsformEditorWorkbook => ({
  survey: {
    columns: ["type", "name", "label"],
    rows: [["start", "start", ""], ["end", "end", ""], ["begin_group", "g1", "Datos"], ["text", "p1", "Nombre"], ["end_group", "", ""], ...extra],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_title"], rows: [["X"]] },
});
const filas = (wb: XlsformEditorWorkbook) => wb.survey.rows.map((_, i) => `${getCell(wb.survey, i, "type")}:${getCell(wb.survey, i, "name")}`);

describe("enlace personal por correo", () => {
  it("agrega el campo oculto t tras los automáticos, fuera de grupos, y lo quita sin tocar lo demás", () => {
    const wb = libro();
    expect(leerEnlacePersonal(wb).estado).toBe("apagado");
    aplicarEnlacePersonal(wb, true);
    expect(filas(wb)).toEqual(["start:start", "end:end", "hidden:t", "begin_group:g1", "text:p1", "end_group:"]);
    expect(leerEnlacePersonal(wb).estado).toBe("activo");
    aplicarEnlacePersonal(wb, true);
    expect(filas(wb).filter((f) => f === "hidden:t")).toHaveLength(1);
    aplicarEnlacePersonal(wb, false);
    expect(filas(wb)).toEqual(["start:start", "end:end", "begin_group:g1", "text:p1", "end_group:"]);
  });

  it("un t dentro de un grupo, de texto o de otro tipo se avisa y el interruptor no lo toca", () => {
    const enGrupo = libro();
    enGrupo.survey.rows.splice(4, 0, ["hidden", "t", ""]);
    expect(leerEnlacePersonal(enGrupo)).toMatchObject({ estado: "conflicto", causa: expect.stringContaining("dentro de un grupo") });
    const antes = filas(enGrupo);
    aplicarEnlacePersonal(enGrupo, false);
    aplicarEnlacePersonal(enGrupo, true);
    expect(filas(enGrupo)).toEqual(antes);

    // "begin group" con espacio también abre un grupo.
    const conEspacio = libro([["begin group", "g2", ""], ["hidden", "t", ""], ["end group", "", ""]]);
    expect(leerEnlacePersonal(conEspacio).estado).toBe("conflicto");

    const texto = libro([["text", "t", "Código"]]);
    expect(leerEnlacePersonal(texto)).toMatchObject({ estado: "conflicto", causa: expect.stringContaining("quien responde la ve") });
    aplicarEnlacePersonal(texto, false);
    expect(filas(texto)).toContain("text:t");

    const otro = libro([["integer", "t", "Edad"]]);
    expect(leerEnlacePersonal(otro)).toMatchObject({ estado: "conflicto", causa: expect.stringContaining("otro tipo") });
  });

  it("el panel muestra el nombre del campo solo encendido y la causa con el interruptor bloqueado", () => {
    const html = (wb: XlsformEditorWorkbook) => renderToStaticMarkup(<EnlacePersonal workbook={wb} onEditar={() => {}} />);
    expect(html(libro())).not.toContain("<code>");
    const wb = libro();
    aplicarEnlacePersonal(wb, true);
    expect(html(wb)).toContain("<code>t</code>");
    const conflicto = html(libro([["integer", "t", "Edad"]]));
    expect(conflicto).toContain("otro tipo");
    expect(conflicto).toMatch(/<button[^>]*disabled/);
  });
});
