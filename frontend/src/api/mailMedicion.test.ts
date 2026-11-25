import { afterEach, describe, expect, it, vi } from "vitest";

import {
  apiGuardarMedicion,
  apiImportarAsignacion,
  apiInformeDeMedicion,
  apiLeerMedicion,
  apiMedicion,
  apiRecordatoriosDesdePlan,
  apiResultadosMedicion,
  apiSeriesRapidas,
  normalizeAnalisis,
  normalizeCanal,
  normalizeEstadoMedicion,
  normalizeImportacion,
  normalizeResultadoDeLectura,
  normalizeResultadosMedicion,
} from "./mailMedicion";

// Payloads con la forma del contrato congelado (contrato-medicion-envios.md) y
// las mañas de jsonlite: vectores de largo uno como escalares, `{}` por lista
// vacía y `NA` como `null` o "NA".
const ESTADO = {
  ok: true,
  catalogo: [
    { id: "mc2", titulo: "R3 Egresados tarde", enviado: "2026-11-17T01:00:00Z", fecha: "lunes 16 de noviembre", hora: "8:00 p. m.", enviados: 9074, leida: true, destinatarios: 9050, clics: 412, ronda: "R3" },
    { id: "mc1", titulo: "R3 Egresados mañana", enviado: "2026-11-16T14:30:00Z", fecha: "lunes 16 de noviembre", hora: "9:30 a. m.", enviados: "NA", leida: false, destinatarios: 0, clics: 0, ronda: null },
    { id: "", titulo: "sin id" },
  ],
  series: { id: "s1", nombre: "Institucional", campanas: "mc1", via: "institucional", publico: "" },
  recordatorios: [{ ronda: 3, etiqueta: "R3", brazos: [{ nombre: "9:30 a. m.", campanas: ["mc1"] }, { nombre: "", campanas: {} }], cruce: false }],
  canal: { desde: "2026-11-13T07:30", campanas: {} },
  encuestas: "512345678",
  variable: "token",
  dominios: {},
  corte: "",
  leido_en: "2026-11-18T10:00:00Z",
  importado: {},
  resumen: { personas_importadas: 0, personas_en_prueba: 0, brazo_personal: 0, brazo_control: 0, campanas_leidas: 1, completas: 784, referidas: 2, por_leer: 1 },
};

const RESULTADOS = {
  ok: true,
  corte: "2026-11-18T15:00:00Z",
  corte_txt: "miércoles 18 de noviembre, 10:00 a. m.",
  recordatorios: [{
    ronda: 3, etiqueta: "R3", comparable: true, brazoA: "9:30 a. m.", brazoB: "8:00 p. m.", horaA: "9:30 a. m.", horaB: "8:00 p. m.",
    fecha: "lunes 16 de noviembre", dia: "lunes",
    ventanas: {
      h2: { horas: 2, completa: true, total: { nA: 9000, xA: 120, pctA: 1.33, nB: 9050, xB: 80, pctB: 0.88, dif_pp: 0.45, dif_li: 0.1, dif_ls: 0.8, veredicto: "A", pocos_casos: false }, publicos: [], metodo: "fisher", metodo_txt: "prueba exacta de Fisher", or: 1.51, or_li: 1.1, or_ls: 2, or_favor: "9:30 a. m.", p: 0.004, p_txt: "p = 0.004", ganador: "9:30 a. m." },
      h24: { horas: 24, completa: false, total: { nA: 9000, xA: 400, pctA: 4.44, nB: 9050, xB: 384, pctB: 4.24, dif_pp: 0.2, dif_li: -0.4, dif_ls: 0.8, veredicto: "empate", pocos_casos: false }, publicos: { publico: "Egresados", nA: 9000, xA: 400, pctA: 4.44, nB: 9050, xB: 384, pctB: 4.24, dif_pp: 0.2, veredicto: "empate" }, metodo: "cmh", metodo_txt: "Cochran-Mantel-Haenszel por público", or: "NA", or_favor: "", p: null, p_txt: "p = 0.52", ganador: "" },
    },
    curva: [{ horas: 0, pctA: 0, pctB: 0 }],
    excluidos: {},
    campanas: [[{ id: "mc1", titulo: "R3 Egresados mañana", hora: "9:30 a. m.", destinatarios: 9000 }], { id: "mc2", titulo: "R3 Egresados tarde", hora: "8:00 p. m.", destinatarios: 9050 }],
    descartados: { en_ambos: 3, fuera_de_la_prueba: 0, completas_previas: 12 },
    horas_alcanzadas: 18.5,
    cruce: false,
  }],
  series: [{
    id: "s1", nombre: "Institucional", campanas: "mc1", envios: 1, via: "institucional", publico: "",
    n: 9000, k: 400, pct: 4.44, k2: 120, pct2: 1.33, k24: 400, pct24: 4.44, con_clic: 350, pct_clic: 3.89, sin_clic: 50,
    mediana_h: 3.5, en_2h_de_las_completas: 30,
    curva: [{ horas: 2, pct: 1.33 }, { horas: 0, pct: 0 }],
    hora_del_dia: [0, 0, 1], dia_semana: [1, 2, 3, 4, 5, 6, 7], horas_envio: "9:30 a. m.",
  }, { id: "", nombre: "sin id" }],
  comparaciones: {},
  canal: { hay: false, motivo: "Falta la fecha del primer envío al correo personal." },
  hora_del_dia: { total: 400, por_hora: [1, 2], laborables: [], fin_de_semana: {}, horas_de_envio: 9.5 },
  atribucion: { completas: 400, por_clic: 350, sin_clic: 50, sin_envio: 0 },
  dominios: "pucp.edu.pe",
  conclusiones: ["A las 2 horas ganaron las 9:30 a. m.", "NA"],
};

