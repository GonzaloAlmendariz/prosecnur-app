import { describe, expect, it } from "vitest";
import { normalizeProjectOverview } from "../../api/overview";
import type {
  DisenoEstudioSource,
  ProjectOverview,
} from "../../api/client";
import {
  PROSECNUR_PRIMARY_ACTIVE_MODULES,
  type ProsecnurModuleSlug,
} from "../../lib/modules";
import {
  buildModuleCardView,
  cifraRepiteInsignia,
  taglineDeMaterial,
  type ModuleCardView,
  type ProcState,
} from "./moduleCardModel";

const NOW = new Date("2026-07-14T12:00:00-05:00").getTime();

const proc: ProcState = {
  done: 1,
  total: 5,
  analiticaDone: 2,
  analiticaTotal: 9,
  ppt: false,
  word: false,
};

function source(
  id: string,
  route: string,
  state: DisenoEstudioSource["state"] = "ready",
): DisenoEstudioSource {
  return {
    id,
    label: id,
    route,
    state,
    summary: `${id}:${state}`,
    evidence: [],
    owner: "test",
    category: "test",
  };
}

function makeOverview(): ProjectOverview {
  return {
    ok: true,
    schema: "project_overview_v1",
    generated_at: "2026-07-14T12:00:00-05:00",
    project: {
      name: "Proyecto de prueba",
      client: "PULSO",
      project_file: "prueba.pulso",
      has_project: true,
      processing_mode: "multibase",
      saved_at: "2026-07-14T11:00:00-05:00",
    },
    maturity: {
      level: "in_progress",
      has_any_work: true,
      readiness_score: 50,
      ready_count: 6,
      active_count: 1,
      warning_count: 0,
      pending_count: 2,
      total_count: 9,
    },
    metrics: {
      bases_count: 2,
      records_count: 999,
      variables_count: 777,
      sample_target_n: 2_088,
      classroom_units_count: 8,
      monitoring_sources_count: 1,
      monitoring_family: "aulas_universitarias",
      monitoreo_last_cut: "2026-07-14T10:00:00-05:00",
    },
    protocol: {
      title: "Proyecto de prueba",
      client: "PULSO",
      client_type: "universidad",
      description: "",
      processing_mode: "multibase",
      active_base: "base_1",
      bases_count: 2,
      instruments_count: 1,
      records_count: 999,
      variables_count: 777,
      sample_components_count: 4,
      sample_target_n: 2_088,
      sample_operational_n: 2_200,
      classroom_units_count: 8,
      route_phase: "field",
      route_outputs_count: 1,
      workplan_title: "",
      workplan_tasks_count: 0,
      workplan_milestones_count: 0,
      workplan_windows_count: 0,
      monitoring_family: "aulas_universitarias",
      monitoring_sources_count: 1,
      project_file: "prueba.pulso",
    },
    facts: {
      bitacora: {
        next_title: "",
        next_date: "",
        pending: 0,
        total_tasks: 0,
        entries_count: 0,
        last_entry_at: "",
        last_entry_title: "",
        decisions_count: 0,
        risks_count: 0,
        blocks_count: 0,
      },
      monitoreo: {
        family: "aulas_universitarias",
        has_snapshot: true,
        collected: 0,
        valid: 8,
        target: 0,
        avance_pct: -1,
        alerts: 8,
      },
      calc: {
        macro_familia: "acreditacion",
        mode: "aulas",
        aulas_titulares: 0,
        students_covered: 64,
        faculties_count: 1,
        territories_count: 0,
        techniques_count: 3,
        actors_count: 4,
      },
      hojas: {
        phase: "field",
        districts_count: 2,
        n_objetivo: 24,
        blocks_count: 0,
        replacement_blocks_count: 0,
        interviews_count: 0,
        quota_assigned: 0,
        from_pilot: false,
      },
      "material-campo": {
        total: 4,
        titulares: 4,
        with_link: 0,
        without_link: 4,
        faculties_count: 1,
        eligible_total: 64,
      },
      editor: {
        source_kind: "xlsform",
        questions_count: 25,
        sections_count: 2,
        catalogs_count: 9,
      },
      dashboard: {},
    },
    modules: [
      source("editor-xlsform", "/editor-xlsform"),
      source("carga", "/carga"),
      source("validacion", "/validacion", "pending"),
      source("codificacion", "/codificacion"),
      source("analitica", "/analitica"),
      source("graficos", "/graficos"),
      source("dashboard", "/tablero", "active"),
      source("calc-muestra", "/calc-muestra"),
      source("hojas-ruta", "/hojas-ruta"),
      source("plan-trabajo", "/planner?seccion=cronograma", "pending"),
      source("material-campo", "/material-campo"),
      source("monitoreo", "/monitoreo"),
    ],
    added_modules: PROSECNUR_PRIMARY_ACTIVE_MODULES.map(({ slug }) => slug),
    next_actions: [],
    risks: [],
  } satisfies ProjectOverview;
}

