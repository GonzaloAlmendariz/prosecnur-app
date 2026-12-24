// Correo > Seguimiento pintado con payloads de ejemplo del contrato: las cuatro
// pestañas con cero, pocas y varias campañas; C1 declarado en el markup; los
// pasos de la prueba con su estado; las cifras con su base; la promesa de que
// la app no envía; y ninguna palabra del motor en pantalla.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StateCreator } from "zustand";

import { normalizeOpciones } from "../../../api/mailchimpSync";
import { normalizeEstadoSeguimiento, type EstadoSeguimiento } from "../../../api/mailSeguimiento";
import { normalizeEstadoMedicion, normalizeResultadosMedicion, type EstadoMedicion, type ResultadosMedicion } from "../../../api/mailMedicion";
import { jergaVisibleEn } from "../../../lib/qa/textoVisible";

// El render en servidor lee el estado inicial del store; se le da el actual.
vi.mock("zustand", async (importOriginal) => {
  const real = await importOriginal<typeof import("zustand")>();
  const create = <T,>(init: StateCreator<T, [], []>) => {
    const api = real.createStore<T>()(init);
    api.getInitialState = api.getState;
    return Object.assign(<U,>(selector: (s: T) => U) => real.useStore(api, selector), api);
  };
  return { ...real, create };
});

const { QuienRespondio } = await import("./QuienRespondio");
const { PruebaDeHorarios } = await import("./PruebaDeHorarios");
const { CorreoPersonal } = await import("./CorreoPersonal");
const { SeguimientoShell } = await import("./SeguimientoShell");
const { FlujoDeRespuesta } = await import("./FlujoDeRespuesta");
const { AVISO_DESCRIPTIVO } = await import("./ResultadosDeFlujo");
const { useSeguimientoStore } = await import("./store");
const { useMedicionStore } = await import("./storeMedicion");
const { CabeceraDeSeguimiento } = await import("./CabeceraDeSeguimiento");
const { Clock } = await import("../../../vendor/lucide-react");

const aqui = path.dirname(fileURLToPath(import.meta.url));

function campana(i: number, extra: Record<string, unknown> = {}) {
  return {
    campaign_id: `c${i}`, nombre: `Público ${i}`, publico: `Público ${i}`,
    recordatorios: [{ send_id: "r1", etiqueta: "Recordatorio 1" }, { send_id: "r2", etiqueta: "Recordatorio 2" }],
    encuesta: i % 2 ? "123456" : "", contactos: true, personas: 1000 * i, con_enlace: 990 * i,
    respondieron: i === 1 ? null : 400 * i, a_medias: i === 1 ? null : 12, leido_en: i === 1 ? "" : "2026-11-11T15:00:00Z",
    archivados: false, grupos: { A: 495 * i, B: 495 * i }, segundo_correo: { personal: 80, control: 20, cargados: 78, rechazados: 2 },
    ...extra,
  };
}

function estado(n: number, horario: Record<string, unknown> = {}, correo: Record<string, unknown> = {}): EstadoSeguimiento {
  const ids = Array.from({ length: n }, (_, i) => `c${i + 1}`);
  return normalizeEstadoSeguimiento({
    config: { list_id: n ? "abc123" : "", tag: "Respondió", archivar: true, antes_de_envio: { activo: true, minutos: 30 }, ultima_at: "" },
    campanas: ids.map((_, i) => campana(i + 1)),
    horario: {
      campanas: ids, oficina: ids.slice(0, 1), rondas: n ? [{ ronda: 1, etiqueta: "Recordatorio 1" }, { ronda: 2, etiqueta: "Recordatorio 2" }] : [],
      plan: ids.flatMap((id) => [{ ronda: 1, campaign_id: id, grupo: "A", programado: "2026-11-12T09:30", mailchimp_id: "abc123" }, { ronda: 1, campaign_id: id, grupo: "B", programado: "2026-11-12T20:00" }]),
      avisos: n ? [{ tipo: "falta_hora", ronda: 2, campaign_id: "c1", texto: "Recordatorio 2, Público 1: falta la hora de un grupo." }] : [],
      sorteado_en: n ? "2026-11-11T10:00:00Z" : "", semilla: n ? 20261111 : null, etiquetado_en: "",
      ...horario,
    },
    correo_personal: {
      proporcion: 0.8, campanas: ids.map((id, i) => ({ campaign_id: id, publico: `Público ${i + 1}`, columna: i ? "" : "correo2", candidatas: i === 2 ? [] : [{ key: "correo2", label: "Correo personal" }] })),
      ...correo,
    },
  });
}

const OPCIONES = normalizeOpciones({
  mailchimp: { connected: true, audiences: [{ id: "abc123", name: "Acreditación", member_count: 45078 }] },
  surveymonkey: { connected: true, surveys: [{ id: "123456", title: "Egresados 2026", response_count: 900 }] },
});
const SIN_MAILCHIMP = normalizeOpciones({
  mailchimp: { connected: false, audiences: [] },
  surveymonkey: { connected: true, surveys: [] },
});