describe("normalizadores", () => {
  it("el estado: catálogo sin filas sin id, listas de R de un elemento y NA como ausente", () => {
    const e = normalizeEstadoMedicion(ESTADO);
    expect(e.catalogo.map((c) => c.id)).toEqual(["mc2", "mc1"]);
    expect(e.catalogo[0]).toMatchObject({ enviados: 9074, leida: true, destinatarios: 9050, ronda: "R3" });
    expect(e.catalogo[1]).toMatchObject({ enviados: null, leida: false, ronda: null });
    expect(e.series).toEqual([{ id: "s1", nombre: "Institucional", campanas: ["mc1"], via: "institucional", publico: "" }]);
    expect(e.recordatorios[0].brazos).toEqual([{ nombre: "9:30 a. m.", campanas: ["mc1"] }, { nombre: "", campanas: [] }]);
    expect(e.canal).toEqual({ desde: "2026-11-13T07:30", campanas: [] });
    expect(e.encuestas).toEqual(["512345678"]);
    expect(e.dominios).toEqual([]);
    expect(e.importado).toBeNull();
    expect(e.resumen.por_leer).toBe(1);
  });

  it("un estado vacío o roto no revienta", () => {
    const e = normalizeEstadoMedicion(null);
    expect(e.catalogo).toEqual([]);
    expect(e.recordatorios).toEqual([]);
    expect(e.resumen).toEqual({ personas_importadas: 0, personas_en_prueba: 0, brazo_personal: 0, brazo_control: 0, campanas_leidas: 0, completas: 0, referidas: 0, por_leer: 0 });
    // Un recordatorio con un solo brazo queda con dos, el segundo vacío.
    const r = normalizeEstadoMedicion({ recordatorios: { ronda: "NA", etiqueta: "R1", brazos: { nombre: "A", campanas: "x" } } }).recordatorios[0];
    expect(r.ronda).toBeNull();
    expect(r.brazos[1]).toEqual({ nombre: "", campanas: [] });
  });

  it("los resultados: ventanas, filas por público de un elemento, curvas ordenadas y vectores de largo fijo", () => {
    const r = normalizeResultadosMedicion(RESULTADOS);
    const rec = r.recordatorios[0];
    expect(rec.ventanas.h24.completa).toBe(false);
    expect(rec.ventanas.h24.or).toBeNull();
    expect(rec.ventanas.h24.publicos).toHaveLength(1);
    expect(rec.ventanas.h24.metodo).toBe("cmh");
    expect(rec.ventanas.h2).toMatchObject({ or: 1.51, or_favor: "9:30 a. m.", ganador: "9:30 a. m.", p_txt: "p = 0.004" });
    expect(rec.campanas[1]).toEqual([{ id: "mc2", titulo: "R3 Egresados tarde", hora: "8:00 p. m.", destinatarios: 9050 }]);
    expect(rec.descartados).toEqual({ en_ambos: 3, fuera_de_la_prueba: 0, completas_previas: 12 });
    expect(r.series).toHaveLength(1);
    expect(r.series[0].curva.map((p) => p.horas)).toEqual([0, 2]);
    expect(r.series[0].hora_del_dia).toHaveLength(24);
    expect(r.series[0].hora_del_dia[2]).toBe(1);
    expect(r.series[0].horas_envio).toEqual(["9:30 a. m."]);
    expect(r.comparaciones).toEqual([]);
    expect(r.hora_del_dia.fin_de_semana).toHaveLength(24);
    expect(r.hora_del_dia.horas_de_envio).toEqual([9.5]);
    expect(r.dominios).toEqual(["pucp.edu.pe"]);
    expect(r.conclusiones).toEqual(["A las 2 horas ganaron las 9:30 a. m."]);
    expect(r.canal).toEqual({ hay: false, motivo: "Falta la fecha del primer envío al correo personal." });
  });

  it("la prueba de canal con datos: total, públicos y por dónde entraron", () => {
    const c = normalizeCanal({
      hay: true, desde: "2026-11-13T12:30:00Z", desde_txt: "viernes 13 de noviembre, 7:30 a. m.", dias: 4.5,
      total: { nA: 800, xA: 96, pctA: 12, nB: 200, xB: 16, pctB: 8, dif_pp: 4, veredicto: "A" },
      publicos: [{ publico: "Egresados", nA: 800, xA: 96, nB: 200, xB: 16, veredicto: "A" }],
      metodo: "cmh", metodo_txt: "Cochran-Mantel-Haenszel por público", or: 1.57, or_favor: "Correo personal", p: 0.03, p_txt: "p = 0.03",
      via_personal: { institucional: 50, personal: 40, sin_clic: 6, total: 96, pct_institucional: 52.1, pct_personal: 41.7, pct_sin_clic: 6.2 },
      via_control: {},
      completas_previas: 5,
    });
    expect(c.hay).toBe(true);
    if (!c.hay) return;
    expect(c.total).toMatchObject({ pctA: 12, pctB: 8, veredicto: "A" });
    expect(c.publicos[0].pctA).toBeNull();
    expect(c.via_personal.personal).toBe(40);
    expect(c.via_control).toMatchObject({ total: 0, pct_personal: 0 });
  });

  it("la importación: públicos ordenados de mayor a menor, sin vacíos", () => {
    const r = normalizeImportacion({ ok: true, filas: 120, duplicados: 2, columnas: { token: "id" }, publicos: { Egresados: 80, Docentes: 40, "": 3, Otros: 0 }, en_prueba: 100, brazo_personal: 64, brazo_control: 16 });
    expect(r.publicos).toEqual([{ publico: "Egresados", n: 80 }, { publico: "Docentes", n: 40 }]);
    expect(r.columnas.token).toBe("id");
    expect(r.columnas.brazo).toBe("");
    expect(normalizeResultadoDeLectura({ ok: true, campanas: 2, completas: 784, catalogo: 14, leido_en: "x" })).toEqual({ campanas: 2, completas: 784, catalogo: 14, leido_en: "x" });
  });
});

