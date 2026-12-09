import { describe, expect, it } from "vitest";

import { normalizarCronogramaDeEnvios } from "../../../api/materialCorreoCronograma";
import { calendarioDeLaCampana, cuantoFalta, diaInicial, fechaCorta } from "./modeloCalendarioDeEnvios";

const cronograma = normalizarCronogramaDeEnvios({
  fases: [
    {
      numero: 1, campaign_id: "mail-a", nombre: "Estudiantes", titulo: "I. Estudiantes",
      actividades: [
        { codigo: "1.1", send_id: "invitacion", kind: "invitacion", label: "Invitación", fecha: "2026-11-30", destinatarios: "Destinatarios: todos" },
        { codigo: "1.2", send_id: "recordatorio-1", kind: "recordatorio", label: "Recordatorio 1", fecha: "2026-12-03", destinatarios: "Destinatarios: sin respuesta" },
        { codigo: "1.3", send_id: "recordatorio-2", kind: "recordatorio", label: "Recordatorio 2", fecha: "2026-12-07" },
        { codigo: "1.4", send_id: "recordatorio-3", kind: "recordatorio", label: "Recordatorio 3", sin_fecha: true },
      ],
    },
    {
      numero: 2, campaign_id: "mail-b", nombre: "Docentes",
      actividades: [{ codigo: "2.1", send_id: "invitacion", kind: "invitacion", label: "Invitación", fecha: "2026-12-03" }],
    },
  ],
});

describe("calendarioDeLaCampana", () => {
  it("marca en cada día las fechas del calendario académico que lo cubren", () => {
    const conFeriado = normalizarCronogramaDeEnvios({
      fases: [{ numero: 1, campaign_id: "mail-a", nombre: "Estudiantes", actividades: [{ codigo: "1.1", send_id: "invitacion", kind: "invitacion", label: "Invitación", fecha: "2026-12-10" }] }],
      calendario_academico: { disponible: true, eventos: [{ id: "f", nombre: "Feriado de la Inmaculada Concepción", desde: "2026-12-08", hasta: "2026-12-08" }, { id: "e", nombre: "Exámenes", desde: "2026-12-14", hasta: "2026-12-15" }] },
    });
    const dias = calendarioDeLaCampana(conFeriado, "mail-a", { verOtras: false, hoy: "2026-12-09" }).semanas.flat();
    const eventos = (f: string) => dias.find((d) => d.fecha === f)?.eventos;
    expect(eventos("2026-12-08")).toEqual(["Feriado de la Inmaculada Concepción"]);
    expect(eventos("2026-12-09")).toEqual([]);
    expect(eventos("2026-12-15")).toEqual(["Exámenes"]);
    expect(eventos("2026-12-16")).toEqual([]);
  });

  it("da a cada envío propio su estado con lo que la app sabe", () => {
    const cal = calendarioDeLaCampana(cronograma, "mail-a", { exportados: { invitacion: "2026-11-30T14:33:00" }, verOtras: false, hoy: "2026-12-04" });
    expect(cal.propios.map((e) => [e.sendId, e.estado])).toEqual([
      ["invitacion", "exportado"],
      ["recordatorio-1", "vencido"],
      ["recordatorio-2", "planificado"],
    ]);
    expect(cal.sinFecha.map((e) => e.sendId)).toEqual(["recordatorio-3"]);
  });

  it("arma al menos cinco semanas de lunes a domingo y marca hoy", () => {
    const cal = calendarioDeLaCampana(cronograma, "mail-a", { verOtras: false, hoy: "2026-12-04" });
    expect(cal.semanas.every((s) => s.length === 7)).toBe(true);
    expect(cal.semanas[0][0].fecha).toBe("2026-11-30");
    expect(cal.semanas[cal.semanas.length - 1][6].fecha).toBe("2027-01-03");
    expect(cal.semanas.flat().filter((d) => d.esHoy).map((d) => d.fecha)).toEqual(["2026-12-04"]);
  });

  it("muestra las otras campañas solo si se pide, sin estado y después de los propios", () => {
    const sin = calendarioDeLaCampana(cronograma, "mail-a", { verOtras: false, hoy: "2026-12-01" });
    expect(sin.semanas.flat().flatMap((d) => d.envios).some((e) => !e.propio)).toBe(false);
    const con = calendarioDeLaCampana(cronograma, "mail-a", { verOtras: true, hoy: "2026-12-01" });
    const dia = con.semanas.flat().find((d) => d.fecha === "2026-12-03");
    expect(dia?.envios.map((e) => [e.campana, e.propio, e.estado])).toEqual([["Estudiantes", true, "planificado"], ["Docentes", false, null]]);
    expect(con.otrasCampanas).toBe(1);
  });

  it("sin fechas no hay semanas, y una campaña que no está en el cronograma se declara ausente", () => {
    const vacio = normalizarCronogramaDeEnvios({ fases: [{ numero: 1, campaign_id: "mail-a", actividades: [{ send_id: "invitacion", label: "Invitación" }] }] });
    const cal = calendarioDeLaCampana(vacio, "mail-a", { verOtras: true, hoy: "2026-12-01" });
    expect(cal.semanas).toEqual([]);
    expect(cal.sinFecha).toHaveLength(1);
    expect(calendarioDeLaCampana(vacio, "mail-z", { verOtras: false, hoy: "2026-12-01" }).campanaAusente).toBe(true);
  });

  it("abre en el próximo envío propio y nombra el día como el oficio", () => {
    const cal = calendarioDeLaCampana(cronograma, "mail-a", { verOtras: false, hoy: "2026-12-04" });
    expect(diaInicial(cal, "2026-12-04")).toBe("2026-12-07");
    expect(diaInicial(cal, "2026-12-20")).toBe("2026-12-07");
    expect(fechaCorta("2026-12-03")).toBe("jue 3 dic");
  });
});

describe("cuantoFalta", () => {
  it("dice hoy, mañana, ayer o los días que faltan o pasaron", () => {
    expect(cuantoFalta("2026-12-09", "2026-12-09")).toBe("hoy");
    expect(cuantoFalta("2026-12-10", "2026-12-09")).toBe("mañana");
    expect(cuantoFalta("2026-12-08", "2026-12-09")).toBe("ayer");
    expect(cuantoFalta("2026-12-17", "2026-12-09")).toBe("en 8 días");
    expect(cuantoFalta("2026-12-01", "2026-12-09")).toBe("hace 8 días");
    expect(cuantoFalta("x", "2026-12-09")).toBe("");
  });
});
