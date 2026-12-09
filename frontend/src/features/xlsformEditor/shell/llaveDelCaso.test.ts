// El cuestionario pregunta la llave del caso que declaró Material de campo (decisión de Gonzalo, 2026-12-09).
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { avisosDelFormulario } from "./avisosDelFormulario";
import { avisoLlaveDelCaso, ID_AVISO_LLAVE_DEL_CASO, preguntaLaLlave } from "./llaveDelCaso";

const llave = { nombre: "Código de usuario", campo: "codigo_de_usuario" };
const conFilas = (rows: string[][]): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label::Español (es)"], rows },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_title", "form_id"], rows: [["Demo", "demo"]] },
});

describe("llave del caso en el cuestionario", () => {
  it("la reconoce por el nombre de la pregunta o por su etiqueta, sin importar tildes ni mayúsculas", () => {
    expect(preguntaLaLlave(conFilas([["text", "codigo_de_usuario", "Su código"]]), llave)).toBe(true);
    expect(preguntaLaLlave(conFilas([["text", "p1", "Código de Usuario"]]), llave)).toBe(true);
  });

  it("un grupo con ese nombre no cuenta como pregunta", () => {
    expect(preguntaLaLlave(conFilas([["begin_group", "codigo_de_usuario", "Código de usuario"], ["end_group", "", ""]]), llave)).toBe(false);
  });

  it("avisa cuando ninguna pregunta la trae y sugiere el nombre", () => {
    const aviso = avisoLlaveDelCaso(conFilas([["text", "nombre", "Nombre"]]), llave);
    expect(aviso?.id).toBe(ID_AVISO_LLAVE_DEL_CASO);
    expect(aviso?.level).toBe("warn");
    expect(aviso?.detail).toContain('"Código de usuario"');
    expect(aviso?.detail).toContain("codigo_de_usuario");
  });

  it("sin llave declarada en Material no hay aviso", () => {
    expect(avisoLlaveDelCaso(conFilas([["text", "nombre", "Nombre"]]), null)).toBeNull();
  });

  it("la tarjeta de la biblioteca lo cuenta igual que la cabecera", () => {
    const wb = conFilas([["text", "nombre", "Nombre"]]);
    const sin = avisosDelFormulario(wb, []).avisos.length;
    const con = avisosDelFormulario(wb, [], llave).avisos;
    expect(con).toHaveLength(sin + 1);
    expect(con.some((d) => d.id === ID_AVISO_LLAVE_DEL_CASO)).toBe(true);
  });
});
