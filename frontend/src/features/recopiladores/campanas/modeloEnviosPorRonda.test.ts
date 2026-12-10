// Los envíos del plan por ronda: la misma ronda de todos los públicos junta, con el tono de la línea de tiempo.
import { describe, expect, it } from "vitest";

import type { EnvioDelPlan, PlanDelEstudio, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { conteoPorTono, rondaInicial, rondasDelPlan, sobreInicial } from "./modeloEnviosPorRonda";
import { marcaDelSobre } from "./SobreAbierto";

const envio = (over: Partial<EnvioDelPlan>): EnvioDelPlan => ({
  campanaId: "correo.est", campana: "Estudiantes", sendId: "invitacion", label: "Invitación", kind: "invitacion",
  posicion: 1, fecha: "", audiencia: "todos", estado: "previsto", enviadoAt: "", enviados: null, grupos: 0, conciliadoPor: null, efectividad: null, ...over,
});

const publico = (nombre: string, envios: EnvioDelPlan[], fuera: PublicoDelPlan["fueraDelPlan"] = []): PublicoDelPlan => ({ publico: nombre, envios, fueraDelPlan: fuera, otras: [], baseAlcanzable: null, efectivas: null });

const plan = (publicos: PublicoDelPlan[], hoy = "2026-12-10"): PlanDelEstudio => ({ hoy, lecturaMailchimpAt: "2026-12-10T08:00:00", inicio: "", anterioresAlInicio: 0, deOtroEstudio: 0, efectividadFuente: "sin_lectura", publicos, sinPublicoMailchimp: [] });

const estudiantes = publico("Estudiantes", [
  envio({ fecha: "2026-11-23", estado: "enviado", enviadoAt: "2026-11-23T09:00:00", enviados: 4820, grupos: 1 }),
  envio({ sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, fecha: "2026-11-26", estado: "enviado", enviadoAt: "2026-11-26T08:30:00", enviados: 3300, grupos: 2 }),
  envio({ sendId: "recordatorio-2", label: "Último recordatorio", kind: "recordatorio", posicion: 3, fecha: "2026-12-14", estado: "borrador" }),
]);
const docentes = publico("Docentes", [
  envio({ campanaId: "correo.doc", campana: "Docentes", fecha: "2026-11-23", estado: "enviado", enviadoAt: "2026-11-23T15:00:00", enviados: 612, grupos: 1 }),
  envio({ campanaId: "correo.doc", campana: "Docentes", sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, fecha: "2026-12-08" }),
]);

describe("modeloEnviosPorRonda", () => {
  it("junta el mismo envío de cada público en su ronda, ordenado por fecha y hora", () => {
    const rondas = rondasDelPlan(plan([estudiantes, docentes]));
    expect(rondas.map((r) => [r.clave, r.rotulo, r.sobres.length])).toEqual([
      ["invitacion", "Invitación", 2],
      ["recordatorio-1", "Recordatorio 1", 2],
      ["recordatorio-2", "Recordatorio 2", 1],
    ]);
    expect(rondas[0].sobres.map((s) => [s.publico, s.hora, s.tono, s.enviados])).toEqual([
      ["Estudiantes", "09:00", "enviado", 4820],
      ["Docentes", "15:00", "enviado", 612],
    ]);
    expect(rondas[0]).toMatchObject({ desde: "2026-11-23", hasta: "2026-11-23" });
    // El nombre del envío es el del plan ("Último recordatorio"), la pestaña lleva el número de la ronda.
    expect(rondas[2].sobres[0]).toMatchObject({ nombre: "Último recordatorio", ronda: 2, tono: "listo", enviados: null, hora: "", destinatarios: "Todos" });
    expect(marcaDelSobre(rondas[2].sobres[0])).toBe("R2");
    expect(marcaDelSobre(rondas[0].sobres[0])).toBe("I");
  });

  it("usa el tono de la línea de tiempo: fecha pasada sin envío y grupos de una prueba de horarios", () => {
    const r1 = rondasDelPlan(plan([estudiantes, docentes]))[1];
    expect(r1.sobres.map((s) => [s.publico, s.tono, s.grupos])).toEqual([
      ["Estudiantes", "enviado", 2],
      ["Docentes", "pasado", 0],
    ]);
    expect(conteoPorTono(r1)).toEqual([{ tono: "enviado", n: 1 }, { tono: "pasado", n: 1 }]);
    expect(sobreInicial(r1)?.publico).toBe("Docentes");
  });

  it("lo enviado fuera del plan va en su propia ronda, al final", () => {
    const conFuera = publico("Egresados", [envio({ campanaId: "correo.egr", fecha: "2026-11-24" })], [
      { dia: "2026-11-27", campanas: 2, titulos: ["Egresados A", "Egresados B"], enviados: 900, campanaId: "correo.egr", efectividad: null },
    ]);
    const rondas = rondasDelPlan(plan([conFuera]));
    const ultima = rondas[rondas.length - 1];
    expect(ultima).toMatchObject({ clave: "fuera", rotulo: "Fuera del plan" });
    expect(ultima.sobres[0]).toMatchObject({ nombre: "Ronda 1 en Mailchimp", tono: "fuera", sendId: null, grupos: 2, enviados: 900, titulos: ["Egresados A", "Egresados B"] });
    // Con rondas fuera de la app, la invitación de fecha pasada no se da por incumplida.
    expect(rondas[0].sobres[0].tono).toBe("sin_conciliar");
  });

  it("abre la ronda de lo próximo por salir; si todo salió, la última con envíos", () => {
    const rondas = rondasDelPlan(plan([estudiantes, docentes]));
    expect(rondaInicial(rondas, "2026-12-10")).toBe("recordatorio-2");
    const cerrado = rondasDelPlan(plan([publico("Estudiantes", [estudiantes.envios[0], estudiantes.envios[1]])]));
    expect(rondaInicial(cerrado, "2026-12-10")).toBe("recordatorio-1");
    expect(rondaInicial([], "2026-12-10")).toBe("");
  });

  it("la hora del envío real está en la misma zona que su día (un ISO con zona se pasa a la hora local)", () => {
    const iso = "2026-12-10T02:30:00Z";
    const p = publico("Docentes", [envio({ fecha: "2026-12-09", estado: "enviado", enviadoAt: iso, enviados: 10, grupos: 1 })]);
    const s = rondasDelPlan(plan([p]))[0].sobres[0];
    const f = new Date(iso);
    const local = `${String(f.getHours()).padStart(2, "0")}:${String(f.getMinutes()).padStart(2, "0")}`;
    const dia = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
    expect([s.dia, s.hora]).toEqual([dia, local]);
  });
});
