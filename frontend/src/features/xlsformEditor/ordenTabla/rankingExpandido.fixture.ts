// Un ranking escrito fila por fila, con la forma de la Encuesta de medios de la DCI (lista de 3 opciones, 3 lugares).
import type { XlsformEditorWorkbook } from "../types";

const cols = ["type", "name", "label", "relevant", "appearance", "choice_filter", "calculation"];
export const filasDci = (): string[][] => [
  ["integer", "edad", "Edad", "", "", "", ""],
  ["select_multiple medios", "p2", "¿Qué medios busca? Hasta 5.", "", "", "", ""],
  ["text", "p2_otro", "¿Qué otro medio?", "selected(${p2}, '88')", "", "", ""],
  ["note", "p2_nota", "Ordene los medios que marcó:", "count-selected(${p2}) > 1", "", "", ""],
  ["begin_group", "p2_orden", "", "count-selected(${p2}) > 1", "field-list", "", ""],
  ["select_one lugares3", "p2_cab", "", "", "label", "name <= count-selected(${p2})", ""],
  ["select_one lugares3", "p2_l1", "PuntoEdu", "selected(${p2}, '1')", "list-nolabel", "name <= count-selected(${p2})", ""],
  ["select_one lugares3", "p2_l2", "Instagram", "selected(${p2}, '2')", "list-nolabel", "name <= count-selected(${p2})", ""],
  ["select_one lugares3", "p2_l88", "Otro", "selected(${p2}, '88')", "list-nolabel", "name <= count-selected(${p2})", ""],
  ["end_group", "p2_orden", "", "", "", "", ""],
  ["calculate", "p2_1ra", "", "", "", "", "if(${p2_l1} = '1', '1', '')"],
  ["calculate", "p2_2da", "", "", "", "", "if(${p2_l1} = '2', '1', '')"],
  ["text", "p3", "Comentario", "", "", "", ""],
];
export const wbDci = (rows = filasDci()): XlsformEditorWorkbook => ({
  survey: { columns: cols, rows },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [["medios", "1", "PuntoEdu"], ["medios", "2", "Instagram"], ["medios", "88", "Otro"], ["lugares3", "1", "1.º"], ["lugares3", "2", "2.º"], ["lugares3", "3", "3.º"]],
  },
  settings: { columns: [], rows: [] },
});

