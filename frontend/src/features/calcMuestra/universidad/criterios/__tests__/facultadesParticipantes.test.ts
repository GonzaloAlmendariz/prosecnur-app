import { describe, expect, it } from "vitest";

import { facultadesParticipantes, notasDeFacultades } from "../facultadesParticipantesModel";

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

describe("lo que la lista no dice sola (QA final de aulas, tanda de redacción)", () => {
  // En qa_r3: "Nestor DE Ricardo Diana" está declarada y tiene 0 elegibles, y
  // "Nestor DE POSGRADO" y CONSORCIO tienen estudiantes en la base pero el
  // criterio Facultad del estudiante no las declara, así que no salen en la
  // lista. Ninguna de las dos cosas se veía.
  const cobertura = [
    { nombre: "Andres", universo: 3359, elegibles: 2969 },
    { nombre: "Nestor DE Ricardo Diana", universo: 363, elegibles: 0 },
    { nombre: "Nestor DE POSGRADO", universo: 3163, elegibles: 0 },
    { nombre: "CONSORCIO DE UNIVERSIDADES", universo: 40, elegibles: 0 },
  ];
  const lista = [
    { key: "andres", label: "Andres" },
    { key: "nestor_de_ricardo_diana", label: "Nestor DE Ricardo Diana" },
  ];

  it("marca la declarada sin elegibles y nombra las que el criterio no declara, por clave", () => {
    const r = notasDeFacultades({ lista, cobertura });
    expect([...r.sinElegibles]).toEqual(["NESTOR DE RICARDO DIANA"]);
    expect(r.fueraDelCriterio).toEqual(["Nestor DE POSGRADO", "CONSORCIO DE UNIVERSIDADES"]);
  });

  it("sin cobertura publicada no afirma nada", () => {
    const r = notasDeFacultades({ lista, cobertura: [] });
    expect(r.sinElegibles.size).toBe(0);
    expect(r.fueraDelCriterio).toEqual([]);
  });

  it("una facultad sin estudiantes en la base no se anuncia como fuera del criterio", () => {
    const r = notasDeFacultades({ lista, cobertura: [{ nombre: "Vacía", universo: 0, elegibles: 0 }] });
    expect(r.fueraDelCriterio).toEqual([]);
  });
});