describe("llamadas", () => {
  afterEach(() => vi.unstubAllGlobals());

  function conRespuesta(cuerpo: unknown, status = 200) {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => (
      new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json" } })
    ));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("localStorage", { getItem: vi.fn(() => "sid-test"), setItem: vi.fn(), removeItem: vi.fn() });
    return fetchMock;
  }
  const url = (f: ReturnType<typeof conRespuesta>) => String(f.mock.calls[0][0]);
  const init = (f: ReturnType<typeof conRespuesta>) => f.mock.calls[0][1] ?? {};

  it("cada operación va a su ruta, con su método y su cuerpo", async () => {
    let f = conRespuesta(ESTADO);
    expect((await apiMedicion()).catalogo).toHaveLength(2);
    expect(url(f)).toMatch(/\/api\/recopiladores\/mail-seguimiento\/medicion$/);

    f = conRespuesta(ESTADO);
    await apiGuardarMedicion({ corte: "", encuestas: ["1"] });
    expect(url(f)).toMatch(/\/medicion$/);
    expect(init(f).method).toBe("PUT");
    expect(JSON.parse(String(init(f).body))).toEqual({ corte: "", encuestas: ["1"] });

    f = conRespuesta(ESTADO);
    await apiRecordatoriosDesdePlan();
    expect(url(f)).toMatch(/\/medicion\/desde-plan$/);
    expect(init(f).method).toBe("POST");

    f = conRespuesta({ ok: true, job_id: "j1", campanas: 3, encuestas: 1 });
    expect(await apiLeerMedicion()).toMatchObject({ job_id: "j1", campanas: 3, encuestas: 1 });
    expect(url(f)).toMatch(/\/medicion\/leer$/);
    expect(JSON.parse(String(init(f).body))).toEqual({});

    f = conRespuesta(RESULTADOS);
    expect((await apiResultadosMedicion()).series).toHaveLength(1);
    expect(url(f)).toMatch(/\/medicion\/resultados$/);

    f = conRespuesta({ ok: true, series: { id: "via-institucional", nombre: "Institucional", campanas: ["mc1", "mc2"], via: "institucional" } });
    expect(await apiSeriesRapidas({ campanas: ["mc1", "mc2"], por: "via" })).toEqual([
      { id: "via-institucional", nombre: "Institucional", campanas: ["mc1", "mc2"], via: "institucional", publico: "" },
    ]);
    expect(JSON.parse(String(init(f).body))).toEqual({ campanas: ["mc1", "mc2"], por: "via" });

    f = conRespuesta({ ok: true, file_id: "f1", filename: "informe.pdf" });
    expect(await apiInformeDeMedicion()).toMatchObject({ file_id: "f1" });
    expect(url(f)).toMatch(/\/medicion\/informe$/);
    expect(init(f).method).toBe("POST");
  });

  it("importar sube el archivo en la parte `file` sin fijar el tipo de contenido", async () => {
    const f = conRespuesta({ ok: true, filas: 2, publicos: { Egresados: 2 }, en_prueba: 2 });
    const archivo = new File(["token,publico\na,Egresados\nb,Egresados\n"], "asignacion.csv", { type: "text/csv" });
    expect((await apiImportarAsignacion(archivo)).filas).toBe(2);
    expect(url(f)).toMatch(/\/medicion\/importar$/);
    const body = init(f).body;
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("file")).toBeInstanceOf(File);
    expect(((body as FormData).get("file") as File).name).toBe("asignacion.csv");
    expect(new Headers(init(f).headers).get("Content-Type")).toBeNull();
  });

  it("un error del backend llega con su código", async () => {
    conRespuesta({ error: { code: "E_MAIL_MEDICION_SIN_AUDIENCIA", message: "Elige la audiencia de Mailchimp en Quién respondió." } }, 409);
    await expect(apiLeerMedicion()).rejects.toMatchObject({ code: "E_MAIL_MEDICION_SIN_AUDIENCIA" });
  });
});