type ContextualView = ModuleCardView & {
  statusLabel?: string;
  action?: { label: string; route: string };
  emphasis?: "activity";
};

function view(
  slug: ProsecnurModuleSlug,
  overview = makeOverview(),
  now = NOW,
): ContextualView {
  const module = PROSECNUR_PRIMARY_ACTIVE_MODULES.find((item) => item.slug === slug);
  if (!module) throw new Error(`Módulo no encontrado: ${slug}`);
  return buildModuleCardView(module, overview, proc, now);
}

describe("moduleCardModel", () => {
  it("mantiene una card contextual para cada módulo del carrusel", () => {
    expect(PROSECNUR_PRIMARY_ACTIVE_MODULES.map(({ slug }) => slug)).toEqual([
      "calc-muestra",
      "editor-xlsform",
      "hojas-ruta",
      "material-campo",
      "monitoreo",
      "procesamiento",
      "dashboard",
    ]);
    for (const module of PROSECNUR_PRIMARY_ACTIVE_MODULES) {
      const card = view(module.slug);
      expect(card.statusLabel, module.slug).toBeTruthy();
      expect(card.action?.label, module.slug).toBeTruthy();
      if (module.slug !== "procesamiento") {
        expect(card.action?.route, module.slug).toBe(module.to);
      }
    }
  });

  it("lee los hechos de un backend anterior al ADR 0108 (`facts.recopiladores`)", () => {
    const base = makeOverview();
    const { "material-campo": bloque, ...resto } = base.facts;
    const viejo = { ...base, facts: { ...resto, recopiladores: bloque } } as unknown as typeof base;
    const qr = view("material-campo", normalizeProjectOverview(viejo));
    expect(qr.viz.kind).toBe("progress");
    expect(JSON.stringify(qr)).toContain("0/4");
  });

  it("muestra progreso propio en Material de campo y Dashboard", () => {
    const qr = view("material-campo");
    expect(qr.viz.kind).toBe("progress");
    expect(JSON.stringify(qr)).toContain("0/4");
    expect(JSON.stringify(qr)).toContain("4");

    const dashboard = view("dashboard");
    expect(dashboard.viz.kind).toBe("progress");
    expect(JSON.stringify(dashboard)).not.toContain("windows");
    expect(JSON.stringify(dashboard)).not.toContain("999");
  });

  it("Cálculo avisa cuando Monitoreo trabaja con otra meta", () => {
    const overview = makeOverview();
    overview.facts.calc = { ...overview.facts.calc, mode: "acreditacion" };
    overview.facts.monitoreo = { ...overview.facts.monitoreo, has_snapshot: true, target: 1_500 };
    expect(view("calc-muestra", overview).sub).toBe("Monitoreo trabaja con una meta de 1,500");
    overview.facts.monitoreo = { ...overview.facts.monitoreo, target: 2_088 };
    expect(view("calc-muestra", overview).sub).not.toMatch(/Monitoreo/);
    overview.facts.calc = { ...overview.facts.calc, censal: true };
    expect(view("calc-muestra", overview).facts[0]?.label).toBe("a invitar");
  });

  it("evita sustituciones cruzadas en Cálculo, Editor y Hojas de ruta", () => {
    const calc = view("calc-muestra");
    expect(calc.viz).not.toMatchObject({ value: "8", label: "aulas titulares" });

    const editor = view("editor-xlsform");
    expect(editor.facts).toContainEqual({ label: "catálogos", value: "9" });
    expect(editor.facts.some(({ label }) => label === "variables")).toBe(false);

    const hojas = view("hojas-ruta");
    expect(hojas.facts).toContainEqual({ label: "n objetivo", value: "24" });
    expect(hojas.facts).not.toContainEqual({ label: "entrevistas", value: "24" });
  });

  it('Hojas de ruta en un territorial por conveniencia: "No aplica", sin pedirla (ADR 0122 P2)', () => {
    const overview = makeOverview();
    overview.facts.hojas = { ...overview.facts.hojas, aplica: false };
    const hojas = view("hojas-ruta", overview);
    expect(hojas.viz).toMatchObject({ kind: "stat", value: "No aplica", label: "en este estudio" });
    expect(hojas.statusLabel).toBe("No aplica");
    expect(hojas.alert).toBeNull();
    expect(hojas.facts).toEqual([]);
    // "No aplica" se dice una vez: la insignia; el cuerpo deja sólo la causa.
    expect(cifraRepiteInsignia(hojas)).toBe(true);
  });

  it("la cifra no se oculta cuando no repite la insignia", () => {
    expect(cifraRepiteInsignia(view("monitoreo"))).toBe(false);
    expect(cifraRepiteInsignia(view("hojas-ruta"))).toBe(false);
  });

  it("prioriza el avance accionable de Monitoreo y Procesamiento", () => {
    const monitoreo = view("monitoreo");
    expect(monitoreo.viz).toMatchObject({ kind: "stat", value: "8" });
    expect(monitoreo.action?.route).toBe("/monitoreo");

    const procesamiento = view("procesamiento");
    expect(["progress", "phases"]).toContain(procesamiento.viz.kind);
    expect(procesamiento.action).toMatchObject({ route: "/validacion" });
    // Cuatro fases listas según el motor (`overview.modules`); la que sigue es
    // la primera que no lo está, aunque las de después ya lo estén.
    expect(JSON.stringify(procesamiento)).toContain("4/5");
  });

  it("Procesamiento cuenta las fases del motor y no las banderas de la sesión (L31)", () => {
    // Sesión multibase: `proc` no ve `state.xlsform` y daría 0/5 «Por iniciar».
    const overview = makeOverview();
    overview.modules = overview.modules.map((item) =>
      ["carga", "validacion", "codificacion", "analitica"].includes(item.id)
        ? { ...item, state: "ready" }
        : item.id === "graficos" ? { ...item, state: "active" } : item,
    );
    const card = buildModuleCardView(PROSECNUR_PRIMARY_ACTIVE_MODULES.find((m) => m.slug === "procesamiento")!, overview, { ...proc, done: 0 });
    expect(card.viz).toMatchObject({ kind: "progress", current: 4, total: 5 });
    expect(card.sub).toBe("Sigue: Gráficos");
    expect(card.state).toBe("active");
  });

  it("conserva advertencias y dirige a la revisión que las resuelve", () => {
    const overview = makeOverview();
    overview.modules = overview.modules.map((item) =>
      ["validacion", "material-campo", "dashboard"].includes(item.id)
        ? { ...item, state: "warning" }
        : item,
    );

    const procesamiento = view("procesamiento", overview);
    expect(procesamiento).toMatchObject({
      state: "warning",
      statusLabel: "Requiere atención",
      action: { route: "/validacion" },
    });
    expect(procesamiento.alert).toBeTruthy();

    for (const slug of ["material-campo", "dashboard"] as const) {
      expect(view(slug, overview)).toMatchObject({
        state: "warning",
        statusLabel: "Requiere atención",
      });
    }
  });

  it("Material de campo resume por campaña cuando el inicio trae `campaigns` (ADR 0111 §9)", () => {
    const crudo = makeOverview() as unknown as { facts: Record<string, Record<string, unknown>> };
    crudo.facts["material-campo"] = {
      ...crudo.facts["material-campo"],
      campaigns: [
        { id: "aulas.principal", tipo: "aulas", name: "Campo en aulas", archived: false, resumen: { unidades: 3, titulares: 3, con_enlace: 2, deployment_status: "draft", plan_desfasado: false } },
        {
          id: "correo.egresados-2026", tipo: "correo", name: "Egresados 2026", archived: false,
          resumen: {
            platform: "surveymonkey", envios: 2, bloques: 9, recipients_loaded: false,
            envios_detalle: [
              { send_id: "invitacion", label: "Invitación", last_export_at: "2026-10-20T15:30:38Z", last_export_platform: "surveymonkey" },
              { send_id: "recordatorio-1", label: "Recordatorio 1", last_export_at: null, last_export_platform: null },
            ],
          },
        },
        { id: "correo.vieja", tipo: "correo", name: "Vieja", archived: true, resumen: null },
      ],
    };
    const card = view("material-campo", normalizeProjectOverview(crudo as unknown as ProjectOverview));
    expect(card.viz).toMatchObject({ kind: "progress", current: 2, total: 3, label: "titulares con enlace" });
    expect(card.sub).toBe("2 campañas: campo en aulas y 1 correo");
    expect(card.facts).toEqual([
      { label: "Campo en aulas", value: "Accesos en borrador" },
      { label: "Egresados 2026", value: "Invitación exportada 20 oct y Recordatorio 1 pendiente" },
    ]);
  });

  it("Material de campo con solo correos no repite la cifra en el subtítulo", () => {
    const crudo = makeOverview() as unknown as { facts: Record<string, Record<string, unknown>> };
    const correo = (id: string) => ({ id, tipo: "correo", name: id, archived: false, resumen: { platform: "mailchimp", envios: 1, bloques: 3, recipients_loaded: false, envios_detalle: [] } });
    crudo.facts["material-campo"] = { ...crudo.facts["material-campo"], campaigns: [correo("correo.a"), correo("correo.b")] };
    const card = view("material-campo", normalizeProjectOverview(crudo as unknown as ProjectOverview));
    expect(card.viz).toMatchObject({ kind: "stat", value: "2", label: "campañas" });
    expect(card.sub).toBe("Todas de correo");
  });

  it("Material de campo del telefónico nombra su campaña; la supervisión por lote de antes es un corte y no cuenta", () => {
    const crudo = makeOverview() as unknown as { facts: Record<string, Record<string, unknown>> };
    crudo.facts["material-campo"] = {
      ...crudo.facts["material-campo"],
      campaigns: [
        { id: "telefonica.principal", tipo: "telefonica", name: "Barrido de usuarios 2026", archived: false, resumen: { muestra: 1001, backup: 400, casos: 1401, llave: "Código de usuario", configurada: true } },
        { id: "supervision.ronda-1", tipo: "supervision", name: "Supervisión del lote 1", archived: false, resumen: { lote_id: "ronda-1", casos: 23, sin_lote: false, criterio: "10 % de 228 efectivas nuevas, por enumerador con mínimo 1" } },
      ],
    };
    const card = view("material-campo", normalizeProjectOverview(crudo as unknown as ProjectOverview));
    expect(card.sub).toBe("1 campaña: campo telefónico");
  });

  it("un estudio telefónico sin campañas pide crear la campaña y no habla de la muestra de aulas", () => {
    const overview = makeOverview();
    overview.facts.monitoreo = { ...overview.facts.monitoreo, family: "telefonico" };
    overview.facts.calc = { ...overview.facts.calc, mode: "telefonico" };
    overview.facts["material-campo"] = { ...overview.facts["material-campo"], total: 0, titulares: 0, with_link: 0, without_link: 0 };
    const card = view("material-campo", normalizeProjectOverview(overview));
    expect(card.sub).toBe("Falta crear la campaña telefónica");
    expect(card.viz).toMatchObject({ kind: "stat", value: "Sin campañas" });
    expect(card.facts.map((f) => f.label)).not.toContain("unidades en el plan");
    expect(card.action.label).toBe("Crear la campaña");
  });

  it("sin `campaigns` la tarjeta de Material de campo sigue como antes", () => {
    const card = view("material-campo", normalizeProjectOverview(makeOverview()));
    expect(card.facts.map((f) => f.label)).toContain("unidades en el plan");
  });

  it("evita un progreso indeterminado 0/0 en Material de campo", () => {
    const overview = makeOverview();
    overview.facts["material-campo"] = {
      ...overview.facts["material-campo"],
      total: 0,
      titulares: 0,
      with_link: 0,
      without_link: 0,
    };

    const qr = view("material-campo", overview);
    expect(qr.viz.kind).toBe("stat");
    expect(JSON.stringify(qr)).not.toContain("0/0");
  });

  it("Material de campo sin plan habla de unidades, no de aulas titulares", () => {
    const overview = makeOverview();
    overview.facts["material-campo"] = {
      ...overview.facts["material-campo"],
      total: 0,
      titulares: 0,
      with_link: 0,
      without_link: 0,
      faculties_count: 0,
    };
    overview.facts.calc = { ...overview.facts.calc, mode: "territorial" };

    const qr = view("material-campo", overview);
    expect(qr.viz).toMatchObject({ kind: "stat", value: "Sin unidades", label: "en el plan" });
    const texto = JSON.stringify(qr);
    expect(texto).not.toMatch(/aulas|titulares en el plan|Sin titulares/);
    // «facultades» es vocabulario de un plan de aulas: fuera de él no se enseña.
    expect((qr.facts ?? []).map((f) => f.label)).toEqual(["unidades en el plan"]);
  });

  it("Material de campo con plan de aulas conserva sus facultades", () => {
    const labels = (view("material-campo").facts ?? []).map((f) => f.label);
    expect(labels).toEqual(["unidades en el plan", "facultades"]);
  });

  it("la tarjeta de Material de campo lleva el nombre entero y una tagline corta", () => {
    const module = PROSECNUR_PRIMARY_ACTIVE_MODULES.find((item) => item.slug === "material-campo");
    expect(module?.cardTitle).toBe("Material de campo");
    // El rail y los tiles del chrome siguen con el corto: ahí manda el ancho.
    expect(module?.shortLabel).toBe("Material");
    // Comparte la cabecera con el chip «Por iniciar»: tiene que caber entera.
    expect(module?.tagline.length).toBeLessThanOrEqual(28);
  });

  it("mide el avance por lo que falta para la meta, no por la base recorrida", () => {
    // Acreditación: la meta (287) manda; el universo contactado (519) es dato
    // secundario y baja a fact. Regresión: el home mostraba 444.9% contando
    // filas crudas, y luego 36.2% midiendo contra el universo.
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "acreditacion",
      has_snapshot: true,
      collected: 519,
      valid: 188,
      target: 287,
      avance_pct: 65.5,
      alerts: 39,
      valid_label: "efectivas",
      collected_label: "universo",
      avance_label: "avance de meta",
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.viz).toMatchObject({
      kind: "stat",
      value: "65.5 %",
      label: "avance de meta",
    });
    expect(monitoreo.sub).toBe("188 de 287 efectivas");
    expect(monitoreo.facts).toContainEqual({ label: "universo", value: "519" });
    // `alerts` de acreditación es el conteo del tablero genérico y no cuadra
    // con la insignia de Control: sin `por_revisar` no se publica (H2).
    expect(monitoreo.alert).toBeNull();
    expect(monitoreo.sub).not.toContain("por revisar");
    // Con la cifra de Control, viaja en su chip y no se repite en la sub-línea.
    overview.facts.monitoreo = { ...overview.facts.monitoreo, por_revisar: 12 } as typeof overview.facts.monitoreo;
    const conControl = view("monitoreo", overview);
    expect(conControl.alert).toBe("12 por revisar");
    expect(conControl.sub).not.toContain("por revisar");
  });

  it("dice que la meta está cumplida en vez de leerla como deuda", () => {
    // PDM telefónico real: 423 efectivas contra una meta de 400. El operativo
    // terminó; la tarjeta no puede sugerir lo contrario.
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "telefonico",
      has_snapshot: true,
      collected: 2296,
      valid: 423,
      target: 400,
      avance_pct: 105.8,
      alerts: 0,
      valid_label: "efectivas",
      collected_label: "universo",
      avance_label: "avance de meta",
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.viz).toMatchObject({ kind: "stat", value: "105.8 %" });
    expect(monitoreo.sub).toBe("423 de 400 efectivas, meta cumplida");
    expect(monitoreo.sub).not.toContain("Faltan");
    expect(monitoreo.facts).toContainEqual({ label: "universo", value: "2,296" });
  });

  it('mientras el tablero se regenera dice "Actualizando" y no publica la cifra vieja como actual (L20)', () => {
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "telefonico",
      has_snapshot: true,
      collected: 2296,
      valid: 423,
      target: 400,
      avance_pct: 105.8,
      alerts: 0,
      valid_label: "efectivas",
      collected_label: "universo",
      avance_label: "avance de meta",
      regenerando: true,
    } as typeof overview.facts.monitoreo;
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.statusLabel).toBe("Actualizando");
    expect(monitoreo.viz).toMatchObject({ kind: "stat", value: "Actualizando", label: "avance de meta" });
    expect(JSON.stringify(monitoreo.viz)).not.toContain("105.8");
    expect(monitoreo.sub).toBe("Corte anterior: 423 de 400 efectivas");
  });

  it('el actor rezagado va a su propio pie, sin encadenarlo con "·"', () => {
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "acreditacion",
      has_snapshot: true,
      collected: 519,
      valid: 188,
      target: 287,
      avance_pct: 65.5,
      alerts: 0,
      valid_label: "efectivas",
      collected_label: "universo",
      avance_label: "avance de meta",
      actors_count: 4,
      lagging_actor: "Docentes",
      lagging_pct: 12.4,
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.sub).toBe("188 de 287 efectivas");
    expect(monitoreo.sub).not.toMatch(/[·;]/);
    expect(monitoreo.facts).toContainEqual({ label: "va último", value: "Docentes al 12%" });
  });

  it("un actor que ya cumplió su meta no se nombra como rezagado", () => {
    // acred_conta: Administrativos 15 de 15 (100 %) con el agregado al 145.6 %.
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "acreditacion",
      has_snapshot: true,
      collected: 519,
      valid: 418,
      target: 287,
      avance_pct: 145.6,
      alerts: 0,
      valid_label: "efectivas",
      actors_count: 4,
      lagging_actor: "Administrativos",
      lagging_pct: 100,
    };
    const etiquetas = (view("monitoreo", overview).facts ?? []).map((fact) => fact.label);
    expect(etiquetas).not.toContain("va último");
  });

  it("cae al vocabulario neutro cuando el backend no manda etiquetas", () => {
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "territorial",
      has_snapshot: true,
      collected: 1351,
      valid: 975,
      target: 1200,
      avance_pct: 81.2,
      alerts: 0,
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.viz).toMatchObject({ kind: "stat", label: "avance de campo" });
    expect(monitoreo.sub).toBe("975 de 1,200 válidos");
    expect(monitoreo.facts).toContainEqual({ label: "recolectados", value: "1,351" });
  });

  it("marca la actividad como señal principal cuando una cifra no explica qué hacer", () => {
    expect(view("monitoreo").emphasis).toBe("activity");
    expect(view("calc-muestra").emphasis).toBe("activity");
    expect(view("editor-xlsform").emphasis).toBeUndefined();
  });
});

