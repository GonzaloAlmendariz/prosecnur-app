import { expect, test } from "vitest";
import { agruparNotas } from "./agruparNotas";

test("las notas iguales se reúnen con su conteo y conservan sus filas", () => {
  const nota = (rowIndex: number, title = "Obligatoria solo cuando se muestra") => ({ id: `n-${rowIndex}`, title, detail: "Detalle", rowIndex });
  const grupos = agruparNotas([nota(1), nota(2, "Otra"), nota(3)]);
  expect(grupos.map((g) => g.titulo)).toEqual(["2 preguntas son obligatorias solo cuando se muestran", "Otra"]);
  expect(grupos[0]!.notas.map((n) => n.rowIndex)).toEqual([1, 3]);
});