describe("normalizeAnalisis", () => {
  it("lee el análisis crudo del backend: escalares sueltos, null, NA y listas de recordatorios", () => {
    const a = normalizeAnalisis({
      efectos: [
        { etiqueta: ["R2"], temprana: "12:30 p. m.", tarde: "8:00 p. m.", pct_temprana: 2.04, pct_tarde: 2.57, dif: 0.53, li: 0.22, ls: 0.84,
          relativo: 26, p: 0.001, p_holm: 0.007, dmd: 0.45, completa: true },
        { etiqueta: "R9", temprana: "9:30 a. m.", tarde: "8:00 p. m.", dif: null, li: "NA", ls: null, p: null, p_holm: null, completa: false },
        { temprana: "sin etiqueta" },
      ],
      franjas: [{ franja_temprana: "mañana", franja_tarde: "noche", publico: "", recordatorios: ["R3", "R4"], dif: 0.08, li: -0.09, ls: 0.25, p: 0.37, p_holm: 0.73 }],
      franjas_publico: null,
      rendimiento: [{ etiqueta: "Invitación", fecha: "jueves 29 de octubre", destinatarios: 45120, completas_24: 1444, tasa_24: 3.2,
                      completa_24: true, atribuidas: 1766, parte_atribuidas: 23, cambio_relativo: "NA" }],
    });
    expect(a.efectos.map((e) => e.etiqueta)).toEqual(["R2", "R9"]);
    expect(a.efectos[0]).toMatchObject({ dif: 0.53, li: 0.22, ls: 0.84, p_holm: 0.007, completa: true });
    expect(a.efectos[1]).toMatchObject({ dif: null, li: null, p_holm: null, completa: false });
    expect(a.efectos_2h).toEqual([]);
    expect(a.franjas[0].recordatorios).toEqual(["R3", "R4"]);
    expect(a.franjas_publico).toEqual([]);
    expect(a.rendimiento[0]).toMatchObject({ etiqueta: "Invitación", tasa_24: 3.2, cambio_relativo: null });
  });

  it("sin análisis, listas vacías", () => {
    expect(normalizeAnalisis(undefined)).toEqual({ efectos: [], efectos_2h: [], franjas: [], franjas_publico: [], rendimiento: [] });
  });
});
