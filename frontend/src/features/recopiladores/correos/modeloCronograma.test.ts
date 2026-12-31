import { describe, expect, test } from "vitest";

import { normalizarCronogramaDeEnvios } from "../../../api/materialCorreoCronograma";
import { detalleDeLaMarca, diasConEnvio, marcaDeLaFila, marcasUsadas } from "./modeloCronograma";

const alcance = (tipo: string, n: number) => ({ tipo, rotulo: "x", n_publicos: n });
const c = normalizarCronogramaDeEnvios({
  dias: ["07", "08", "09", "10"].map((d) => ({ fecha: `2026-12-${d}`, letra: "L", dia: Number(d), mes: "dic" })),
  filas: [
    { nombre: "Invitación, ronda 1", fecha: "2026-12-07", publicos_rotulo: "4 de 4 públicos", alcance: alcance("todos_los_publicos", 4), sin_registro: {} },
    { nombre: "Recordatorio 1, ronda 1", fecha: "2026-12-09", publicos_rotulo: "4 de 4 públicos", alcance: alcance("todos_los_publicos", 4), sin_registro: "Egresados" },
    { nombre: "Recordatorio 2", publicos_rotulo: "Docentes", sin_registro: {} },
  ],
});

describe("modeloCronograma", () => {
  test("solo los días con envío ocupan una columna", () => {
    expect(diasConEnvio(c).map((d) => d.dia)).toEqual([7, 9]);
  });
  test("una fecha pasada sin registro manda sobre el alcance y nombra a los públicos que faltan", () => {
    expect(c.filas.map(marcaDeLaFila)).toEqual(["todos_los_publicos", "sin_registro", null]);
    expect(detalleDeLaMarca(c.filas[1])).toBe("Fecha pasada sin envío registrado: Egresados");
  });
  test("la leyenda solo trae las marcas que se usan", () => {
    expect(marcasUsadas(c)).toEqual(["todos_los_publicos", "sin_registro"]);
  });
});
