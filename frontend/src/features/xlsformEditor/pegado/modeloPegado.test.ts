import { describe, expect, test } from "vitest";
import { createBlankWorkbook, rowToRecord } from "../parsing/sheetUtils";
import { conTipoElegido, faltante, insertarPiezas, reglasDe, revisar, seAgrega } from "./modeloPegado";

const TEXTO = `DATOS GENERALES
1. ¿Cuántos años tiene?
2. ¿Qué canales usa? (Marque todas)
Teléfono
Otro
Ninguno
Sección 2
3. ¿Usa internet?
Sí
No
4. ¿Tiene celular?
Sí
No

Muchas gracias por el tiempo que nos ha dedicado, que tenga un buen día en compañía de su familia.`;

const filas = (piezas = revisar(TEXTO)) => {
  const libro = createBlankWorkbook();
  const n = insertarPiezas(libro, 0, piezas);
  return { libro, n, tipos: libro.survey.rows.map((_, i) => rowToRecord(libro.survey, i)) };
};

describe("agregar un cuestionario pegado", () => {
  test("escribe secciones cerradas, reglas y el texto de Otro, y comparte la lista repetida", () => {
    const { tipos, n, libro } = filas();
    expect(n).toBe(tipos.length);
    expect(tipos.map((f) => f.type)).toEqual([
      "begin_group", "integer", "select_multiple lista_canales_usa", "text", "end_group",
      "begin_group", "select_one si_no", "select_one si_no", "end_group",
    ]);
    expect(tipos[1]!.constraint).toBe(". >= 0 and . <= 110");
    expect(tipos[2]!.constraint).toBe("not(selected(., '3') and count-selected(.) > 1)");
    expect(tipos[3]!.relevant).toBe("selected(${canales_usa}, '2')");
    expect(libro.choices.rows).toHaveLength(5);
  });

  test("lo no reconocido espera un tipo y no se agrega hasta tenerlo", () => {
    const ultima = revisar(TEXTO).at(-1)!;
    expect([faltante(ultima), seAgrega(ultima)]).toEqual(["Sin tipo", false]);
    const nota = conTipoElegido(ultima, "note");
    expect([faltante(nota), seAgrega(nota)]).toEqual([null, true]);
  });

  test("una regla apagada no se escribe y una pieza excluida tampoco", () => {
    const piezas = revisar(TEXTO);
    piezas[1] = { ...piezas[1]!, apagadas: ["limite"] };
    piezas[2] = { ...piezas[2]!, incluida: false };
    const { tipos } = filas(piezas);
    expect(tipos[1]!.constraint).toBe("");
    expect(tipos.some((f) => f.type.startsWith("select_multiple"))).toBe(false);
  });

  test("las reglas se dicen en palabras", () => {
    expect(reglasDe(revisar(TEXTO)[2]!).map((r) => r.texto)).toEqual([
      '"Ninguno" no se puede marcar junto con otras opciones',
      '"Otro" abre una pregunta de texto para especificar',
    ]);
  });
});
