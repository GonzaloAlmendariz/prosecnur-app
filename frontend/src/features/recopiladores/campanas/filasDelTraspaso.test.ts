import { describe, expect, it } from "vitest";

import type { CollectionDeployment, CollectionHandoffReceipt, CollectionPlan, CollectionUnit } from "../../../api/recopiladores";
import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import type { AsignacionTerritorial, UnidadesTerritoriales, UnidadTerritorial } from "../../../api/materialTerritorial";
import type { TablasConstruidas } from "../../../api/monitoreoAulasTablas";
import {
  HOJAS_DEL_LIBRO,
  coberturaDeAsignacion,
  filasDelTraspasoAulas,
  filasDelTraspasoTelefonico,
  filasDelTraspasoTerritorial,
  rotuloDelEstado,
  type FilaDelTraspaso,
} from "./filasDelTraspaso";

const fila = (filas: FilaDelTraspaso[], id: string) => {
  const f = filas.find((x) => x.id === id);
  if (!f) throw new Error(`sin fila ${id}`);
  return f;
};

// ---- Aulas ----

const unidad = (role: string): CollectionUnit => ({ unit_id: `${role}-${Math.random()}`, label: "x", role } as CollectionUnit);

const plan = (huella: string): CollectionPlan => ({
  schema: "collection_plan/v1",
  plan_id: "plan-1",
  adapter: { id: "aulas", version: 1 },
  source_ref: { module: "calc", run_id: "r", fingerprint: "f" },
  instrument_ref: { revision_id: "i", sha256: "s" },
  unit_type: "curso_horario",
  units: [unidad("titular"), unidad("titular"), unidad("reserva"), unidad("extra_reserve_pool")],
  revision: 1,
  input_fingerprint: huella,
} as unknown as CollectionPlan);

const deployment = (over: Partial<CollectionDeployment> = {}): CollectionDeployment => ({
  schema: "collection_deployment/v1",
  deployment_id: "dep-1",
  plan_id: "plan-1",
  plan_fingerprint: "fp-plan",
  deployment_fingerprint: "fp-dep",
  target: { provider: "kobo" },
  capabilities: {},
  bindings: [],
  coverage: { units_total: 136, units_with_access: 136, units_missing_access: 0 },
  sensitivity: { access_urls: "operational" },
  status: "prepared",
  ...over,
} as CollectionDeployment);

const recibo: CollectionHandoffReceipt = {
  schema: "collection_handoff/v1",
  deployment_id: "dep-1",
  deployment_fingerprint: "fp-dep",
  plan_fingerprint: "fp-plan",
  handed_off_at: "2026-12-01T10:00:00Z",
  state_revision: 4,
};

const tablas = (over: Partial<TablasConstruidas["libro"]>): TablasConstruidas => ({
  libro: { destino: "abc", url: "", existe: true, error: "", faltan: [], ...over },
  distribucion: { destino: "", url: "", existe: false, error: "", semanas: [] },
});

