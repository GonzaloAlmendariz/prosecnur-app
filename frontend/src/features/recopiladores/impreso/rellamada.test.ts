// La ficha del operador dice dónde se anota la llamada acordada: en las columnas que el libro lleva.
import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { dondeSeAnotaLaRellamada } from "./ImpresionDelGuion";

const columna = (nombre: string, incluida: boolean) => ({ nombre, incluida, grupo: "operador", protegida: false, excluible: true });

describe("dónde se anota la rellamada", () => {
  it("en las columnas de rellamada que el libro lleva y, sin ellas, en la observación", () => {
    const con = (a: boolean, b: boolean) => normalizarConfigTelefonica({
      campaign_id: "telefonica.principal", observacion: "Observaciones",
      columnas: [columna("Cod pulso", true), columna("Fecha de rellamada", a), columna("Hora de rellamada", b)],
    });
    expect(dondeSeAnotaLaRellamada(con(true, true))).toBe("anótala en Fecha de rellamada y Hora de rellamada");
    expect(dondeSeAnotaLaRellamada(con(false, false))).toBe("anota la fecha y la hora en Observaciones");
  });
});
