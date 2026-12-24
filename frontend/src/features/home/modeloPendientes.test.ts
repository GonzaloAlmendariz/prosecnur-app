import { describe, expect, it } from "vitest";
import type { ProjectOverview } from "../../api/client";
import { PROSECNUR_PRIMARY_ACTIVE_MODULES } from "../../lib/modules";
import { leerPospuestos, pendientesDelEstudio, separarPospuestos } from "./modeloPendientes";
import { buildModuleCardView, type ProcState } from "./moduleCardModel";

const PROC: ProcState = { done: 5, total: 5, analiticaDone: 3, analiticaTotal: 7, ppt: false, word: false };
const AHORA = new Date(2026, 11, 23).getTime();

type Cambios = { monitoreo?: object; editor?: object; tablero?: object; corte?: string; hojas?: object };
function estudio({ monitoreo, editor, tablero, corte = "2026-11-16", hojas }: Cambios = {}): ProjectOverview {
  return {
    project: { study_id: "e1" },
    metrics: { monitoreo_last_cut: corte, bases_count: 1, records_count: 420, variables_count: 46 },
    protocol: { sample_target_n: 400, sample_operational_n: 400, sample_components_count: 1, monitoring_sources_count: 1, route_phase: "" },
    facts: {
      monitoreo: { family: "telefonico", valid: 2, target: 400, collected: 420, alerts: 0, por_revisar: 14, avance_pct: 0.5, has_snapshot: true, valid_label: "efectivas", ...monitoreo },
      calc: { mode: "", macro_familia: "telefonico", actors_count: 1, techniques_count: 1, aulas_titulares: 0 },
      editor: { questions_count: 23, sections_count: 4, catalogs_count: 7, source_kind: "xlsform", ...editor },
      hojas: { aplica: false, blocks_count: 0, districts_count: 0, n_objetivo: 0, interviews_count: 0, quota_assigned: 0, ...hojas },
      "material-campo": { titulares: 0, with_link: 0, without_link: 0, total: 0, faculties_count: 0 },
      procesamiento: { bases_count: 1, bases_con_analitica: 1 },
      dashboard: { tablero: { revision: 4, paginas: 4, bloques: 25, recorridos: 0, filtros: 0, enlaces: 0, publicado_en: "", revision_publicada: 0, ...tablero } },
    },
    modules: [],
  } as unknown as ProjectOverview;
}
const pendientes = (o: ProjectOverview) => pendientesDelEstudio(
  PROSECNUR_PRIMARY_ACTIVE_MODULES.map((module) => ({ module, view: buildModuleCardView(module, o, PROC) })), o, AHORA,
);

describe("pendientes del estudio", () => {
  it("cada fila lleva su conteo, su base y la dirección donde se resuelve", () => {
    const [casos, corte, tablero, ...resto] = pendientes(estudio());
    expect(casos).toMatchObject({ motivo: "14 casos por revisar", base: "de 420 registros", accion: { label: "Revisar casos" } });
    expect(casos!.accion.route).toMatch(/modo=telefonico&seccion=control/);
    expect(corte).toMatchObject({ motivo: "Último corte del 16 nov", base: "hace 37 días, con 2 de 400 efectivas" });
    expect(tablero).toMatchObject({ motivo: "Dashboard sin publicar", base: "4 páginas, 25 bloques" });
    // Hojas de ruta no aplica a un estudio telefónico: no pide elegir territorio.
    expect(resto).toEqual([]);
  });

  it("un corte reciente o un campo que llegó a su meta no es un pendiente", () => {
    const claves = (o: ProjectOverview) => pendientes(o).map((p) => p.clave);
    expect(claves(estudio({ corte: "2026-12-20" }))).not.toContain("monitoreo.corte");
    expect(claves(estudio({ monitoreo: { valid: 400 } }))).not.toContain("monitoreo.corte");
    expect(claves(estudio({ corte: "" }))).not.toContain("monitoreo.corte");
  });

  it("lo que falta empezar va después de lo que hay que atender", () => {
    const claves = pendientes(estudio({ editor: { questions_count: 0 }, hojas: { aplica: true } })).map((p) => p.clave);
    expect(claves.slice(-2)).toEqual(["hojas.empezar", "formularios.empezar"]);
  });

  it("una fila pospuesta vuelve con el siguiente corte", () => {
    const antes = pendientes(estudio());
    const pospuestos = { [antes[0]!.clave]: antes[0]!.marca };
    expect(separarPospuestos(antes, pospuestos).ocultos.map((p) => p.clave)).toEqual(["monitoreo.revisar"]);
    expect(separarPospuestos(pendientes(estudio({ corte: "2026-12-22" })), pospuestos).ocultos).toEqual([]);
    expect(leerPospuestos("e1", { getItem: () => "[roto" })).toEqual({});
  });
});