describe("la tarjeta no gasta sus ranuras repitiendo el mismo dato", () => {
  it("Material de campo: los pies dicen lo que la barra NO dice", () => {
    // Medido en HSVG2026 el 2026-08-23: la barra marcaba «0/193 fichas con
    // enlace», el subtítulo «193 fichas requieren enlace» y los pies «con
    // enlace 0 · faltantes 193 · facultades 15». La misma pareja de números
    // TRES veces, mientras `total` —las 2.616 unidades del plan— no se
    // enseñaba en ninguna parte.
    const v = view("material-campo");
    const etiquetas = (v.facts ?? []).map((f) => f.label);
    expect(etiquetas).toContain("unidades en el plan");
    expect(etiquetas).not.toContain("con enlace");
    expect(etiquetas).not.toContain("faltantes");
    // Y el dato sigue estando: en la barra, que es donde se lee de un vistazo.
    expect(v.viz).toMatchObject({ kind: "progress", display: "0/4" });
  });

  it("Material de campo: no mete un segundo denominador de elegibles", () => {
    // `eligible_total` cuenta los elegibles de TODAS las unidades y la tarjeta
    // de Cálculo, a diez centímetros, cuenta los de las titulares. Dos
    // denominadores en la misma pantalla es peor que un hueco.
    const etiquetas = (view("material-campo").facts ?? []).map((f) => f.label);
    expect(etiquetas.some((l) => /elegible/i.test(l))).toBe(false);
  });
});

