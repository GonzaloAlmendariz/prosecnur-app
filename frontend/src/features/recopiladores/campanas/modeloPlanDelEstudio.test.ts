// El plan del estudio por público: hitos ubicados por fecha, lo que pasó de fecha, lo que sigue y el rango.
import { describe, expect, it } from "vitest";

import { normalizarPreparacion } from "../../../api/materialPreparacion";
import { normalizarPlanDelEstudio, type EnvioDelPlan, type PublicoDelPlan } from "../../../api/materialPlanDelEstudio";
import { filasDeCortes, filaDelPublico, lunesDelRango, modeloDelPlan, posicionEn, rangoDelPlan } from "./modeloPlanDelEstudio";

const envio = (over: Partial<EnvioDelPlan>): EnvioDelPlan => ({
  campanaId: "correo.pregrado", campana: "Pregrado", ronda: null, sendId: "invitacion", label: "Invitación", kind: "invitacion",
  posicion: 1, fecha: "", audiencia: "todos", plataforma: "mailchimp", estado: "previsto", enviadoAt: "", enviados: null, grupos: 0, conciliadoPor: null, efectividad: null, ...over,
});

const publico = (envios: EnvioDelPlan[], fuera: PublicoDelPlan["fueraDelPlan"] = []): PublicoDelPlan => ({ publico: "Estudiantes", envios, fueraDelPlan: fuera, otras: [], baseAlcanzable: null, efectivas: null });

const SIN_PIEZAS = normalizarPreparacion({ campanas: [{ id: "x", tipo: "correo" }] }).campanas[0].piezas;

