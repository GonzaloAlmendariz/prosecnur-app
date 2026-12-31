// Conciliar a mano con Mailchimp: opciones del selector, valor actual y decisión que se guarda.
import { describe, expect, it } from "vitest";

import type { EnvioDeMailchimp, EnvioDelPlan, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { aConciliacion, hayPorConciliar, opcionesDelPublico, valorDe } from "./modeloConciliacion";

const envio = (sendId: string, label: string, campanaId = "correo.pregrado", campana = "Pregrado"): EnvioDelPlan => ({
  campanaId, campana, ronda: null, sendId, label, kind: sendId === "invitacion" ? "invitacion" : "recordatorio", posicion: 1, fecha: "",
  audiencia: "todos", plataforma: "mailchimp", estado: "previsto", enviadoAt: "", enviados: null, grupos: 0, conciliadoPor: null, efectividad: null,
});
const mc = (over: Partial<EnvioDeMailchimp>): EnvioDeMailchimp => ({
  mcId: "a1", titulo: "R1 mañana", enviadoAt: "", enviados: 400, campanaId: "correo.pregrado", sendId: "recordatorio-1",
  uso: "envio", grupo: "", por: "orden", ...over,
});
const publico = (mailchimp: EnvioDeMailchimp[], envios = [envio("invitacion", "Invitación"), envio("recordatorio-1", "Recordatorio 1")]): PublicoDelPlan => ({
  publico: "Estudiantes", envios, fueraDelPlan: [], otras: [], mailchimp, baseAlcanzable: null, efectivas: null,
});

describe("modeloConciliacion", () => {
  it("ofrece cada envío, cada envío en grupos A y B, y fuera del plan", () => {
    const op = opcionesDelPublico(publico([]));
    expect(op.map((o) => o.label)).toEqual([
      "Invitación", "Invitación, grupo A", "Invitación, grupo B",
      "Recordatorio 1", "Recordatorio 1, grupo A", "Recordatorio 1, grupo B", "Fuera del plan",
    ]);
    // Con dos campañas en el público, cada envío dice de cuál es.
    const dos = opcionesDelPublico(publico([], [envio("invitacion", "Invitación"), envio("invitacion", "Invitación", "correo.copia", "Copia")]));
    expect(dos[0].label).toBe("Invitación de Pregrado");
    expect(dos[3].label).toBe("Invitación de Copia");
  });

  it("el valor actual y la decisión que se guarda van por id de Mailchimp y sin el prefijo de la campaña", () => {
    const p = publico([]);
    expect(valorDe(mc({}))).toBe("envio|correo.pregrado|recordatorio-1");
    expect(valorDe(mc({ uso: "grupo", grupo: "B" }))).toBe("grupo|correo.pregrado|recordatorio-1|B");
    expect(valorDe(mc({ uso: "fuera", sendId: "" }))).toBe("fuera");
    expect(aConciliacion(mc({}), "grupo|correo.pregrado|recordatorio-1|A", p))
      .toEqual({ mcId: "a1", uso: "grupo", campaignId: "pregrado", sendId: "recordatorio-1", grupo: "A" });
    expect(aConciliacion(mc({}), "envio|correo.pregrado|invitacion", p))
      .toEqual({ mcId: "a1", uso: "envio", campaignId: "pregrado", sendId: "invitacion" });
    expect(aConciliacion(mc({ campanaId: "" }), "fuera", p)).toEqual({ mcId: "a1", uso: "fuera", campaignId: "pregrado" });
  });

  it("hay algo que conciliar solo si alguna campaña está emparejada por fecha o sin asignar", () => {
    expect(hayPorConciliar(publico([mc({ por: "registro" })]))).toBe(false);
    expect(hayPorConciliar(publico([mc({ por: "registro" }), mc({ mcId: "b1", por: "sin_asignar" })]))).toBe(true);
    expect(hayPorConciliar(publico([]))).toBe(false);
  });
});