describe("traspaso de aulas", () => {
  it("plan y accesos al día cuando el recibo lleva sus mismas huellas", () => {
    const filas = filasDelTraspasoAulas({ plan: plan("fp-plan"), deployment: deployment({ status: "handed_off", handoff: recibo }), receipt: recibo, tablas: tablas({}) });
    expect(filas.map((f) => f.id)).toEqual(["plan", "accesos", "tablas"]);
    expect(filas.map((f) => f.estado)).toEqual(["al-dia", "al-dia", "al-dia"]);
    expect(fila(filas, "plan").detalle).toBe("2 titulares, 1 reserva y 1 en banco, con su huella");
    expect(fila(filas, "accesos").detalle).toBe("136 de 136 aulas con enlace");
    expect(filas.map((f) => f.como)).toEqual(["recibo", "recibo", "toma"]);
  });

  it("un plan que cambió después de entregar queda desactualizado, con su causa", () => {
    const filas = filasDelTraspasoAulas({ plan: plan("fp-nuevo"), deployment: deployment({ status: "stale", handoff: recibo }), receipt: recibo, tablas: tablas({}) });
    expect(fila(filas, "plan")).toMatchObject({ estado: "desactualizado" });
    expect(fila(filas, "plan").causa).toMatch(/volver a entregar/);
    expect(fila(filas, "accesos")).toMatchObject({ estado: "desactualizado" });
  });

  it("sin recibo, plan y accesos están sin entregar; sin accesos, la fila lleva a Accesos", () => {
    const sinRecibo = filasDelTraspasoAulas({ plan: plan("fp-plan"), deployment: deployment(), receipt: null, tablas: tablas({}) });
    expect(fila(sinRecibo, "plan").estado).toBe("sin-entregar");
    expect(fila(sinRecibo, "accesos").estado).toBe("sin-entregar");
    const sinAccesos = filasDelTraspasoAulas({ plan: null, deployment: null, receipt: null, tablas: null });
    expect(fila(sinAccesos, "accesos")).toMatchObject({ accion: "ir-a-accesos", detalle: "Falta preparar los accesos." });
    expect(rotuloDelEstado(fila(sinAccesos, "plan"))).toBe("Sin plan");
  });

  it("las tablas del Sheets: leyendo, sin dato, sin construir, faltan hojas", () => {
    const de = (t: Parameters<typeof filasDelTraspasoAulas>[0]["tablas"]) =>
      fila(filasDelTraspasoAulas({ plan: null, deployment: null, receipt: null, tablas: t }), "tablas");
    expect(rotuloDelEstado(de(null))).toBe("Leyendo");
    expect(de("error").estado).toBe("sin-dato");
    expect(de(tablas({ existe: null })).estado).toBe("sin-dato");
    expect(rotuloDelEstado(de(tablas({ destino: "", existe: false })))).toBe("Sin construir");
    const faltan = de(tablas({ existe: false, faltan: ["Base de control", "Plan del día"] }));
    expect(faltan).toMatchObject({ estado: "desactualizado", rotuloEstado: "Faltan 2 hojas" });
    expect(faltan.causa).toBe("En el Sheets faltan: Base de control y Plan del día.");
    expect(rotuloDelEstado(de(tablas({ existe: false, faltan: ["Plan del día"] })))).toBe("Falta 1 hoja");
    expect(de(tablas({ existe: false, faltan: [...HOJAS_DEL_LIBRO] })).estado).toBe("sin-entregar");
  });
});

// ---- Telefónica ----

describe("traspaso telefónico", () => {
  const config = (barrido: Record<string, unknown>) => normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", barrido });

  it("el libro sin construir, construido sin conectar y conectado", () => {
    expect(rotuloDelEstado(fila(filasDelTraspasoTelefonico(config({})), "libro"))).toBe("Sin construir");
    const construido = { construido: true, url: "https://docs.google.com/x", pestana: "Barrido R1" };
    const sinConectar = fila(filasDelTraspasoTelefonico(config(construido)), "libro");
    expect(sinConectar).toMatchObject({ estado: "sin-entregar", rotuloEstado: "Sin conectar" });
    expect(sinConectar.detalle).toContain('pestaña "Barrido R1"');
    expect(fila(filasDelTraspasoTelefonico(config({ ...construido, conectado_en_monitoreo: true })), "libro").estado).toBe("al-dia");
  });

  it("la supervisión no se da por al día: su estado es sin dato y dice por qué", () => {
    const filas = filasDelTraspasoTelefonico(config({}));
    expect(filas.map((f) => [f.id, f.como, f.estado])).toEqual([
      ["libro", "toma", "sin-entregar"],
      ["bases-supervision", "toma", "sin-dato"],
      ["cortes-supervision", "vuelve", "sin-dato"],
    ]);
    expect(fila(filas, "cortes-supervision").causa).toBeTruthy();
  });
});

// ---- Territorial ----

