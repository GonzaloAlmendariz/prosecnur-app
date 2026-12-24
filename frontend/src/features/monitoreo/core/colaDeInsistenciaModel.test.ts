import { describe, expect, it } from "vitest";
import { fraseDelReparto, mensajeDeLaCola, type CasoDeCola } from "./colaDeInsistenciaModel";

describe("fraseDelReparto", () => {
  it('sin nadie en cola no dice "0 responsables" ni "0 por llamar"', () => {
    expect(fraseDelReparto({ equipo: 0, repartidos: 400, porLlamarAsignados: 0 })).toBe(
      "Ningún responsable tiene casos en cola. La hoja reparte 400 casos.",
    );
    expect(fraseDelReparto({ equipo: 0, repartidos: null, porLlamarAsignados: 0 })).toBe("Ningún responsable tiene casos en cola.");
  });

  it("con equipo en cola dice quién, cuánto falta por llamar y cuánto reparte la hoja", () => {
    expect(fraseDelReparto({ equipo: 3, repartidos: 1153, porLlamarAsignados: 6 })).toBe(
      "3 responsables con casos en cola; 6 por llamar, ya asignados. La hoja reparte 1,153 casos.",
    );
    expect(fraseDelReparto({ equipo: 1, repartidos: 1, porLlamarAsignados: 1 })).toBe(
      "1 responsable con casos en cola; 1 por llamar, ya asignado. La hoja reparte 1 caso.",
    );
  });
});

describe("mensajeDeLaCola", () => {
  const caso = (extra: Partial<CasoDeCola>): CasoDeCola => ({
    codigo: "TEL0001", responsable: "Carla Mendoza", sinAsignar: false, status: "No contesta", intentos: 1, fecha: "2026-11-09",
    observacion: "", variableCuota: "", cuota: "", efectivaKobo: false, diasSinRegistro: null, criterio: "",
    ordenTelefono: null, numTelefonos: null, telefonosIntentados: null, origen: null, ...extra,
  });

  it("un caso por línea con intentos, resultado y fecha, en el orden de la tabla", () => {
    expect(mensajeDeLaCola("Cola de Carla Mendoza", [
      caso({}),
      caso({ codigo: "TEL0002", intentos: 3, status: "Apagado", fecha: "2026-11-12" }),
      caso({ codigo: "TEL0003", intentos: null, status: "", fecha: null, sinAsignar: true }),
    ], "16 nov")).toBe([
      "Cola de Carla Mendoza al 16 nov (3 casos)",
      "- TEL0001: 1 intento, No contesta, 9 nov",
      "- TEL0002: 3 intentos, Apagado, 12 nov",
      "- TEL0003 (sin asignar)",
    ].join("\n"));
  });
});
