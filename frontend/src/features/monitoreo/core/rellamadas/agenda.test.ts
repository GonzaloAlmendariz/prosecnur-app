import { describe, expect, it } from "vitest";

import type { CasoDeCola } from "../colaDeInsistenciaModel";
import { agendaDeRellamadas, casosDeLaFranja, conteoPorFranja, faltantePorCuota, filaDelCaso, notaDeLaCita } from "./agenda";

const caso = (codigo: string, extra: Partial<CasoDeCola> = {}): CasoDeCola => ({
  codigo, responsable: "Op-01", sinAsignar: false, status: "Contactar después", intentos: 2, fecha: "2026-11-16", observacion: "",
  variableCuota: "Región", cuota: "Norte", efectivaKobo: false, diasSinRegistro: 0, criterio: "", ordenTelefono: null, numTelefonos: null,
  telefonosIntentados: null, origen: null, ...extra,
});

// Miércoles 18 de noviembre de 2026, 10:00.
const AHORA = new Date(2026, 10, 18, 10);
const CASOS = [
  caso("T1", { observacion: "llamar el sábado" }),
  caso("T2", { observacion: "llamar el sábado", cuota: "Sur" }),
  caso("T3", { observacion: "llamar el sábado", fechaRellamada: "2026-11-24" }),
  caso("T4"),
  caso("T5", { status: "No contesta", observacion: "Buzón de voz" }),
  caso("T6", { observacion: "llamar en la noche", efectivaKobo: true }),
];

describe("agenda de rellamadas", () => {
  it("las columnas de la hoja mandan sobre la observación y lo que no pide llamada queda fuera", () => {
    const agenda = agendaDeRellamadas(CASOS, [], AHORA);
    expect(agenda.get("T1")).toMatchObject({ franja: "sabado", origen: "observacion" });
    expect(agenda.get("T3")).toMatchObject({ franja: "proxima", origen: "hoja" });
    expect(agenda.get("T4")).toMatchObject({ franja: "sin", origen: null });
    expect(agenda.has("T5")).toBe(false);
    expect(agenda.has("T6")).toBe(false);
    expect(conteoPorFranja(CASOS, agenda).map((f) => [f.id, f.casos])).toEqual([["sabado", 2], ["proxima", 1], ["sin", 1]]);
  });

  it("lo elegido en la app vale hasta que la hoja registra otra llamada", () => {
    const corregida = { codigo: "t-1", fecha: "2026-11-18", hora: null, fila: filaDelCaso(CASOS[0]) };
    expect(agendaDeRellamadas(CASOS, [corregida], AHORA).get("T1")).toMatchObject({ franja: "ahora", origen: "app" });
    const llamado = [{ ...CASOS[0], intentos: 3 }];
    expect(agendaDeRellamadas(llamado, [corregida], AHORA).get("T1")).toMatchObject({ franja: "sabado", origen: "observacion" });
    const sin = { ...corregida, fecha: null };
    expect(agendaDeRellamadas(CASOS, [sin], AHORA).get("T1")).toMatchObject({ franja: "sin", origen: "app" });
  });

  it("en la franja van primero las cuotas a las que les falta más", () => {
    const agenda = agendaDeRellamadas(CASOS, [], AHORA);
    const faltantes = faltantePorCuota([{ actor: "norte", effective: 90, meta: 100 }, { actor: "Sur", effective: 20, meta: 100 }, { actor: "Este", effective: 1, meta: null }]);
    expect(faltantes.size).toBe(2);
    expect(casosDeLaFranja(CASOS, agenda, "sabado", faltantes).map((c) => c.codigo)).toEqual(["T2", "T1"]);
    expect(notaDeLaCita(agenda.get("T1"))).toBe("llamar: sábado");
    expect(notaDeLaCita(agenda.get("T4"))).toBe("");
  });
});
