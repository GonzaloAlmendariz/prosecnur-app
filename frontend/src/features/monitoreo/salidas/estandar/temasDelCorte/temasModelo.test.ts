import { describe, expect, it } from "vitest";
import type { MonitoreoState } from "../../../../../api/client";
import { temasDelCorte } from "./cargarTemas";
import { rotuloDeTemas } from "./temasModelo";

const AHORA = new Date("2026-12-24T15:00:00Z");
const estado = (dashboard: unknown, resto: Partial<MonitoreoState> = {}) => ({
  synced_at: "2026-12-24T12:00:00Z", generation_status: "complete", dashboard, ...resto,
}) as unknown as MonitoreoState;

const telefonico = (discrepancias: number) => ({
  acreditacion_reports: {
    sheets: [{
      id: "monitoreo_telefonico",
      blocks: [
        { id: "discrepancias_telefonicas", rows: Array.from({ length: discrepancias }, (_, i) => ({ CodPulso: `D${i}` })) },
        { id: "control_tiempo_kobo", rows: [{ CodPulso: "A1", "Estado duración": "corto" }, { CodPulso: "A2", "Estado duración": "corto" }, { CodPulso: "A3", "Estado duración": "ok" }] },
        // A1 entró a una ronda y nadie la supervisó todavía: sigue por revisar.
        { id: "supervision_casos", rows: [{ CodPulso: "A1", Resultado: "", Controles: 0 }, { CodPulso: "a2", Resultado: "Conforme", Controles: 1 }] },
      ],
    }],
  },
});

describe("temas por revisar del corte", () => {
  it("un corte telefónico completo dice sus diferencias, las cortas sin supervisar y su antigüedad", async () => {
    const temas = await temasDelCorte("telefonico", {
      consultas: estado(telefonico(14), { synced_at: "2026-11-17T12:00:00Z" }),
    }, AHORA);
    expect(temas.map((t) => [t.clave, t.cifra, t.destino?.pestana])).toEqual([
      ["discrepancias", "14 casos", "discrepancias"],
      ["cortas", "1 entrevista", "supervision"],
      ["antiguedad", "37 días", undefined],
    ]);
    expect(rotuloDeTemas(temas.length)).toBe("3 temas por revisar");
  });

  it("sin nada abierto no lista temas", async () => {
    expect(await temasDelCorte("telefonico", { consultas: estado({ acreditacion_reports: { sheets: [] } }) }, AHORA)).toEqual([]);
    expect(rotuloDeTemas(0)).toBe("");
  });

  it("varios públicos: los que están bajo su mínimo, con su base", async () => {
    const actores = [{ Actor: "Docentes", Efectivas: 10, Universo: 50 }, { Actor: "Egresados", Efectivas: 40, Universo: 60 }];
    const goals = [
      { id: "a", scope: "actor", label: "Docentes", filters: { actor: "Docentes" }, meta: 20 },
      { id: "b", scope: "actor", label: "Egresados", filters: { actor: "Egresados" }, meta: 30 },
    ];
    const avance = estado({ acreditacion_reports: { client_report: { actors: actores } } }, { config: { goals } } as unknown as Partial<MonitoreoState>);
    const temas = await temasDelCorte("acreditacion", { consultas: null, avance }, AHORA);
    expect(temas.map((t) => [t.clave, t.cifra])).toEqual([["metas", "1 de 2"]]);
  });

  it("territorial por cuotas: las encuestas que esperan un valor llevan a Reglas", async () => {
    const avance = estado({ territorial_reports: { advance: { cuotas_cabecera: { meta: 800, cuentan_para_la_meta: 710, efectivas: 716, sin_celda: 5, faltan: 90 } } } });
    expect(await temasDelCorte("territorial", { consultas: estado({}), avance }, AHORA)).toEqual([
      { clave: "sin-celda", rotulo: "Encuestas sin celda asignada", cifra: "5 encuestas", destino: { seccion: "insumos", pestana: "mapeo" } },
    ]);
  });
});
