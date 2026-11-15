/**
 * Checklist QA aulas o3b, ítem 12: los controles del Explorador no llevan
 * puntos suspensivos ("Filtrar por", "Elegir columna").
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraAulasState } from "../../../../../api/client";
import { ExploradorBasesTab } from "../ExploradorBasesTab";

const conMarco = {
  frame: {
    aula_frame: [
      { classroom_id: "CH-1", faculty: "Ciencias", modality: "Presencial", eligible_students: 30 },
      { classroom_id: "CH-2", faculty: "Letras", modality: "Virtual", eligible_students: 12 },
      { classroom_id: "CH-3", faculty: "Ciencias", modality: "Presencial", eligible_students: 22 },
    ],
  },
} as unknown as CalcMuestraAulasState;

describe("Explorador, controles sin puntos suspensivos (o3b, 12)", () => {
  it("el control de filtro dice Filtrar por y su primera opción Elegir columna", () => {
    const html = renderToStaticMarkup(<ExploradorBasesTab aulasState={conMarco} workspace={null} />);
    expect(html).toContain("<span>Filtrar por</span>");
    expect(html).toContain(">Elegir columna</option>");
    expect(html).not.toContain("…");
  });
});