function pintar(nodo: React.ReactNode, e: EstadoSeguimiento | null) {
  useSeguimientoStore.setState({ estado: e, carga: e ? "lista" : "cargando", opciones: OPCIONES, error: "", errorOpciones: "" });
  return renderToStaticMarkup(<MemoryRouter>{nodo}</MemoryRouter>);
}

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ");

beforeEach(() => {
  useSeguimientoStore.getState().reset();
  useMedicionStore.getState().reset();
});

// ---- Medición de envíos (contrato-medicion-envios.md) ----

function catalogo(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `mc${n - i}`, titulo: `R${(i % 3) + 1} Egresados ${n - i}`, enviado: `2026-11-${String(17 - (i % 10)).padStart(2, "0")}T14:30:00Z`,
    fecha: "lunes 16 de noviembre", hora: i % 2 ? "8:00 p. m." : "9:30 a. m.", enviados: 9074, leida: i < 3, destinatarios: i < 3 ? 9050 : 0,
    clics: i < 3 ? 412 : 0, ronda: `R${(i % 3) + 1}`,
  }));
}

function medicion(n: number, extra: Record<string, unknown> = {}): EstadoMedicion {
  return normalizeEstadoMedicion({
    catalogo: catalogo(n),
    series: n ? [
      { id: "s1", nombre: "Institucional", campanas: ["mc1", "mc2"], via: "institucional", publico: "" },
      { id: "s2", nombre: "Personal", campanas: ["mc3"], via: "personal", publico: "" },
    ] : [],
    recordatorios: n ? [{ ronda: 3, etiqueta: "R3", brazos: [{ nombre: "", campanas: ["mc1"] }, { nombre: "Noche", campanas: ["mc2"] }], cruce: true }] : [],
    canal: { desde: "", campanas: [] },
    encuestas: [], variable: "token", dominios: [], corte: "", leido_en: n ? "2026-11-18T15:00:00Z" : "", importado: null,
    resumen: { personas_importadas: 0, personas_en_prueba: 0, brazo_personal: 0, brazo_control: 0, campanas_leidas: Math.min(n, 3), completas: n ? 784 : 0, referidas: n ? 3 : 0, por_leer: 0 },
    ...extra,
  });
}

const fila = (xA: number, nA: number, xB: number, nB: number, veredicto = "A") => ({
  nA, xA, pctA: (100 * xA) / nA, nB, xB, pctB: (100 * xB) / nB, dif_pp: (100 * xA) / nA - (100 * xB) / nB, dif_li: 0.1, dif_ls: 0.9, veredicto, pocos_casos: false,
});

function serieRes(id: string, nombre: string, k24: number, n: number) {
  return {
    id, nombre, campanas: ["mc1"], envios: 2, via: "", publico: "", n, k: k24, pct: (100 * k24) / n, k2: Math.round(k24 / 3), pct2: (100 * Math.round(k24 / 3)) / n,
    k24, pct24: (100 * k24) / n, con_clic: 700, pct_clic: (100 * 700) / n, sin_clic: 84, mediana_h: 3.5, en_2h_de_las_completas: 33,
    curva: Array.from({ length: 73 }, (_, h) => ({ horas: h, pct: Math.min(h, 24) * ((100 * k24) / n / 24) })),
    hora_del_dia: Array.from({ length: 24 }, (_, h) => (h === 9 ? 120 : h % 4)), dia_semana: [1, 2, 3, 4, 5, 6, 7], horas_envio: ["9:30 a. m."],
  };
}