describe("modeloPlanDelEstudio", () => {
  const plan = publico([
    envio({ fecha: "2026-12-07", estado: "enviado", enviadoAt: "2026-12-07T13:00:00+00:00", enviados: 1800, grupos: 1 }),
    envio({ sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, fecha: "2026-12-09", estado: "borrador" }),
    envio({ sendId: "recordatorio-2", label: "Último recordatorio", kind: "recordatorio", posicion: 3, fecha: "2026-12-16" }),
    envio({ sendId: "recordatorio-3", label: "Recordatorio 3", kind: "recordatorio", posicion: 4 }),
  ], [{ dia: "2026-12-08", campanas: 2, titulos: ["Extra mañana", "Extra tarde"], enviados: 150, campanaId: "correo.pregrado", efectividad: null }]);

  it("ubica cada envío por fecha, marca la fecha pasada sin envío y cuenta los que no tienen fecha", () => {
    const f = filaDelPublico(plan, "2026-12-10");
    expect(f.hitos.map((h) => [h.dia, h.marca, h.tono])).toEqual([
      ["2026-12-07", "I", "enviado"],
      ["2026-12-08", "1", "fuera"],
      ["2026-12-09", "R1", "sin_conciliar"],
      ["2026-12-16", "R2", "previsto"],
    ]);
    expect(f.sinFecha).toBe(1);
    expect(f.salieron).toBe(1);
    expect(f.total).toBe(4);
    expect(f.rondas).toBe(1);
    expect(f.hitos[1].rotulo).toContain("2 campañas");
    expect(f.siguiente).toEqual({ rotulo: "Último recordatorio", dia: "2026-12-16" });
    expect(f.hitos[0].rotulo).toContain("enviado a 1,800 personas");
  });

  it("sin rondas fuera de la app, la fecha pasada sin envío se marca", () => {
    const f = filaDelPublico({ ...plan, fueraDelPlan: [] }, "2026-12-10");
    expect(f.hitos.find((h) => h.marca === "R1")?.tono).toBe("pasado");
  });

  it("desde la segunda ronda del público, la marca lleva la ronda", () => {
    const f = filaDelPublico(publico([
      envio({ ronda: 1, fecha: "2026-11-30", estado: "enviado", enviadoAt: "2026-11-30T14:00:00+00:00" }),
      envio({ campanaId: "correo.r3", ronda: 3, fecha: "2026-12-15" }),
      envio({ campanaId: "correo.r3", ronda: 3, sendId: "recordatorio-1", label: "Recordatorio 1", kind: "recordatorio", posicion: 2, fecha: "2026-12-28" }),
    ]), "2026-12-23");
    expect(f.hitos.map((h) => h.marca)).toEqual(["I", "Ronda 3, I", "Ronda 3, R1"]);
  });

  it("los cortes de supervisión van en una fila de su campaña, en el día en que cierran", () => {
    const [f, ...resto] = filasDeCortes([
      { id: "telefonica.principal", tipo: "telefonica", piezas: SIN_PIEZAS, fechas: [
        { id: "c1", nombre: "Corte I", dia: "2026-12-05", estado: "generada" },
        { id: "c2", nombre: "Corte II", dia: "2026-12-12", estado: "lista" },
        { id: "c3", nombre: "Corte III", dia: "2026-12-19", estado: "en_curso" },
      ] },
      { id: "correo.x", tipo: "correo", piezas: SIN_PIEZAS, fechas: [] },
    ], () => "Barrido");
    expect(resto).toEqual([]);
    expect(f.publico).toBe("Barrido");
    expect(f.hitos.map((h) => [h.marca, h.dia, h.tono])).toEqual([
      ["Corte I", "2026-12-05", "enviado"], ["Corte II", "2026-12-12", "pasado"], ["Corte III", "2026-12-19", "previsto"],
    ]);
    // Un estudio sin correo también tiene calendario, y los cortes no cuentan como envíos.
    const m = modeloDelPlan(null, "2026-12-14", [f]);
    expect(m.rango).toEqual({ desde: "2026-11-30", hasta: "2026-12-20", dias: 21 });
    expect(m.resumen).toMatchObject({ salieron: 0, total: 0, pasados: 0 });
  });

  it("el rango va de lunes a domingo e incluye hoy si está cerca del plan", () => {
    const filas = [filaDelPublico(plan, "2026-12-10")];
    const r = rangoDelPlan(filas, "2026-12-10")!;
    expect(r).toEqual({ desde: "2026-12-07", hasta: "2026-12-20", dias: 14 });
    expect(lunesDelRango(r)).toEqual(["2026-12-07", "2026-12-14"]);
    expect(posicionEn(r, "2026-12-07")).toBeCloseTo(100 / 28);
    // Un estudio cerrado hace meses no estira la línea hasta hoy.
    expect(rangoDelPlan(filas, "2027-06-01")!.hasta).toBe("2026-12-20");
  });

  it("el resumen dice cuántos salieron y lo siguiente del estudio entero", () => {
    const m = modeloDelPlan({ hoy: "2026-12-10", lecturaMailchimpAt: "", inicio: "", anterioresAlInicio: 0, deOtroEstudio: 0, efectividadFuente: "sin_lectura", sinPublicoMailchimp: [], publicos: [plan, { ...publico([envio({ campanaId: "correo.doc", fecha: "2026-12-11" })]), publico: "Docentes" }] });
    // Con rondas fuera de la app, la fecha pasada del plan no cuenta como incumplida.
    expect(m.resumen).toMatchObject({ salieron: 1, total: 5, pasados: 0, fuera: 1 });
    expect(m.resumen.siguiente).toEqual({ publico: "Docentes", rotulo: "Invitación", dia: "2026-12-11" });
  });

  it("normaliza la respuesta de R: escalares, listas vacías como {} y estados desconocidos", () => {
    const p = normalizarPlanDelEstudio({
      ok: true, hoy: ["2026-12-10"], lectura_mailchimp_at: "",
      inicio: "2026-11-02", anteriores_al_inicio: 3,
      publicos: [{ publico: "Estudiantes", envios: { campana_id: "correo.x", send_id: "invitacion", estado: "raro", fecha: "NA", enviados: "NA" }, fuera_del_plan: { dia: "2026-11-03", campanas: 2, enviados: 900, titulos: ["R1 A", "R1 B"], campana_id: "correo.x" }, otras: [{ id: "telefonica.r2", tipo: "telefonica", name: "Llamadas", ronda: 2 }, { id: "x", tipo: "otro" }] }],
      sin_publico_mailchimp: {},
    });
    expect(p.hoy).toBe("2026-12-10");
    expect(p.publicos[0].envios).toEqual([expect.objectContaining({ estado: "previsto", fecha: "", enviados: null, label: "invitacion" })]);
    expect(p.publicos[0].fueraDelPlan).toEqual([{ dia: "2026-11-03", campanas: 2, enviados: 900, titulos: ["R1 A", "R1 B"], campanaId: "correo.x", efectividad: null }]);
    expect([p.inicio, p.anterioresAlInicio]).toEqual(["2026-11-02", 3]);
    expect(p.publicos[0].otras).toEqual([{ id: "telefonica.r2", tipo: "telefonica", name: "Llamadas", ronda: 2 }]);
    expect(p.sinPublicoMailchimp).toEqual([]);
  });
  it("un envío ocupado por una ronda de Mailchimp lo dice, y las rondas que sobran siguen la numeración", () => {
    const f = filaDelPublico(publico(
      [envio({ estado: "enviado", enviadoAt: "2026-11-03T13:00:00+00:00", enviados: 900, conciliadoPor: "orden" })],
      [{ dia: "2026-11-06", campanas: 1, enviados: 700, titulos: ["R2"], campanaId: "correo.pregrado", efectividad: null }],
    ), "2026-11-20");
    expect(f.hitos.map((h) => h.tono)).toEqual(["enviado", "fuera"]);
    expect(f.hitos[0].rotulo).toContain("emparejada por fecha");
    expect(f.hitos[1].nombre).toBe("Ronda 2 en Mailchimp");
    expect(f.planSinConciliar).toBe(false);
  });

  it("normaliza cómo se sabe que salió un envío", () => {
    const raw = (c: unknown) => normalizarPlanDelEstudio({ ok: true, hoy: "2026-11-20", publicos: [{ publico: "E", envios: [
      { campana_id: "correo.e", send_id: "invitacion", estado: "enviado", conciliado_por: c }] }] }).publicos[0].envios[0].conciliadoPor;
    expect([raw("orden"), raw("id"), raw(null), raw({})]).toEqual(["orden", "id", null, null]);
  });
});