describe("el vocabulario de la tarjeta es el de la app", () => {
  it('el tipo de Monitoreo de aulas se llama "Aulas universitarias", como en la Ficha', () => {
    // Un nombre por tipo de estudio, el de la Ficha (decisión de Gonzalo,
    // 2026-12-09). "Cursos-horario" queda para la unidad que se sigue.
    const tipo = (view("monitoreo").facts ?? []).find((f) => f.label === "tipo");
    expect(tipo?.value).toBe("Aulas universitarias");
  });
});

describe("la tarjeta no se contradice consigo misma", () => {
  it('Monitoreo: sin fuentes no dice "Tablero operativo conectado"', () => {
    // Medido en HSVG2026: la tarjeta decía «Sin fuentes» en grande y «Tablero
    // operativo conectado» debajo. Las dos salían del mismo payload —el estado
    // del protocolo da «ready» en cuanto se declara la familia, aunque no haya
    // ninguna fuente— y se negaban entre sí.
    const sinFuentes = makeOverview();
    sinFuentes.protocol.monitoring_sources_count = 0;
    // Sin fuentes Y sin casos: es el estado real de un estudio que ya declaró
    // su familia de monitoreo y todavía no ha salido a campo.
    sinFuentes.facts.monitoreo.collected = 0;
    sinFuentes.facts.monitoreo.target = 0;
    sinFuentes.facts.monitoreo.valid = 0;
    sinFuentes.facts.monitoreo.avance_pct = -1;
    // Sin alertas: una alerta SÍ debe mandar sobre el estado —es lo accionable—
    // y taparía el caso que este test mide.
    sinFuentes.facts.monitoreo.alerts = 0;
    const v = view("monitoreo", sinFuentes);
    expect(v.viz).toMatchObject({ value: "Sin fuentes" });
    expect(v.sub).not.toContain("conectado");
    expect(v.sub).toContain("Conecta una fuente");
  });

  it("y con fuentes conectadas la cifra deja de ser el hueco", () => {
    const conFuentes = makeOverview();
    conFuentes.protocol.monitoring_sources_count = 2;
    conFuentes.facts.monitoreo.collected = 0;
    conFuentes.facts.monitoreo.target = 0;
    conFuentes.facts.monitoreo.valid = 0;
    conFuentes.facts.monitoreo.avance_pct = -1;
    conFuentes.facts.monitoreo.alerts = 0;
    const v = view("monitoreo", conFuentes);
    expect(v.viz).not.toMatchObject({ value: "Sin fuentes" });
    expect(v.sub).not.toContain("Conecta una fuente");
  });
});