function resultados(series: number): ResultadosMedicion {
  return normalizeResultadosMedicion({
    corte: "", corte_txt: "miércoles 18 de noviembre, 10:00 a. m.",
    recordatorios: [{
      ronda: 3, etiqueta: "R3", comparable: true, brazoA: "9:30 a. m.", brazoB: "Noche", horaA: "9:30 a. m.", horaB: "8:00 p. m.",
      fecha: "lunes 16 de noviembre", dia: "lunes",
      ventanas: {
        h2: { horas: 2, completa: true, total: fila(120, 9000, 80, 9050), publicos: [], metodo: "fisher", metodo_txt: "prueba exacta de Fisher", or: 1.51, or_favor: "9:30 a. m.", p: 0.004, p_txt: "p = 0.004", ganador: "9:30 a. m." },
        h24: {
          horas: 24, completa: false, total: fila(400, 9000, 300, 9050), publicos: [{ publico: "Egresados", ...fila(300, 6000, 200, 6050) }, { publico: "Docentes", ...fila(100, 3000, 100, 3000, "empate") }],
          metodo: "cmh", metodo_txt: "Cochran-Mantel-Haenszel por público", or: 1.36, or_favor: "9:30 a. m.", p: 0.0001, p_txt: "p < 0.001", ganador: "9:30 a. m.",
        },
      },
      curva: [], excluidos: [{ publico: "Administrativos", motivo: "solo recibió en el brazo Noche" }],
      campanas: [[], []], descartados: { en_ambos: 3, fuera_de_la_prueba: 0, completas_previas: 12 }, horas_alcanzadas: 18.5, cruce: true,
    }],
    series: Array.from({ length: series }, (_, i) => serieRes(`s${i + 1}`, i ? `Serie ${i + 1}` : "Institucional", 784 - 100 * i, 18648)),
    comparaciones: series > 1 ? [{ a: "Institucional", b: "Serie 2", dif_pp: 0.54, or: 1.14, or_favor: "Institucional", p: 0.03, p_txt: "p = 0.03" }] : [],
    canal: {
      hay: true, desde: "2026-11-13T12:30:00Z", desde_txt: "viernes 13 de noviembre, 7:30 a. m.", dias: 4.5,
      total: fila(96, 800, 16, 200), publicos: [{ publico: "Egresados", ...fila(60, 500, 10, 125) }, { publico: "Docentes", ...fila(36, 300, 6, 75) }],
      metodo: "cmh", metodo_txt: "Cochran-Mantel-Haenszel por público", or: 1.57, or_favor: "Correo personal", p: 0.03, p_txt: "p = 0.03",
      via_personal: { institucional: 50, personal: 40, sin_clic: 6, total: 96, pct_institucional: 52.1, pct_personal: 41.7, pct_sin_clic: 6.2 },
      via_control: { institucional: 14, personal: 0, sin_clic: 2, total: 16, pct_institucional: 87.5, pct_personal: 0, pct_sin_clic: 12.5 },
      completas_previas: 5,
    },
    hora_del_dia: {}, atribucion: {}, dominios: [], conclusiones: [],
    // El análisis del backend: efecto orientado (tasa de la hora más tarde menos la de la más temprana).
    analisis: {
      efectos: [{ etiqueta: "R3", temprana: "9:30 a. m.", tarde: "8:00 p. m.", pct_temprana: 4.44, pct_tarde: 3.31,
                  dif: -1.13, li: -1.7, ls: -0.6, relativo: -25.4, p: 0.0001, p_holm: 0.0001, dmd: 0.5, completa: false }],
      efectos_2h: [{ etiqueta: "R3", temprana: "9:30 a. m.", tarde: "8:00 p. m.", pct_temprana: 1.33, pct_tarde: 1.1,
                     dif: -0.23, li: -0.5, ls: 0.04, relativo: -17, p: 0.09, p_holm: null, dmd: null, completa: true }],
      franjas: [], franjas_publico: [], rendimiento: [],
    },
  });
}

function conMedicion(m: EstadoMedicion | null, r: ResultadosMedicion | null = null) {
  useMedicionStore.setState({ estado: m, carga: m ? "lista" : "cargando", resultados: r, error: "", errorResultados: "" });
}

describe("Quién respondió", () => {
  it("sin campañas, un vacío dentro de su tarjeta que dice la causa y adónde ir", () => {
    const html = pintar(<QuienRespondio />, estado(0));
    expect(html).toContain("data-estado-vacio");
    expect(texto(html)).toContain("El estudio no tiene campañas de correo en Mailchimp");
    expect(texto(html)).toContain("Ir a Campañas");
    expect(html).not.toContain("Actualizar todas las campañas");
  });

  it("campañas sin contactos: lo dice y lleva a importar la lista en Contactos", () => {
    const e = estado(2);
    const sin = { ...e, campanas: e.campanas.map((c) => ({ ...c, contactos: false })) };
    const html = pintar(<QuienRespondio />, sin);
    expect(texto(html)).toContain("Ninguna campaña tiene contactos");
    expect(html).toContain("seccion=preparacion&amp;pestana=contactos");
    expect(texto(html)).toContain("Importar la lista");
  });

  it.each([1, 5, 20])("con %i campañas declara su superficie y mantiene el marco", (n) => {
    const html = pintar(<QuienRespondio />, estado(n));
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/respondieron/acciones"');
    expect(html).toContain('data-qa-geometry-contract="equal"');
    expect(html).toContain("Actualizar todas las campañas");
    expect(html).toContain("Archivar en Mailchimp a quienes respondieron");
    expect(html).toContain("Actualizar antes de cada envío programado");
    expect(html).toContain('role="switch"');
  });

  it("dice las cifras con su base y distingue sin leer de cero", () => {
    const t = texto(pintar(<QuienRespondio />, estado(3)));
    expect(t).toContain("800 (40.4 %)");
    expect(t).toContain("Sin leer");
    expect(t).toContain("Falta la encuesta");
  });

  it("mientras lee, una carga y no un vacío", () => {
    expect(texto(pintar(<QuienRespondio />, null))).toContain("Leyendo las campañas del estudio");
  });
});

