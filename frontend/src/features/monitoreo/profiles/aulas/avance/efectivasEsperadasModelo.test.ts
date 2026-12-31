import { describe, expect, it } from "vitest";
import type { MonitoreoAulasDashboard } from "../../../../../api/monitoreo";
import { efectivasEsperadas, fraseDeEsperadas, fraseDelRendimiento } from "./efectivasEsperadasModelo";

const EJE = { clave: "facultad", columna: "faculty", etiqueta: "Facultad", plural: "Facultades", sin: "Sin facultad" };
const aula = (codigo: string, eligible_n: number, respuestas_validas: number, extra: Record<string, unknown> = {}) => ({
  operational_code: codigo, faculty: "Ciencias Sociales", eligible_n: String(eligible_n), respuestas_validas,
  sample_status: "agendada", operational_status: respuestas_validas ? "aplicada" : "agendada", scheduled_date: "2026-12-05", ...extra,
});
const APLICADAS = [aula("CH 8", 35, 27), aula("CH 10", 20, 18), aula("CH 11", 19, 7, { operational_status: "en_campo" }), aula("R 13.1", 42, 32)];

function tablero(agenda: unknown[], brecha = 22.6, atribucion = "aula") {
  return {
    agenda,
    avance_cuota: {
      eje: { ...EJE, etiqueta_plural: "Facultades", atribucion },
      total: { cuota: 106.6, respuestas_validas: 84, brecha, avance_pct: 78.8 },
      facultades: [{ facultad: "CIENCIAS SOCIALES", faculty_key: "ciencias_sociales", cuota: 106.6, respuestas_validas: 84, brecha, avance_pct: 78.8, estado: "ok" }],
    },
  } as unknown as MonitoreoAulasDashboard;
}

describe("efectivas esperadas de las aulas agendadas", () => {
  it("da el rango entre el aula más baja y el rendimiento de la facultad", () => {
    const [g] = efectivasEsperadas(tablero([...APLICADAS, aula("CH 12", 31, 0), aula("CH 9", 35, 0)]), EJE);
    expect(g).toMatchObject({ faltan: 23, alumnos: 66, aplicadas: 4, desde: 24, hasta: 48, lectura: "alcanza" });
    expect(g.aulas.map((a) => a.codigo)).toEqual(["CH 9", "CH 12"]);
    expect(fraseDeEsperadas(g)).toBe("Las 2 aulas agendadas darían entre 24 y 48.");
    expect(fraseDelRendimiento(g)).toContain("72.4 %");
    expect(fraseDelRendimiento(g)).toContain("36.8 %");
  });

  it("una reserva dormida o un aula reemplazada con fecha no es una visita pendiente", () => {
    const [g] = efectivasEsperadas(tablero([
      ...APLICADAS,
      aula("R 9.1", 80, 0, { sample_status: "en_reserva" }),
      aula("CH 7", 80, 0, { operational_status: "reemplazada" }),
    ]), EJE);
    expect(g).toMatchObject({ lectura: "sin-agenda", aulas: [] });
  });

  it("dice si solo alcanza con el rendimiento medio o si no alcanza", () => {
    const con = (alumnos: number) => efectivasEsperadas(tablero([...APLICADAS, aula("CH 9", alumnos, 0)]), EJE)[0].lectura;
    expect(con(40)).toBe("puede");
    expect(con(20)).toBe("no-alcanza");
  });

  it("con menos de tres aulas aplicadas no calcula", () => {
    const [g] = efectivasEsperadas(tablero([...APLICADAS.slice(0, 2), aula("CH 9", 35, 0)]), EJE);
    expect(g).toMatchObject({ desde: null, hasta: null, lectura: "sin-calculo" });
    expect(fraseDeEsperadas(g)).toBe("El aula agendada tiene 35 alumnos. Con 2 aulas aplicadas no se calcula lo esperado.");
  });

  it("no aparece quien ya cumplió ni un eje que sale de la persona", () => {
    expect(efectivasEsperadas(tablero(APLICADAS, 0), EJE)).toEqual([]);
    expect(efectivasEsperadas(tablero(APLICADAS, 10, "persona"), EJE)).toEqual([]);
  });
});