/**
 * **«Ficha» significaba dos cosas a un click de distancia.**
 *
 * La tarjeta de Recopiladores decía «193 fichas requieren enlace» y «0/193
 * fichas con enlace»; Materiales, un click más allá, dice «0 de 2.616» porque
 * una reserva necesita su ficha impresa el día que su titular cae.
 *
 * Las dos cifras son correctas y miden cosas distintas: el homepage sigue el
 * operativo real —«las reservas son respaldo», dice el motor— y Materiales
 * cuenta lo que se va a imprimir. Lo que estaba mal era la palabra.
 */
describe("la tarjeta de Material de campo nombra lo que cuenta", () => {
  // Se usa el mismo `view()` que el resto del archivo, con el overview base al
  // que se le fija el bloque de Material de campo.
  const conFichas = (over: Partial<Record<string, number>> = {}) => {
    const overview = makeOverview();
    overview.facts = {
      ...(overview.facts ?? {}),
      "material-campo": {
        total: 2616, titulares: 193, with_link: 0, without_link: 193,
        faculties_count: 15, eligible_total: 84110, ...over,
      },
    } as typeof overview.facts;
    return view("material-campo", overview);
  };

  it("la barra habla de titulares, no de fichas", () => {
    const card = conFichas();
    expect((card.viz as { label?: string })?.label).toBe("titulares con enlace");
    expect(JSON.stringify(card)).not.toContain("fichas con enlace");
  });

  it("y el subtitulo tambien, en sus dos ramas", () => {
    expect(conFichas().sub).toContain("titulares requieren enlace");
    expect(conFichas({ with_link: 193, without_link: 0 }).sub).toContain("Todos los titulares");
  });

  it("el total del plan sigue visible en los pies: son las 2.616", () => {
    // El denominador del operativo es 193, pero el plan tiene 2.616 y esa es la
    // cifra que cuadra con Materiales.
    expect(JSON.stringify(conFichas().facts)).toContain("2,616");
  });
});

