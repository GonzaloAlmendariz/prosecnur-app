// Formulario de prueba del punto 2 de Gonzalo (2026-12-04): tiene 2 hijas y 1 hijo, el total no puede pasar de la suma.
// El cálculo `total_hijos` suma las dos cantidades y la restricción de `hijos_total` lo usa.
import type { XlsformEditorWorkbook } from "../../../../types";

export const HIJOS: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "constraint", "calculation"],
    rows: [
      ["integer", "hijas", "¿Cuántas hijas tiene?", "", ""],
      ["integer", "hijos", "¿Cuántos hijos varones tiene?", "", ""],
      ["calculate", "total_hijos", "", "", "${hijas} + ${hijos}"],
      ["integer", "hijos_total", "¿Cuántos hijos tiene en total?", ". <= ${total_hijos}", ""],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_id"], rows: [["hijos"]] },
} as XlsformEditorWorkbook;
