import { describe, expect, it } from "vitest";

import { facultadesParticipantes } from "../facultadesParticipantesModel";

/**
 * Ronda 3 (verificador): la tarjeta mostraba 15 switches (facultades con
 * alumnos en el marco construido) y el punto de partida decía "16 facultades
 * declaradas". La lista son las categorías declaradas del criterio Facultad del
 * estudiante; una facultad ya excluida sigue en la lista para poder volver a
 * encenderla, aunque al reconstruir haya salido del marco.
 */
const catalogo = [
  { key: "andres", label: "Andres" },
  { key: "nestor_de_ricardo_diana", label: "Nestor DE Ricardo Diana" },
  { key: "consorcio", label: "CONSORCIO" },
];

describe("facultades que participan", () => {
  it("salen de las categorías declaradas del criterio Facultad", () => {
    const r = facultadesParticipantes({ catalogo, declaradas: ["andres", "nestor_de_ricardo_diana"], excluidas: [], respaldo: [] });
    expect(r.map((f) => f.label)).toEqual(["Andres", "Nestor DE Ricardo Diana"]);
  });

  it("sin categorías declaradas usa todo el catálogo", () => {
    expect(facultadesParticipantes({ catalogo, declaradas: [], excluidas: [], respaldo: [] })).toHaveLength(3);
  });

  it("una excluida que no está entre las declaradas se conserva para poder encenderla", () => {
    const r = facultadesParticipantes({ catalogo, declaradas: ["andres"], excluidas: ["CONSORCIO"], respaldo: [] });
    expect(r.map((f) => f.label)).toEqual(["Andres", "CONSORCIO"]);
  });

  it("sin catálogo cae a las facultades del marco", () => {
    const r = facultadesParticipantes({ catalogo: [], declaradas: [], excluidas: [], respaldo: [{ key: "x", label: "X" }] });
    expect(r).toEqual([{ key: "x", label: "X" }]);
  });
});
