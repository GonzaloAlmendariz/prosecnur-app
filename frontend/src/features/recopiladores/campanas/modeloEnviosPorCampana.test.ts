// Los envíos del plan por campaña: una pila por público, la invitación adelante y las rondas fuera del plan al final.
import { describe, expect, it } from "vitest";

import type { EnvioDelPlan, PlanDelEstudio, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { alcanceDelSobre, campanaInicial, campanasDelPlan, conteoPorTono, marcaDelSobre, sobreInicial } from "./modeloEnviosPorCampana";

const envio = (over: Partial<EnvioDelPlan>): EnvioDelPlan => ({
  campanaId: "correo.est", campana: "Estudiantes", ronda: null, sendId: "invitacion", label: "Invitación", kind: "invitacion",
  posicion: 1, fecha: "", audiencia: "todos", plataforma: "mailchimp", estado: "previsto", enviadoAt: "", enviados: null, grupos: 0, conciliadoPor: null, efectividad: null, ...over,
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

describe("modeloEnviosPorCampana", () => {
  it("una pila por campaña: invitación adelante y los recordatorios detrás en el orden del plan", () => {
    const pilas = campanasDelPlan(plan([estudiantes, docentes]));
    expect(pilas.map((p) => [p.clave, p.sobres.length, p.delPlan])).toEqual([["Estudiantes", 3, 3], ["Docentes", 2, 2]]);
    expect(pilas[0].sobres.map((s) => [s.nombre, s.ronda, s.tono, s.hora, s.enviados])).toEqual([
      ["Invitación", 0, "enviado", "09:00", 4820],
      ["Recordatorio 1", 1, "enviado", "08:30", 3300],
      ["Último recordatorio", 2, "listo", "", null],
    ]);
    expect(pilas[0]).toMatchObject({ desde: "2026-11-23", hasta: "2026-12-14" });
    expect(pilas[0].sobres[2]).toMatchObject({ destinatarios: "No completaron la encuesta" });
    expect(pilas[0].sobres.map(marcaDelSobre)).toEqual(["I", "R1", "R2"]);
  });

  it("nombra a los destinatarios como la tabla de Envíos", () => {
    const rec = { sendId: "recordatorio-1", kind: "recordatorio" as const, posicion: 2, audiencia: "ambos" };
    const de = (plataforma: "mailchimp" | "surveymonkey") => campanasDelPlan(plan([publico("A", [envio({ plataforma }), envio({ ...rec, plataforma })])]))[0].sobres.map((s) => s.destinatarios);
    expect(de("mailchimp")).toEqual(["Todos los contactos", "No completaron la encuesta"]);
    expect(de("surveymonkey")).toEqual(["Todos los contactos", "Sin respuesta y parcial"]);
  });

  it("con dos rondas los sobres van por fecha y dicen su ronda", () => {
    const p = publico("Egresados", [
      envio({ ronda: 1, fecha: "2026-11-30" }),
      envio({ ronda: 1, sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, fecha: "2026-12-03" }),
      envio({ campanaId: "correo.r2", ronda: 2, fecha: "2026-12-15" }),
      envio({ campanaId: "correo.r2", ronda: 2, sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2 }),
    ]);
    expect(campanasDelPlan(plan([p]))[0].sobres.map((s) => [s.nombre, s.dia])).toEqual([
      ["Invitación", "2026-11-30"], ["Recordatorio 1", "2026-12-03"], ["Invitación de la ronda 2", "2026-12-15"], ["Recordatorio 1 de la ronda 2", ""],
    ]);
  });

  it("dice cuántos se entregaron de los enviados y, sin lectura de rebotes, solo los enviados", () => {
    const con = { ...estudiantes.envios[0], enviados: 1800, efectividad: { recibieron: 1767, abrieron: null, clic: null, respondieron: null, aporte: null } };
    const [a, b, c] = campanasDelPlan(plan([publico("Estudiantes", [con, ...estudiantes.envios.slice(1)])]))[0].sobres;
    expect([a, b, c].map(alcanceDelSobre)).toEqual(["1,767 de 1,800 entregados", "3,300 enviados", ""]);
  });

  it("usa el tono de la línea de tiempo y abre lo próximo por salir", () => {
    const [est, doc] = campanasDelPlan(plan([estudiantes, docentes]));
    expect(doc.sobres.map((s) => s.tono)).toEqual(["enviado", "pasado"]);
    expect(conteoPorTono(doc)).toEqual([{ tono: "enviado", n: 1 }, { tono: "pasado", n: 1 }]);
    expect(sobreInicial(doc)?.nombre).toBe("Recordatorio 1");
    expect(sobreInicial(est)?.nombre).toBe("Último recordatorio");
    expect(sobreInicial({ ...doc, sobres: doc.sobres.slice(0, 1) })?.nombre).toBe("Invitación");
    // La campaña con una fecha pasada se abre primero.
    expect(campanaInicial(campanasDelPlan(plan([estudiantes, docentes])), "2026-12-10")).toBe("Docentes");
  });

  it("las rondas fuera del plan van al final de su pila con su número de ronda en Mailchimp", () => {
    const p = publico("Estudiantes", estudiantes.envios, [
      { dia: "2026-12-20", campanas: 2, enviados: 900, titulos: ["R B"], campanaId: "correo.est", efectividad: null },
      { dia: "2026-12-17", campanas: 1, enviados: 1000, titulos: ["R A"], campanaId: "correo.est", efectividad: null },
    ]);
    const [pila] = campanasDelPlan(plan([p]));
    expect(pila.delPlan).toBe(3);
    expect(pila.sobres.slice(3).map((s) => [s.nombre, s.ronda, s.tono, s.dia, s.grupos, marcaDelSobre(s)])).toEqual([
      ["Ronda 4 en Mailchimp", 4, "fuera", "2026-12-17", 1, "4"],
      ["Ronda 5 en Mailchimp", 5, "fuera", "2026-12-20", 2, "5"],
    ]);
  });

  it("una ronda sin emparejar que no es posterior al plan conserva su número de Mailchimp", () => {
    const p = publico("Estudiantes", estudiantes.envios, [
      { dia: "2026-11-24", campanas: 1, enviados: 800, titulos: ["R A"], campanaId: "correo.est", efectividad: null },
      { dia: "2026-12-20", campanas: 1, enviados: 700, titulos: ["R B"], campanaId: "correo.est", efectividad: null },
    ]);
    const [pila] = campanasDelPlan(plan([p]));
    expect(pila.sobres.slice(3).map((s) => [s.nombre, s.posterior, marcaDelSobre(s)])).toEqual([
      ["Ronda 1 en Mailchimp", false, "1"],
      ["Ronda 4 en Mailchimp", true, "4"],
    ]);
    // Sin fechas en el plan no se sabe si son posteriores: ninguna se numera como recordatorio.
    const sinFechas = publico("Docentes", [envio({}), envio({ sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2 })], [
      { dia: "2026-11-24", campanas: 1, enviados: 80, titulos: [], campanaId: "correo.est", efectividad: null },
    ]);
    expect(campanasDelPlan(plan([sinFechas]))[0].sobres[2]).toMatchObject({ nombre: "Ronda 1 en Mailchimp", posterior: false });
  });

  it("la hora del envío real está en la misma zona que su día (un ISO con zona se pasa a la hora local)", () => {
    const iso = "2026-12-10T02:30:00Z";
    const p = publico("Docentes", [envio({ fecha: "2026-12-09", estado: "enviado", enviadoAt: iso, enviados: 10, grupos: 1 })]);
    const s = campanasDelPlan(plan([p]))[0].sobres[0];
    const f = new Date(iso);
    const local = `${String(f.getHours()).padStart(2, "0")}:${String(f.getMinutes()).padStart(2, "0")}`;
    const dia = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
    expect([s.dia, s.hora]).toEqual([dia, local]);
  });
});