// Lo que el invitado ve al abrir los tres demos (17/11): Cálculo dice el diseño
// del tipo de estudio, Monitoreo no publica ceros ni alertas que no cuadran.
describe("tarjetas del Home en los demos", () => {
  it("territorial aleatorio: Cálculo lee el diseño de Hojas de ruta", () => {
    const overview = makeOverview();
    overview.facts.calc = { ...overview.facts.calc, macro_familia: "territorial", mode: "territorial", territories_count: 0 };
    overview.facts.hojas = {
      ...overview.facts.hojas,
      districts_count: 8,
      n_objetivo: 800,
      blocks_count: 100,
      replacement_blocks_count: 100,
      interviews_count: 800,
    };
    const calc = view("calc-muestra", overview);
    expect(calc.viz).toEqual({ kind: "stat", value: "800", label: "entrevistas" });
    expect(calc.sub).toBe("Muestra seleccionada en Hojas de ruta");
    expect(calc.facts).toEqual([
      { label: "manzanas", value: "100" },
      { label: "de reemplazo", value: "100" },
      { label: "distritos", value: "8" },
    ]);
    expect(calc.state).toBe("ready");
    expect(JSON.stringify(calc)).not.toMatch(/Sin cálculo|territorial trazable|territorios/);
  });

  it("territorial aleatorio sin selección: dice el n objetivo, no un cálculo que falta", () => {
    const overview = makeOverview();
    overview.facts.calc = { ...overview.facts.calc, macro_familia: "territorial", mode: "territorial" };
    const calc = view("calc-muestra", overview);
    expect(calc.viz).toEqual({ kind: "stat", value: "24", label: "n objetivo" });
    expect(calc.sub).toBe("La muestra se diseña en Hojas de ruta");
  });

  it("sin muestra calculada no dice trazable aunque el nodo esté listo", () => {
    const overview = makeOverview();
    overview.facts.calc = { ...overview.facts.calc, macro_familia: "estudio_propio", mode: "estudio_propio" };
    overview.protocol = { ...overview.protocol, sample_target_n: 0, sample_operational_n: 0 };
    const calc = view("calc-muestra", overview);
    expect(calc.viz).toMatchObject({ value: "Sin cálculo" });
    expect(calc.sub).toBe("Completa el diseño muestral");
  });

  it("territorial sin macro familia y sin muestra no dice trazable", () => {
    const overview = makeOverview();
    overview.facts.calc = { ...overview.facts.calc, macro_familia: "", mode: "territorial", territories_count: 3 };
    overview.protocol = { ...overview.protocol, sample_target_n: 0, sample_operational_n: 0 };
    const calc = view("calc-muestra", overview);
    expect(calc.sub).toBe("Completa el diseño muestral");
  });

  it("marco disponible con estratos: no se rotula territorial", () => {
    const overview = makeOverview();
    overview.facts.calc = { ...overview.facts.calc, macro_familia: "estudio_propio", mode: "territorial", territories_count: 5, techniques_count: 1, actors_count: 1 };
    overview.protocol = { ...overview.protocol, sample_target_n: 400, sample_operational_n: 1001, sample_components_count: 1 };
    const calc = view("calc-muestra", overview);
    expect(calc.viz).toMatchObject({ value: "400", label: "n objetivo" });
    expect(calc.sub).toBe("Diseño muestral trazable");
    expect(calc.facts).toEqual([
      { label: "n operativo", value: "1,001" },
      { label: "estratos", value: "5" },
      { label: "técnica", value: "1" },
    ]);
    expect(JSON.stringify(calc)).not.toMatch(/territori/);
  });

  it("marco disponible con selección publicada: marco, titulares y respaldo", () => {
    const overview = makeOverview();
    overview.facts.calc = {
      ...overview.facts.calc,
      macro_familia: "estudio_propio",
      mode: "territorial",
      frame_n: 4000,
      titulares_count: 1001,
      reserves_count: 400,
      strata_count: 5,
    } as typeof overview.facts.calc;
    const calc = view("calc-muestra", overview);
    expect(calc.sub).toBe("Selección hecha en 5 estratos");
    expect(calc.facts).toEqual([
      { label: "en el marco", value: "4,000" },
      { label: "titulares", value: "1,001" },
      { label: "de respaldo", value: "400" },
    ]);
  });

  it("telefónico: el avance sale del par efectivas sobre meta con un solo redondeo", () => {
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "telefonico",
      has_snapshot: true,
      collected: 1401,
      valid: 226,
      target: 400,
      avance_pct: 56.5,
      alerts: 1671,
      valid_label: "efectivas",
      collected_label: "universo",
      avance_label: "avance de meta",
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.viz).toEqual({ kind: "stat", value: "56.5 %", label: "avance de meta" });
    // Meta menos total (174) no es lo que falta: Centro va 52 de 50 y su
    // excedente no cubre a otra región. Sin la cifra por región, solo la base.
    expect(monitoreo.sub).toBe("226 de 400 efectivas");
    expect(monitoreo.sub).not.toContain("174");
    // 1,671 filas del tablero genérico sobre 1,401 casos: no se publican.
    expect(JSON.stringify(monitoreo)).not.toContain("1,671");
  });

  it("territorial con corte guardado y sin lectura: no publica ceros", () => {
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "territorial",
      has_snapshot: true,
      collected: 0,
      valid: 0,
      target: 0,
      avance_pct: -1,
      alerts: 0,
      valid_label: "efectivas",
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.viz).toEqual({ kind: "stat", value: "Por leer", label: "corte guardado" });
    expect(monitoreo.sub).toBe("Se lee al abrir Monitoreo");
    expect(monitoreo.facts).toContainEqual({ label: "recolectados", value: "Por leer" });
    expect(monitoreo.state).toBe("active");
  });

  it("territorial con lectura del corte publica su avance", () => {
    const overview = makeOverview();
    overview.facts.monitoreo = {
      family: "territorial",
      has_snapshot: true,
      collected: 597,
      valid: 575,
      target: 1800,
      avance_pct: 31.9,
      alerts: 58,
      valid_label: "efectivas",
      avance_label: "avance de meta",
    };
    const monitoreo = view("monitoreo", overview);
    expect(monitoreo.viz).toEqual({ kind: "stat", value: "31.9 %", label: "avance de meta" });
    expect(monitoreo.alert).toBe("58 por revisar");
  });
});