const ump = (unit_id: string, role: UnidadTerritorial["role"] = "titular") => ({ unit_id, label: unit_id, role, distrito: "ATE" } as UnidadTerritorial);

const envio = (over: Partial<UnidadesTerritoriales> = {}): UnidadesTerritoriales => ({
  campaign_id: "territorial",
  kind: "ump",
  zonas: [],
  unidades_cuota: [],
  fichas: [],
  units: [ump("u1"), ump("u2"), ump("r1", "reemplazo")],
  enviado_at: "2026-11-17T15:00:00",
  sample_fingerprint: "huella",
  stale: false,
  ...over,
} as UnidadesTerritoriales);

const asignado = (pares: [string, string][], over: Partial<AsignacionTerritorial> = {}) => ({
  equipo: [{ codigo: "E1", nombre: "Ana" }],
  asignacion: pares.map(([id, codigo]) => ({ id_manzana: id, label: id, role: "titular", codigo })),
  desactualizada: false,
  ...over,
} as unknown as AsignacionTerritorial);

describe("traspaso territorial", () => {
  it("cuenta las UMP titulares con encuestador: completa, incompleta o sin asignar", () => {
    const completa = asignado([["u1", "E1"], ["u2", "E1"]]);
    const filas = filasDelTraspasoTerritorial(envio(), completa, coberturaDeAsignacion(envio(), completa));
    expect(fila(filas, "asignacion")).toMatchObject({ que: "Asignación de UMP", detalle: "2 de 2 UMP con encuestador", estado: "al-dia", rotuloEstado: "Completa", como: "consulta" });
    const media = asignado([["u1", "E1"]]);
    expect(fila(filasDelTraspasoTerritorial(envio(), media, coberturaDeAsignacion(envio(), media)), "asignacion")).toMatchObject({ estado: "desactualizado", rotuloEstado: "Incompleta" });
    const nada = asignado([]);
    expect(rotuloDelEstado(fila(filasDelTraspasoTerritorial(envio(), nada, coberturaDeAsignacion(envio(), nada)), "asignacion"))).toBe("Sin asignar");
  });

  it("mientras se lee la asignación no afirma un cero; si falla, sin dato", () => {
    expect(rotuloDelEstado(fila(filasDelTraspasoTerritorial(envio(), null, coberturaDeAsignacion(envio(), null)), "asignacion"))).toBe("Leyendo");
    expect(fila(filasDelTraspasoTerritorial(envio(), "error", coberturaDeAsignacion(envio(), null)), "asignacion").estado).toBe("sin-dato");
  });

  it("la muestra la lee del módulo de origen, con la fecha del envío; una nueva selección aleatoria la desactualiza", () => {
    const muestra = fila(filasDelTraspasoTerritorial(envio(), null, coberturaDeAsignacion(envio(), null)), "muestra");
    expect(muestra).toMatchObject({ como: "lee", estado: "al-dia" });
    expect(muestra.detalle).toMatch(/^Envío de Hojas de ruta del \d{2}\/11\/2026, con huella$/);
    const nueva = fila(filasDelTraspasoTerritorial(envio({ stale: true }), null, coberturaDeAsignacion(envio(), null)), "muestra");
    expect(nueva.estado).toBe("desactualizado");
    expect(nueva.causa).toBe("Hojas de ruta volvió a hacer la selección aleatoria después de este envío.");
  });

  it("en cuotas sin fichas se asigna la zona", () => {
    const cuotas = envio({ kind: "cuotas", units: [], zonas: [{ id_zona: "Z1" }, { id_zona: "Z2" }] as UnidadesTerritoriales["zonas"] });
    const a = asignado([["Z1", "E1"]]);
    const c = coberturaDeAsignacion(cuotas, a);
    expect(c).toMatchObject({ asignadas: 1, total: 2, que: "Encuestador por zona" });
    expect(fila(filasDelTraspasoTerritorial(cuotas, a, c), "muestra").que).toBe("Zonas y cuotas");
  });
});