describe("Prueba de horarios", () => {
  it("muestra los seis pasos en orden con su estado", () => {
    const html = pintar(<PruebaDeHorarios />, estado(2));
    const t = texto(html);
    const orden = ["Públicos y horario de oficina", "Asignación al azar de los grupos", "Etiquetas en Mailchimp", "Plan de recordatorios", "Borradores por grupo", "Resultados"]
      .map((p) => t.indexOf(p));
    expect(orden.every((i) => i >= 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/horarios/pasos"');
    // Asignados y sin etiquetas: el siguiente paso es el 3.
    expect(html).toMatch(/rec-seg-paso is-sigue is-abierto"[^>]*aria-labelledby="rec-seg-paso-etiquetas"/);
    // Hechos plegados a su resumen, con "Cambiar"; el que sigue, abierto; pendientes con lo que falta.
    expect(t).toContain("Asignados el 11 nov con la semilla 20261111: 2,970 personas, 50/50");
    expect(t).not.toContain("Volver a asignar");
    expect(t).toContain("Cambiar");
    expect(t).toContain("Poner las etiquetas en Mailchimp");
    expect(t).toContain("Falta la hora de cada grupo en cada recordatorio.");
    expect(t).not.toContain("Proponer plan cruzado");
  });

  it("un paso plegado se abre a pedido, sin cambiar la dirección", () => {
    useSeguimientoStore.setState({ pasosAbiertos: { asignacion: true, plan: true, borradores: true } });
    const e = estado(2);
    useSeguimientoStore.setState({ estado: e, carga: "lista", opciones: OPCIONES });
    const html = renderToStaticMarkup(<MemoryRouter><PruebaDeHorarios /></MemoryRouter>);
    const t = texto(html);
    expect(t).toContain("Volver a asignar");
    expect(t).toContain("Proponer plan cruzado");
    expect(t).toContain("Recordatorio 2, Público 1: falta la hora de un grupo.");
    expect(html).toContain('aria-label="Abrir en Mailchimp"');
    expect(t).toContain("Borrador creado");
    expect(t).toContain("Sin borrador");
    expect(t).toContain("Leer envíos de Mailchimp");
    expect(t).toContain("La app no envía: revisa, programa y envía en Mailchimp.");
    expect(html).toMatch(/aria-expanded="true"[^>]*>Cerrar/);
  });

  it("con resultados de la medición, el paso 6 se abre con campañas por recordatorio y una tarjeta por recordatorio", () => {
    conMedicion(medicion(4), resultados(1));
    const html = pintar(<PruebaDeHorarios />, estado(2));
    const t = texto(html);
    expect(t).toContain("Informe de pruebas (PDF)");
    expect(t).toContain("Campañas por recordatorio");
    expect(t).toContain("Tomar del plan");
    expect(t).toContain("Agregar recordatorio");
    expect(t).toContain("Grupos cruzados");
    expect(html).toContain('value="R3"');
    expect(html).toContain('value="Noche"');
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/horarios/recordatorios"');
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/horarios/brazos" data-qa-geometry-contract="equal"');
    // La tarjeta: 24 horas en grande con su base, 2 horas secundaria, la diferencia a favor de la hora mayor,
    // su intervalo, p y p ajustado; sin rótulos verbales.
    expect(t).toContain("R3, lunes 16 de noviembre");
    expect(t).toContain("9:30 a. m. frente a 8:00 p. m., lunes");
    expect(t).toContain("Todavía no pasan 24 horas desde el envío.");
    expect(html).toMatch(/rec-seg-veredicto is-tendencia is-grande">Mayor tasa por ahora: 9:30 a\. m\./);
    expect(t).toContain("4.44 %");
    expect(t).toContain("400 de 9,000 a 24 horas");
    expect(t).toContain("A 2 horas: 1.33 % (120 de 9,000)");
    expect(t).toContain("Noche");
    expect(t).toContain("1.13 puntos");
    expect(t).toContain("a favor de 9:30 a. m. (tasa 34 % mayor)");
    expect(t).toContain("IC 95 %: +0.60 a +1.70; p < 0.001; p ajustado < 0.001; diferencia mínima detectable: 0.50 puntos.");
    expect(t).toContain("A 2 horas: 0.23 puntos a favor de 9:30 a. m.; p = 0.090.");
    expect(t).not.toMatch(/Gana|Va ganando|Sin diferencia clara|Razón de odds/);
    expect(html).toContain("<summary>Por público (2)</summary>");
    expect(t).toContain("Fuera de la comparación: Administrativos (solo recibió en el brazo Noche).");
    expect(t).toContain("Personas que no cuentan: 3 en los dos brazos, 12 ya habían completado.");
  });

  it("el paso de asignación ofrece importar una asignación hecha fuera", () => {
    useSeguimientoStore.setState({ pasosAbiertos: { asignacion: true } });
    conMedicion(medicion(0));
    const t = texto(pintar(<PruebaDeHorarios />, estado(2)));
    expect(t).toContain("Importar asignación");
  });

  it("sin campañas, el primer paso lo dice con su causa y adónde ir", () => {
    const html = pintar(<PruebaDeHorarios />, estado(0));
    const t = texto(html);
    expect(html).toContain("data-estado-vacio");
    expect(t).toContain("La prueba no tiene públicos");
    expect(t).toContain("Ir a Campañas");
    expect(t).toContain("Aparecen cuando sale el primer recordatorio.");
  });

  it("el remitente recordado de otro estudio no se aplica solo y el plan muestra cuál se usará", () => {
    const guardado = JSON.stringify({ from_name: "Otro cliente", reply_to: "otro@ejemplo.org", estudio_id: "x", estudio: "Otro estudio" });
    vi.stubGlobal("localStorage", { getItem: (k: string) => (k === "pulso.correos.mailchimp.remitente" ? guardado : null), setItem: () => undefined });
    useSeguimientoStore.setState({ pasosAbiertos: { plan: true, borradores: true } });
    useSeguimientoStore.setState({ estado: estado(2), carga: "lista", opciones: OPCIONES });
    const html = renderToStaticMarkup(<MemoryRouter><PruebaDeHorarios /></MemoryRouter>);
    vi.unstubAllGlobals();
    expect(html).not.toContain('value="Otro cliente"');
    expect(texto(html)).toContain("Remitente de los borradores: sin definir");
  });

  it("un plan sin recordatorios lleva a Envíos", () => {
    useSeguimientoStore.setState({ pasosAbiertos: { plan: true } });
    const e = estado(1, { rondas: [], plan: [], avisos: [] });
    useSeguimientoStore.setState({ estado: e, carga: "lista", opciones: OPCIONES });
    const html = renderToStaticMarkup(<MemoryRouter><PruebaDeHorarios /></MemoryRouter>);
    expect(texto(html)).toContain("El plan no tiene recordatorios");
    expect(html).toMatch(/href="\/material-campo\?modo=correo&amp;campana=correo\.c1&amp;seccion=preparacion&amp;pestana=editor&amp;panel=correo-envios"/);
  });
});

describe("Correo personal", () => {
  it.each([1, 3, 20])("con %i campañas se marca opcional y declara sus pares", (n) => {
    const html = pintar(<CorreoPersonal />, estado(n));
    const t = texto(html);
    expect(t).toContain("Opcional");
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/correo-personal/acciones"');
    expect(t).toContain("Cargar en Mailchimp");
    expect(t).toContain("Los correos que Mailchimp rechaza no se reintentan.");
    expect(t).toContain("Resultado");
    if (n === 3) expect(t).toContain("Sin columnas con correos");
  });

  it("sin campañas, un vacío con su causa; sin columnas con correos, lleva a importar la lista", () => {
    expect(texto(pintar(<CorreoPersonal />, estado(0)))).toContain("El estudio no tiene campañas de correo en Mailchimp");
    const sinColumnas = estado(1, {}, { campanas: [{ campaign_id: "c1", publico: "Público 1", columna: "", candidatas: [] }] });
    const html = pintar(<CorreoPersonal />, sinColumnas);
    expect(texto(html)).toContain("Ninguna lista trae una columna con correos personales");
    expect(html).toContain("pestana=contactos");
    expect(texto(html)).toContain("Importar la lista");
  });

  it("80 % por defecto, sin la medición todavía no hay resultado", () => {
    const html = pintar(<CorreoPersonal />, estado(1));
    expect(html).toContain('value="80"');
    expect(texto(html)).toContain("Asigna primero al azar.");
    expect(texto(html)).not.toContain("Primer envío al correo personal");
  });

  it("el resultado de la prueba de canal: 80 contra 20 con su base, por público y por dónde entraron", () => {
    conMedicion(medicion(3), resultados(1));
    const html = pintar(<CorreoPersonal />, estado(1));
    const t = texto(html);
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/correo-personal/resultado"');
    expect(t).toContain("Primer envío al correo personal");
    expect(t).toContain("Campañas cuyos clics cuentan");
    expect(t).toContain("12.0 %");
    expect(t).toContain("96 de 800");
    expect(t).toContain("16 de 200");
    expect(t).toContain("+4.00 puntos");
    expect(t).toContain("Correo personal menos control: IC 95 %: +0.10 a +0.90; p = 0.030.");
    expect(t).not.toContain("Razón de odds");
    expect(t).toContain("Por público (2)");
    expect(t).toContain("Por dónde entraron las completas del grupo con correo personal");
    expect(t).toContain("Correo institucional: 50 (52.1 %)");
    expect(t).toContain("Sin clic: 6 (6.20 %)");
    expect(t).toContain("Informe de pruebas (PDF)");
    expect(t).toContain("Importar asignación");
    expect(html).toContain('aria-pressed="false"');
  });

  it("sin brazos de canal, el resultado lo dice con su causa", () => {
    const r = { ...resultados(1), canal: { hay: false as const, motivo: "Ninguna persona tiene brazo de la prueba de canal." } };
    conMedicion(medicion(3), r);
    const t = texto(pintar(<CorreoPersonal />, estado(1)));
    expect(t).toContain("Todavía no hay prueba de canal que medir");
    expect(t).toContain("Ninguna persona tiene brazo de la prueba de canal.");
  });
});

describe("Flujo de respuesta", () => {
  it("sin audiencia, el vacío dice la causa y lleva a Entrega, Audiencia", () => {
    conMedicion(medicion(0));
    const html = pintar(<FlujoDeRespuesta />, estado(0));
    const t = texto(html);
    expect(t).toContain("Falta la audiencia de Mailchimp");
    expect(t).toContain("Se elige en Salida a campo, Envío por Mailchimp, paso Audiencia.");
    // Sin campañas de correo no hay a qué Entrega llevar; ya no apunta a Quién respondió.
    expect(html).not.toContain("pestana=respondieron");
    expect(t).toContain("Todavía no hay series");
    expect(t).toContain("Todavía no hay resultados");
    for (const g of ["campanas", "series", "resultados"]) {
      expect(html).toContain(`data-qa-geometry-group="material-campo/correo/seguimiento/flujo/${g}"`);
    }
    // El vacío vive dentro de su caja (C3).
    expect(html.match(/data-qa-geometry-capacity="owned"/g)?.length).toBe(3);
    // Sin audiencia no se puede leer; sin campañas elegidas no se agrupa.
    expect(html).toMatch(/disabled=""[^>]*title="Falta la audiencia de Mailchimp: se elige en Salida a campo, Envío por Mailchimp, paso Audiencia\."|title="Falta la audiencia de Mailchimp: se elige en Salida a campo, Envío por Mailchimp, paso Audiencia\."[^>]*disabled=""/);
  });

  it("con audiencia y sin catálogo, pide leer las campañas de Mailchimp", () => {
    conMedicion(medicion(0));
    const t = texto(pintar(<FlujoDeRespuesta />, estado(2)));
    expect(t).toContain("Todavía no se leen las campañas");
    expect(t).toContain('Lee las campañas de Mailchimp con "Leer envíos y completas".');
    expect(t).toContain("Todavía no se lee Mailchimp.");
  });

  it("mientras lee, una carga y no un vacío", () => {
    conMedicion(null);
    expect(texto(pintar(<FlujoDeRespuesta />, estado(2)))).toContain("Leyendo la medición de envíos");
  });

  it("sin Mailchimp conectado, un solo vacío con la causa y Abrir Cuentas conectadas (auditoría M13)", () => {
    conMedicion(medicion(0));
    useSeguimientoStore.setState({ estado: estado(2), carga: "lista", opciones: SIN_MAILCHIMP, error: "", errorOpciones: "" });
    const html = renderToStaticMarkup(<MemoryRouter><FlujoDeRespuesta /></MemoryRouter>);
    const t = texto(html);
    expect(t).toContain("Falta conectar Mailchimp");
    expect(t).toContain("Abrir Cuentas conectadas");
    expect(t).not.toContain("Todavía no hay series");
    expect(html.match(/data-qa-geometry-capacity="owned"/g)?.length).toBe(1);
  });

  it("sin campañas de correo, la cabecera no pone el aviso de conexión sobre el vacío (pasada 3)", () => {
    useSeguimientoStore.setState({ estado: estado(0), carga: "lista", opciones: SIN_MAILCHIMP, error: "", errorOpciones: "" });
    const t = texto(renderToStaticMarkup(<MemoryRouter><CabeceraDeSeguimiento pestana="respondieron" titulo="T" icono={Clock} /></MemoryRouter>));
    expect(t).not.toContain("Falta conectar Mailchimp");
    useSeguimientoStore.setState({ estado: estado(2) });
    const con = texto(renderToStaticMarkup(<MemoryRouter><CabeceraDeSeguimiento pestana="respondieron" titulo="T" icono={Clock} /></MemoryRouter>));
    expect(con).toContain("Falta conectar Mailchimp");
  });

  it.each([1, 12])("con %i campañas: la tabla con su Switch, las diez más recientes y lo leído", (n) => {
    conMedicion(medicion(n), resultados(1));
    useMedicionStore.setState({ elegidas: ["mc1"] });
    const html = pintar(<FlujoDeRespuesta />, estado(2));
    const t = texto(html);
    expect(t).toContain("Campañas enviadas");
    expect(t).toContain("Leer envíos y completas");
    expect(t).toContain("Destinatarios leídos");
    if (n > 3) expect(t).toContain("Sin leer");
    expect(html).toContain('aria-label="Elegir R1 Egresados ');
    expect(html.match(/role="switch"/g)?.length).toBe(Math.min(n, 10));
    expect(t).toContain(`1 elegida de ${n}.`);
    if (n > 10) expect(t).toContain("Ver todas (12)");
    else expect(t).not.toContain("Ver todas");
    expect(t).toContain("Ajustes de la lectura");
    expect(t).toContain("Informe de pruebas (PDF)");
    expect(t).toContain("Por dirección");
    expect(t).toContain("Por hora de envío");
    expect(t).toContain("Nueva serie con las campañas elegidas");
    expect(html).toContain('value="Institucional"');
  });

  it("los resultados por serie: tasas a 24 y 2 horas con su base, mediana, clic, curvas y horas del día", () => {
    conMedicion(medicion(4), resultados(2));
    const html = pintar(<FlujoDeRespuesta />, estado(2));
    const t = texto(html);
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/flujo/resultados/series" data-qa-geometry-contract="equal"');
    expect(html.match(/class="rec-med-serie"/g)?.length).toBe(2);
    expect(t).toContain("18,648 destinatarios en 2 envíos (9:30 a. m.)");
    expect(t).toContain("A 24 horas 4.20 % 784 de 18,648");
    expect(t).toContain("A 2 horas 1.40 % 261 de 18,648");
    expect(t).toContain("Mediana hasta completar 3.5 h 784 completas");
    expect(t).toContain("Con clic 3.75 % 700 de 18,648");
    expect(t).toContain("Corte: miércoles 18 de noviembre, 10:00 a. m.");
    expect(t).toContain("Completas acumuladas desde el envío");
    expect(html.match(/class="rec-med-curva"/g)?.length).toBe(2);
    expect(t).toContain("Completas por hora del día");
    expect(html).toContain("más a las 9 h (120)");
    expect(t).toContain("Comparación descriptiva");
    expect(t).toContain(AVISO_DESCRIPTIVO);
    // Como en el informe PDF: diferencia y valor p, sin razón de odds.
    expect(t).toContain("Institucional frente a Serie 2 +0.54 puntos p = 0.03");
    expect(t).not.toContain("Razón de odds");
    // La paleta de las series sale de los tokens de datos.
    expect(html).toContain("var(--pulso-data-brazo-a)");
    expect(html).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it("con una sola serie no hay comparación", () => {
    conMedicion(medicion(4), resultados(1));
    const t = texto(pintar(<FlujoDeRespuesta />, estado(2)));
    expect(t).not.toContain("Comparación descriptiva");
  });

  it("los ajustes de la lectura se abren a pedido con corte, encuestas y variable", () => {
    conMedicion(medicion(4, { encuestas: ["512345678", "512345679"] }));
    // Se abren por la dirección: `?panel=ajustes-lectura` es enlazable.
    useSeguimientoStore.setState({ estado: estado(2), carga: "lista", opciones: OPCIONES, error: "", errorOpciones: "" });
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/material-campo?modo=correo&seccion=seguimiento&pestana=flujo&panel=ajustes-lectura"]}>
        <FlujoDeRespuesta />
      </MemoryRouter>,
    );
    const t = texto(html);
    expect(html).toMatch(/aria-expanded="true"[^>]*>.*Ajustes de la lectura/);
    expect(t).toContain("Corte");
    expect(t).toContain("Vacío: ahora.");
    expect(html).toContain('value="512345678, 512345679"');
    expect(t).toContain("Variable del enlace");
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/flujo/ajustes"');
    expect(html).toContain('data-pulso-panel="ajustes-lectura"');
    // Sin el panel en la dirección, plegados.
    expect(texto(pintar(<FlujoDeRespuesta />, estado(2)))).not.toContain("Variable del enlace");
  });
});

describe("la sección entera", () => {
  it("publica su readiness, el rail de cuatro pestañas y el correo personal como opcional", () => {
    const html = pintar(<SeguimientoShell pestana="horarios" />, estado(1));
    expect(html).toContain('data-audit-ready="material-campo/correo/seguimiento/horarios"');
    expect(html).toContain('data-qa-geometry-group="material-campo/correo/seguimiento/horarios"');
    // El rail es de íconos: el nombre de cada pestaña va en su nombre accesible.
    expect(html).toMatch(/role="tab"[^>]*aria-label="Quién respondió/);
    expect(html.match(/role="tab"/g)?.length).toBe(4);
    // Flujo de respuesta va antes de la prueba de horarios.
    expect(html.indexOf('aria-label="Flujo de respuesta')).toBeLessThan(html.indexOf('aria-label="Prueba de horarios'));
    // El correo personal va en el grupo "Opcional" del rail, sin texto de relleno.
    expect(html).toMatch(/data-rail-grupo="Opcional"[^]*aria-label="Correo personal"/);
    expect(html).toContain('aria-selected="true"');
    expect(texto(html)).toContain("Seguimiento");
  });

  it.each(["respondieron", "flujo", "horarios", "correo-personal"] as const)("%s: título visible y cuatro cifras pares", (pestana) => {
    conMedicion(medicion(5), resultados(2));
    const html = pintar(<SeguimientoShell pestana={pestana} />, estado(5));
    expect(html).toMatch(/<h2>[^<]+<\/h2>/);
    expect(html).toContain(`data-qa-geometry-group="material-campo/correo/seguimiento/${pestana}/cifras" data-qa-geometry-contract="equal"`);
    expect(html.match(/class="pulso-cifra-tarjeta"/g)?.length).toBe(4);
  });

  it("las cifras dicen su base: respondieron sobre quienes tienen enlace en las campañas leídas", () => {
    const t = texto(pintar(<SeguimientoShell pestana="respondieron" />, estado(3)));
    // c2 y c3 leídas: 800 + 1,200 = 2,000 respondieron de 1,980 + 2,970 = 4,950 con enlace.
    expect(t).toContain("2,000 de 4,950");
    expect(t).toContain("en 2 de 3 campañas leídas");
  });

  it("Flujo de respuesta espera también la medición para declararse lista", () => {
    conMedicion(null);
    const sin = pintar(<SeguimientoShell pestana="flujo" />, estado(1));
    expect(sin).not.toContain('data-audit-ready="material-campo/correo/seguimiento/flujo"');
    conMedicion(medicion(2));
    const con = pintar(<SeguimientoShell pestana="flujo" />, estado(1));
    expect(con).toContain('data-audit-ready="material-campo/correo/seguimiento/flujo"');
  });

  it("abierto desde la lista: miga Campañas / Seguimiento de correos, sin las etapas de una campaña (ADR 0161)", () => {
    const t = texto(pintar(<SeguimientoShell pestana="respondieron" />, estado(1)));
    expect(t).toContain("Seguimiento de correos");
    expect(t).not.toContain("Correos del estudio");
    const html = pintar(<SeguimientoShell pestana="respondieron" />, estado(1));
    expect(html).not.toContain('aria-label="Etapas de la campaña de correo"');
    expect(html).not.toContain("seccion=preparacion");
  });

  it("sin el estado todavía, no se declara lista", () => {
    const html = pintar(<SeguimientoShell pestana="respondieron" />, null);
    expect(html).not.toContain('data-audit-ready="material-campo/correo/seguimiento/respondieron"');
  });
});

describe("sin jerga en pantalla", () => {
  const archivos = fs.readdirSync(aqui).filter((f) => /\.tsx$/.test(f) && !f.includes(".test."));
  it("el guardián encuentra los archivos que vigila", () => {
    expect(archivos.length).toBeGreaterThan(6);
  });
  it.each(archivos)("%s", (archivo) => {
    const fuente = fs.readFileSync(path.join(aqui, archivo), "utf8");
    expect(jergaVisibleEn(fuente, ["token", "payload", "endpoint", "backend", "job", "sorteo aleatorio", "cmh", "sorteo"])).toEqual([]);
  });
});

describe("cabecera con una asignación importada", () => {
  const importada = { personas_importadas: 45120, personas_en_prueba: 44800, brazo_personal: 9074, brazo_control: 2269 };
  // Sin nada asignado en la app: ni asignación de grupos ni brazos de correo personal.
  const sinAsignarEnApp = (): EstadoSeguimiento => {
    const e = estado(3, { sorteado_en: "" });
    return { ...e, campanas: e.campanas.map((c) => ({ ...c, segundo_correo: { ...c.segundo_correo, personal: 0, control: 0, cargados: 0, rechazados: 0 } })) };
  };
  const cabecera = (pestana: "horarios" | "correo-personal") =>
    texto(pintar(<CabeceraDeSeguimiento pestana={pestana} titulo="T" icono={Clock} />, sinAsignarEnApp()));

  it("Prueba de horarios cuenta a quienes la asignación importada deja en la prueba", () => {
    conMedicion(medicion(3, { resumen: { ...importada, campanas_leidas: 3, completas: 784, referidas: 3, por_leer: 0 } }));
    const t = cabecera("horarios");
    expect(t).toContain("44,800");
    expect(t).toContain("asignación importada");
    expect(t).not.toContain("Sin asignar");
  });

  it("Correo personal muestra los brazos importados y no inventa una carga pendiente", () => {
    conMedicion(medicion(3, { resumen: { ...importada, campanas_leidas: 3, completas: 784, referidas: 3, por_leer: 0 } }));
    const t = cabecera("correo-personal");
    expect(t).toContain("9,074");
    expect(t).toContain("2,269");
    expect(t).not.toContain("de 9,074");
  });

  it("sin asignación en la app ni importada, sigue diciendo Sin asignar", () => {
    conMedicion(medicion(3));
    expect(cabecera("horarios")).toContain("Sin asignar");
  });
});
