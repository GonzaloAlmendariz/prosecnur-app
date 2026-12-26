import { describe, expect, it } from "vitest";

import type { MailSend } from "../../../../api/materialMail";
import { aplicarPlan, cambiosDelPlan, motivoParaEvitar, planInicial } from "./planDeEnvios";

const inv = (date?: string): MailSend => ({ send_id: "invitacion", kind: "invitacion", label: "Invitación", audience: "todos", ...(date ? { date } : {}) });
const rec = (k: number, date?: string): MailSend => ({ send_id: `recordatorio-${k}`, kind: "recordatorio", label: `Recordatorio ${k}`, audience: "ambos", ...(date ? { date } : {}) });
const nada = { salidos: new Map<string, string>(), eventos: [], hoy: "2027-03-01" };
const plan = { inicio: "2027-03-02", recordatorios: 2, dias: 4, sinFinDeSemana: true };

describe("plan de envíos", () => {
  it("sin recordatorios propone dos cada cuatro días; con plan, repite el suyo", () => {
    expect(planInicial([inv()], new Map())).toEqual({ inicio: "", recordatorios: 2, dias: 4, sinFinDeSemana: true });
    expect(planInicial([inv("2027-03-02"), rec(1, "2027-03-05"), rec(2, "2027-03-08"), rec(3, "2027-03-11")], new Map())).toMatchObject({ inicio: "2027-03-02", recordatorios: 3, dias: 3 });
  });

  it("agrega los recordatorios y pasa el que cae en sábado al lunes", () => {
    // Martes 2 de marzo de 2027; +4 es sábado 6 y pasa al lunes 8; +4 es viernes 12.
    expect(aplicarPlan([inv()], plan, nada).map((e) => [e.label, e.date])).toEqual([
      ["Invitación", "2027-03-02"], ["Recordatorio 1", "2027-03-08"], ["Recordatorio 2", "2027-03-12"],
    ]);
    expect(aplicarPlan([inv()], { ...plan, sinFinDeSemana: false }, nada).map((e) => e.date)).toEqual(["2027-03-02", "2027-03-06", "2027-03-10"]);
  });

  it("evita las fechas del calendario académico", () => {
    const eventos = [{ id: "e", nombre: "Exámenes parciales", desde: "2027-03-08", hasta: "2027-03-12" }];
    expect(aplicarPlan([inv()], { ...plan, recordatorios: 1 }, { ...nada, eventos })[1].date).toBe("2027-03-15");
    expect(motivoParaEvitar("2027-03-09", eventos)).toBe("Coincide con Exámenes parciales");
    expect(motivoParaEvitar("2027-03-06", [])).toBe("Cae en sábado");
    expect(motivoParaEvitar("2027-03-16", eventos)).toBe("");
  });

  it("no mueve ni quita un envío que ya salió, y cuenta desde su salida", () => {
    const envios = [inv("2027-03-01"), rec(1, "2027-03-04"), rec(2, "2027-03-08")];
    const salidos = new Map([["invitacion", "2027-03-03"], ["recordatorio-1", "2027-03-09"]]);
    const out = aplicarPlan(envios, { ...plan, recordatorios: 2, dias: 2 }, { ...nada, salidos });
    expect(out.map((e) => e.date)).toEqual(["2027-03-01", "2027-03-04", "2027-03-11"]);
    expect(aplicarPlan(envios, { ...plan, recordatorios: 0 }, { ...nada, salidos }).map((e) => e.send_id)).toEqual(["invitacion", "recordatorio-1"]);
  });

  it("no planifica un recordatorio en un día que ya pasó", () => {
    const salidos = new Map([["invitacion", "2027-03-02"]]);
    expect(aplicarPlan([inv("2027-03-02")], { ...plan, dias: 3 }, { ...nada, salidos, hoy: "2027-03-17" }).map((e) => e.date)).toEqual(["2027-03-02", "2027-03-17", "2027-03-22"]);
  });

  it("dice qué cambia en cada envío", () => {
    const antes = [inv("2027-03-02"), rec(1, "2027-03-05"), rec(2)];
    const despues = aplicarPlan(antes, { ...plan, recordatorios: 1 }, nada);
    expect(cambiosDelPlan(antes, despues, new Map()).map((c) => [c.label, c.tipo])).toEqual([
      ["Invitación", "igual"], ["Recordatorio 1", "cambia"], ["Recordatorio 2", "se_quita"],
    ]);
  });

  it("sin fecha de invitación no cambia nada", () => {
    const envios = [inv(), rec(1)];
    expect(aplicarPlan(envios, { ...plan, inicio: "" }, nada)).toEqual(envios);
  });
});
