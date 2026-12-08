// Contenido de una sección en su ficha (recorrido del 2026-12-08). Mata: el Contenido numeraba 27 la pregunta que la
// cabecera llamaba 23 (contaba start, end y demás automáticos), decía "9 elementos" junto a "8 preguntas" y mostraba
// `${nombre_m}` crudo en vez de [Texto de la pregunta].
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import type { XlsformEditorSheet } from "../../types";
import { ContenidoFicha } from "./ContenidoFicha";
import { numeroDePregunta, piezasDeBloque, resumenDeContenido } from "./modeloFicha";

const survey: XlsformEditorSheet = {
  columns: ["type", "name", "label", "repeat_count"],
  rows: [
    ["start", "start", "", ""],
    ["end", "end", "", ""],
    ["deviceid", "deviceid", "", ""],
    ["integer", "n", "¿Cuántas personas viven en el hogar?", ""],
    ["begin_repeat", "miembro", "Miembro del hogar", "${n}"],
    ["text", "nombre_m", "Primer nombre del miembro del hogar", ""],
    ["select_one rel", "relacion", "¿Qué relación tiene ${nombre_m} con el jefe del hogar?", ""],
    ["calculate", "es_jefe", "", ""],
    ["end_repeat", "miembro", "", ""],
    ["begin_group", "resumen", "Resumen del hogar", ""],
    ["calculate", "c1", "", ""],
    ["calculate", "c2", "", ""],
    ["end_group", "resumen", "", ""],
  ],
};
const structure = parseBuilderStructure(survey);
const fila = (name: string) => structure.outline.find((x) => x.name === name)!.rowIndex;
const html = (seccion: string) => renderToStaticMarkup(<ContenidoFicha structure={structure} filaSeccion={fila(seccion)} onSelectRow={() => {}} />);

describe("Contenido de la sección", () => {
  test("numera igual que la cabecera de cada pregunta: sin los campos automáticos", () => {
    expect(numeroDePregunta(structure, fila("nombre_m"))).toBe(2);
    const marcado = html("miembro");
    expect(marcado).toContain('<span class="xfcs__num">2</span>');
    expect(marcado).toContain('<span class="xfcs__num">3</span>');
    expect(marcado).not.toContain('<span class="xfcs__num">5</span>');
  });

  test("cuenta por clase, como la cabecera", () => {
    expect(html("miembro")).toContain("2 preguntas y 1 cálculo");
    expect(html("resumen")).toContain("2 cálculos");
    expect(resumenDeContenido(piezasDeBloque(structure, fila("miembro")))).toBe("2 preguntas y 1 cálculo");
    expect(resumenDeContenido([])).toBe("Vacía");
    expect(resumenDeContenido(structure.outline.filter((x) => ["start", "n"].includes(x.name)))).toBe("1 pregunta y 1 campo automático");
  });

  test("las referencias se leen con el texto de la pregunta citada", () => {
    const marcado = html("miembro");
    expect(marcado).toContain("¿Qué relación tiene [Primer nombre del miembro del hogar] con el jefe del hogar?");
    expect(marcado).not.toContain("${nombre_m}");
  });
});