describe("tarjeta del Dashboard sobre el tablero (ADR 0151)", () => {
  const conTablero = (tablero: Record<string, unknown> | undefined) => {
    const crudo = makeOverview() as unknown as { facts: { dashboard: Record<string, unknown> } };
    crudo.facts.dashboard = { ...crudo.facts.dashboard, tablero };
    return crudo as unknown as ReturnType<typeof makeOverview>;
  };
  const base = { revision: 0, paginas: 0, bloques: 0, recorridos: 0, filtros: 0, enlaces: 0, publicado_en: "", revision_publicada: 0 };

  it("sin tablero guardado está por iniciar aunque el modelo viejo diga lo contrario", () => {
    const card = view("dashboard", conTablero(undefined));
    expect(card.viz).toMatchObject({ current: 0, display: "0/3" });
    expect(card.sub).toBe("Elige las preguntas del tablero");
    expect(card.facts.map((f) => `${f.value} ${f.label}`)).toEqual(["0 páginas", "0 bloques", "0 recorridos"]);
  });

  it("con bloques y sin enlace pide publicar y lleva a Publicación", () => {
    const card = view("dashboard", conTablero({ ...base, revision: 12, paginas: 4, bloques: 19, recorridos: 1, filtros: 4 }));
    expect(card.viz).toMatchObject({ current: 2, display: "2/3" });
    expect(card.statusLabel).toBe("En diseño");
    expect(card.sub).toBe("Falta publicar el tablero");
    expect(card.facts.map((f) => `${f.value} ${f.label}`)).toEqual(["4 páginas", "19 bloques", "1 recorrido"]);
    expect(card.action).toMatchObject({ label: "Publicar el Dashboard", route: "/tablero?seccion=publicacion" });
  });

  it("publicado con una revisión más nueva avisa los cambios sin publicar", () => {
    const publicado = { ...base, revision: 9, paginas: 2, bloques: 6, enlaces: 1, publicado_en: "2026-12-01T15:00:00Z", revision_publicada: 9 };
    expect(view("dashboard", conTablero(publicado))).toMatchObject({ state: "ready", statusLabel: "Publicado" });
    const cambiado = view("dashboard", conTablero({ ...publicado, revision: 11 }));
    expect(cambiado).toMatchObject({ state: "active", statusLabel: "Cambios sin publicar" });
    // Publicación vuelve a pendiente: el enlace muestra una revisión anterior.
    expect(cambiado.viz).toMatchObject({ current: 2, display: "2/3" });
    expect(cambiado.sub).toMatch(/^Cambios sin publicar desde el /);
    expect(cambiado.action).toMatchObject({ label: "Publicar el Dashboard", route: "/tablero?seccion=publicacion" });
  });
});

describe("descripción de Material según el tipo de estudio (auditoría T14)", () => {
  it("cada familia tiene su descripción y sin familia vale la del manifiesto", () => {
    expect(taglineDeMaterial("telefonico")).toBe("Casos, guion y reparto entre operadores");
    expect(taglineDeMaterial("aulas_universitarias")).toBe("Fichas con QR, accesos y paquetes");
    expect(taglineDeMaterial("")).toBeUndefined();
    expect(taglineDeMaterial("otra")).toBeUndefined();
  });
});
