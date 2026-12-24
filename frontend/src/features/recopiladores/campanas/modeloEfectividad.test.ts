// Rendimiento por envío del plan del estudio: orden por fecha, rótulos de la línea de tiempo y escala del aporte.
import { describe, expect, it } from "vitest";

import type { EnvioDelPlan, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { efectividadDelPlan, efectividadDelPublico } from "./modeloEfectividad";

const cif = (recibieron: number, respondieron: number | null, aporte: number | null) => ({ recibieron, abrieron: null, clic: null, respondieron, aporte });

const envio = (over: Partial<EnvioDelPlan>): EnvioDelPlan => ({
  campanaId: "correo.e", campana: "Estudiantes", ronda: null, sendId: "invitacion", label: "Invitación", kind: "invitacion", posicion: 1,
  fecha: "2026-11-01", audiencia: "todos", estado: "enviado", enviadoAt: "2026-11-02T13:00:00+00:00", enviados: 10, grupos: 1,
  conciliadoPor: null, efectividad: null, ...over,
});

const publico: PublicoDelPlan = {
  publico: "Estudiantes", otras: [], baseAlcanzable: 100, efectivas: 30,
  envios: [
    envio({ efectividad: cif(90, 20, 0.2) }),
    envio({ sendId: "r1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, enviadoAt: "", fecha: "2026-11-09" }),
  ],
  fueraDelPlan: [
    { dia: "2026-11-05", campanas: 2, enviados: 80, titulos: ["R mañana", "R tarde"], campanaId: "correo.e", efectividad: cif(70, 10, 0.1) },
  ],
};

describe("modeloEfectividad", () => {
  it("ordena por fecha, rotula como la línea de tiempo y escala el aporte sobre el más alto", () => {
    const e = efectividadDelPublico(publico);
    expect(e.filas.map((f) => [f.dia, f.marca, f.rotulo, f.partes, f.barra])).toEqual([
      ["2026-11-02", "I", "Invitación", 1, 100],
      ["2026-11-05", "1", "Ronda 1 en Mailchimp", 2, 50],
    ]);
    expect(e.atribuidas).toBe(30);
    expect(e.base).toBe(100);
  });

  it("sin respuestas atribuidas (Monitoreo sin universo) no suma ni dibuja aporte", () => {
    const e = efectividadDelPublico({ ...publico, envios: [envio({ efectividad: cif(90, null, null) })], fueraDelPlan: [] });
    expect(e.atribuidas).toBeNull();
    expect(e.filas[0].barra).toBe(0);
  });

  it("ubica el envío en el día local, no en el día UTC del timestamp", () => {
    const e = efectividadDelPublico({ ...publico, envios: [envio({ enviadoAt: "2026-11-04T01:00:00+00:00", efectividad: cif(1, 0, 0) })], fueraDelPlan: [] });
    const local = new Date("2026-11-04T01:00:00+00:00");
    const esperado = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
    expect(e.filas[0].dia).toBe(esperado);
  });

  it("deja fuera los públicos sin ningún envío leído", () => {
    expect(efectividadDelPlan([publico, { ...publico, publico: "Docentes", envios: [], fueraDelPlan: [] }]).map((p) => p.publico)).toEqual(["Estudiantes"]);
  });
});
