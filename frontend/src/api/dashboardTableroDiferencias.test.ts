import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ErrorDeDiferencias,
  ErrorDeRespuestaDeDiferencias,
  POR_TOTAL,
  apiTableroDiferencias,
  cuerpoDeDiferencias,
  normalizarRespuestaDeDiferencias,
} from "./dashboardTableroDiferencias";
import { ApiError, SESSION_KEY } from "./core";

const fetchMock = vi.hoisted(() => vi.fn<(input: string, init?: RequestInit) => Promise<Response>>());

vi.mock("./core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./core")>()),
  apiFetch: fetchMock,
  headers: (extra: Record<string, string> = {}) => extra,
}));

function responde(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

function pedido(i = 0): { url: string; init: RequestInit; cuerpo: Record<string, unknown> } {
  const [url, init = {}] = fetchMock.mock.calls[i];
  return { url, init, cuerpo: JSON.parse(String(init.body)) as Record<string, unknown> };
}

const almacen = new Map<string, string>();

beforeEach(() => {
  fetchMock.mockReset();
  almacen.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => almacen.get(k) ?? null,
    setItem: (k: string, v: string) => { almacen.set(k, v); },
    removeItem: (k: string) => { almacen.delete(k); },
  });
  localStorage.setItem(SESSION_KEY, "sid-prueba");
});
afterEach(() => vi.unstubAllGlobals());

// --- Ejemplos reales de la ruta (acnur_acg, contrato E3 sección 20.8), recortados ------------------------

const REGLA = {
  version: 1, prueba: "z", correccion: "bonferroni_fila", alfa: 0.05, umbral_puntos: 10, base_minima: 30,
  conglomerados_minimos: 8, fragiles: "contorno", conglomerado: null, estrato: null, tendencia: false,
  incluir_ns: false, max_letras: 6, origen: "propuesta",
};
const NOTA_MARCAS =
  "▲▼  Mayor o menor que el resto de los grupos: diferencia significativa y de al menos 10 puntos. △A  Frágil: igual, con p ajustado entre 0.01 y 0.05. Prueba z, p < 0.05 con corrección de Bonferroni.";
const SIN_PRUEBA = { resto: null, diferencia: null, p: null, p_ajustado: null, veredicto: null, direccion: null, marca: null, motivo: null, motivo_texto: null };

const EJEMPLO_POR = {
  ok: true, modo: "por", estado: "con_marcas", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo",
  otra: null, etiqueta_otra: null, por: "M5_district", etiqueta_por: "Distrito",
  corte: [{ variable: "E2_sex", codigo: "1" }], ponderado: false, proteccion: "aviso",
  total: { valor: 0.5094, base: 640, estado: "publicable" },
  grupos: [
    { codigo: "chorrillos", etiqueta: "Chorrillos", base: 108, valor: 0.4352, estado_celda: "publicable", resto: 0.5244, diferencia: -0.08925, p: 0.09072, p_ajustado: 0.5443, veredicto: "no_significativa", direccion: "menor", marca: null, motivo: null, motivo_texto: null },
    { codigo: "ate", etiqueta: "Ate (Vitarte)", base: 102, valor: 0.6667, estado_celda: "publicable", resto: 0.4796, diferencia: 0.1871, p: 0.0005285, p_ajustado: 0.003171, veredicto: "marcada", direccion: "mayor", marca: "▲", motivo: null, motivo_texto: null },
    { codigo: "sjm", etiqueta: "San Juan de Miraflores", base: 114, valor: 0.3947, estado_celda: "publicable", resto: 0.5342, diferencia: -0.1395, p: 0.006918, p_ajustado: 0.04151, veredicto: "fragil", direccion: "menor", marca: "▽", motivo: null, motivo_texto: null },
  ],
  partes: [], omitidos: [], regla: REGLA, nota: [NOTA_MARCAS], motivo: null, avisos: [], base_datos: "Monitoreo territorial",
};

const EJEMPLO_BASE_CHICA = {
  ok: true, modo: "por", estado: "ninguna", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo",
  otra: null, etiqueta_otra: null, por: "E2_sex", etiqueta_por: "Sexo", corte: [], ponderado: false, proteccion: "aviso",
  total: { valor: 0.5074, base: 1283, estado: "publicable" },
  grupos: [
    { codigo: "1", etiqueta: "Hombre", base: 640, valor: 0.5094, estado_celda: "publicable", resto: 0.5054, diferencia: 0.003932, p: 0.888, p_ajustado: 1, veredicto: "no_significativa", direccion: "mayor", marca: null, motivo: null, motivo_texto: null },
    { codigo: "3", etiqueta: "Otro", base: 2, valor: 0.5, estado_celda: "publicable", resto: null, diferencia: null, p: null, p_ajustado: null, veredicto: "no_comparable", direccion: null, marca: null, motivo: "base", motivo_texto: "n = 2, no se compara" },
  ],
  partes: [], omitidos: [], regla: REGLA,
  nota: ["Los grupos con menos de 30 casos se muestran como referencia y no se comparan.", "Ninguna diferencia entre grupos es significativa: el 51% de Hombre y el 51% de Mujer no se distinguen con esta muestra. Prueba z, p < 0.05 con corrección de Bonferroni."],
  motivo: null, avisos: [], base_datos: "Monitoreo territorial",
};

const EJEMPLO_OTRA = {
  ok: true, modo: "otra", estado: "sin_prueba", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo",
  otra: "5", etiqueta_otra: "Totalmente de acuerdo", por: "E2_sex", etiqueta_por: "Sexo", corte: [], ponderado: false, proteccion: "aviso",
  total: { valor: 0.5074, base: 1283, estado: "publicable", valor_otra: 0.2627 },
  grupos: [
    { codigo: "1", etiqueta: "Hombre", base: 640, valor: 0.5094, estado_celda: "publicable", ...SIN_PRUEBA, valor_otra: 0.2469 },
    { codigo: "2", etiqueta: "Mujer", base: 641, valor: 0.5055, estado_celda: "publicable", ...SIN_PRUEBA, valor_otra: 0.2777 },
  ],
  partes: [], omitidos: [], regla: REGLA,
  nota: ["Entre las dos respuestas no se marcan diferencias: salen de las mismas personas y la prueba exige grupos independientes."],
  motivo: "misma_pregunta", avisos: [], base_datos: "Monitoreo territorial",
};

const PARTE_SEXO = {
  estado: "ninguna", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo", otra: null, etiqueta_otra: null,
  por: "E2_sex", etiqueta_por: "Sexo", corte: [], total: { valor: 0.5074, base: 1283, estado: "publicable" },
  grupos: [
    { codigo: "1", etiqueta: "Hombre", base: 640, valor: 0.5094, estado_celda: "publicable", resto: 0.5054, diferencia: 0.003932, p: 0.888, p_ajustado: 1, veredicto: "no_significativa", direccion: "mayor", marca: null, motivo: null, motivo_texto: null },
  ],
  partes: [], omitidos: [], nota: ["Ninguna diferencia entre grupos es significativa."], motivo: null, avisos: [],
};

const EJEMPLO_TOTAL = {
  ok: true, modo: "total", estado: "con_marcas", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo",
  otra: null, etiqueta_otra: null, por: "total", etiqueta_por: null, corte: [], ponderado: false, proteccion: "aviso",
  total: { valor: 0.5074, base: 1283, estado: "publicable" },
  grupos: [],
  partes: [
    {
      ...PARTE_SEXO, estado: "con_marcas", por: "M5_district", etiqueta_por: "Distrito",
      grupos: [
        { codigo: "ate", etiqueta: "Ate (Vitarte)", base: 210, valor: 0.6429, estado_celda: "publicable", resto: 0.4809, diferencia: 0.162, p: 1.761e-05, p_ajustado: 0.0001056, veredicto: "marcada", direccion: "mayor", marca: "▲", motivo: null, motivo_texto: null },
      ],
      nota: [NOTA_MARCAS],
    },
    PARTE_SEXO,
  ],
  omitidos: [], regla: REGLA, nota: [NOTA_MARCAS], motivo: null, avisos: [], base_datos: "Monitoreo territorial",
};

describe("normalizarRespuestaDeDiferencias: ejemplos reales", () => {
  it("por grupo con marcas: conserva proporciones, base, marca y corte tal como vienen", () => {
    const r = normalizarRespuestaDeDiferencias(EJEMPLO_POR);
    expect(r.modo).toBe("por");
    expect(r.estado).toBe("con_marcas");
    expect(r.corte).toEqual([{ variable: "E2_sex", codigo: "1" }]);
    expect(r.total).toEqual({ valor: 0.5094, base: 640, estado: "publicable", valor_otra: null });
    expect(r.grupos.map((g) => g.marca)).toEqual([null, "▲", "▽"]);
    expect(r.grupos[1]).toMatchObject({ codigo: "ate", valor: 0.6667, resto: 0.4796, diferencia: 0.1871, p_ajustado: 0.003171, veredicto: "marcada", direccion: "mayor" });
    // Ninguna cifra se recalcula: la diferencia es la que mandó el motor.
    expect(r.grupos[1].diferencia).toBe(0.1871);
    expect(r.regla).toMatchObject({ prueba: "z", correccion: "bonferroni_fila", origen: "propuesta", conglomerado: null, tendencia: false });
    expect(r.ponderado).toBe(false);
    expect(r.proteccion).toBe("aviso");
    expect(r.base_datos).toBe("Monitoreo territorial");
    expect(r.nota).toEqual([NOTA_MARCAS]);
    expect(r.anomalias).toEqual([]);
  });

  it("por grupo con un grupo chico: motivo y texto del motor, sin resto ni prueba", () => {
    const r = normalizarRespuestaDeDiferencias(EJEMPLO_BASE_CHICA);
    expect(r.estado).toBe("ninguna");
    expect(r.nota).toHaveLength(2);
    expect(r.grupos[1]).toMatchObject({ codigo: "3", base: 2, resto: null, diferencia: null, p: null, marca: null, veredicto: "no_comparable", motivo: "base", motivo_texto: "n = 2, no se compara" });
    expect(r.anomalias).toEqual([]);
  });

  it("con otra respuesta: valor_otra en el total y en cada grupo, sin veredicto", () => {
    const r = normalizarRespuestaDeDiferencias(EJEMPLO_OTRA);
    expect(r.modo).toBe("otra");
    expect(r.estado).toBe("sin_prueba");
    expect(r.motivo).toBe("misma_pregunta");
    expect(r.otra).toBe("5");
    expect(r.etiqueta_otra).toBe("Totalmente de acuerdo");
    expect(r.total.valor_otra).toBe(0.2627);
    expect(r.grupos.map((g) => g.valor_otra)).toEqual([0.2469, 0.2777]);
    expect(r.grupos.every((g) => g.veredicto === null && g.marca === null)).toBe(true);
  });

  it("con el total: una parte por filtro, con la forma de una respuesta por", () => {
    const r = normalizarRespuestaDeDiferencias(EJEMPLO_TOTAL);
    expect(r.modo).toBe("total");
    expect(r.por).toBe("total");
    expect(r.etiqueta_por).toBeNull();
    expect(r.grupos).toEqual([]);
    expect(r.partes.map((p) => [p.por, p.estado])).toEqual([["M5_district", "con_marcas"], ["E2_sex", "ninguna"]]);
    expect(r.partes[0].grupos[0].marca).toBe("▲");
    expect(r.partes[0].grupos[0].p_ajustado).toBe(0.0001056);
    expect(r.partes[0].partes).toEqual([]);
    expect(r.anomalias).toEqual([]);
  });
});

describe("normalizarRespuestaDeDiferencias: forma que R da a lo que serializa", () => {
  it("desenvuelve escalares en arreglos de un elemento", () => {
    const r = normalizarRespuestaDeDiferencias({
      ...EJEMPLO_POR,
      modo: ["por"], estado: ["con_marcas"], codigo: ["4"], ponderado: [true], proteccion: ["estricta"],
      total: { valor: [0.5], base: [640], estado: ["publicable"] },
      grupos: [{ ...EJEMPLO_POR.grupos[1], base: [102], valor: [0.6667], marca: ["▲"], veredicto: ["marcada"] }],
    });
    expect(r.modo).toBe("por");
    expect(r.codigo).toBe("4");
    expect(r.ponderado).toBe(true);
    expect(r.proteccion).toBe("estricta");
    expect(r.total).toMatchObject({ valor: 0.5, base: 640 });
    expect(r.grupos[0]).toMatchObject({ base: 102, valor: 0.6667, marca: "▲", veredicto: "marcada" });
  });

  it("una lista vacía llega como objeto, como arreglo o ausente: siempre queda un arreglo", () => {
    for (const vacio of [{}, [], null, undefined]) {
      const r = normalizarRespuestaDeDiferencias({ ...EJEMPLO_BASE_CHICA, corte: vacio, grupos: vacio, partes: vacio, omitidos: vacio, nota: vacio, avisos: vacio });
      expect(r.corte).toEqual([]);
      expect(r.grupos).toEqual([]);
      expect(r.partes).toEqual([]);
      expect(r.omitidos).toEqual([]);
      expect(r.nota).toEqual([]);
      expect(r.avisos).toEqual([]);
    }
  });

  it("una nota que llega como una sola cadena queda como una línea; un grupo suelto, como un grupo", () => {
    const r = normalizarRespuestaDeDiferencias({ ...EJEMPLO_BASE_CHICA, nota: "Una línea.", grupos: EJEMPLO_BASE_CHICA.grupos[0] });
    expect(r.nota).toEqual(["Una línea."]);
    expect(r.grupos).toHaveLength(1);
    expect(r.grupos[0].codigo).toBe("1");
  });

  it("NA, null y campos ausentes quedan en null, nunca en cero", () => {
    const r = normalizarRespuestaDeDiferencias({
      ...EJEMPLO_BASE_CHICA,
      total: { valor: "NA", base: null, estado: "NA" },
      motivo: "NA",
      etiqueta_por: "NA",
      grupos: [{ codigo: "1", etiqueta: "Hombre", base: 640, valor: "NA", estado_celda: "publicable", resto: "NA", p: ["NA"], veredicto: "NA" }],
    });
    expect(r.total).toEqual({ valor: null, base: null, estado: null, valor_otra: null });
    expect(r.motivo).toBeNull();
    expect(r.etiqueta_por).toBeNull();
    const g = r.grupos[0];
    expect([g.valor, g.resto, g.diferencia, g.p, g.p_ajustado, g.valor_otra]).toEqual([null, null, null, null, null, null]);
    expect([g.veredicto, g.direccion, g.marca, g.motivo, g.motivo_texto]).toEqual([null, null, null, null, null]);
    expect(r.anomalias).toEqual([]);
  });

  it("una respuesta casi vacía no inventa valores", () => {
    const r = normalizarRespuestaDeDiferencias({ modo: "por", estado: "abstencion" });
    expect(r.ponderado).toBeNull();
    expect(r.proteccion).toBeNull();
    expect(r.total).toEqual({ valor: null, base: null, estado: null, valor_otra: null });
    expect(r.regla.alfa).toBeNull();
    expect(r.regla.prueba).toBeNull();
    expect(r.base_datos).toBeNull();
    expect(r.variable).toBeNull();
    expect(r.grupos).toEqual([]);
  });

  it("un aviso conserva su código, su mensaje y el resto de sus campos", () => {
    const r = normalizarRespuestaDeDiferencias({
      ...EJEMPLO_BASE_CHICA,
      avisos: [{ codigo: "filtro_propio_no_aplica", mensaje: "Sin filtro propio.", variables: [{ }, "E2_sex"] }, "texto suelto"],
    });
    expect(r.avisos).toHaveLength(1);
    expect(r.avisos[0]).toMatchObject({ codigo: "filtro_propio_no_aplica", mensaje: "Sin filtro propio." });
    expect(r.avisos[0].datos.variables).toEqual([{}, "E2_sex"]);
  });

  it("las omisiones de Con el total conservan por, motivo y mensaje", () => {
    const r = normalizarRespuestaDeDiferencias({
      ...EJEMPLO_TOTAL,
      omitidos: [{ por: "A1_leg", motivo: "propia_pregunta", mensaje: "Es la pregunta de la respuesta." }],
    });
    expect(r.omitidos).toEqual([{ por: "A1_leg", motivo: "propia_pregunta", mensaje: "Es la pregunta de la respuesta." }]);
  });
});

describe("normalizarRespuestaDeDiferencias: valores fuera de lista cerrada", () => {
  it("un estado desconocido hace fallar con un error claro, también dentro de una parte", () => {
    expect(() => normalizarRespuestaDeDiferencias({ ...EJEMPLO_POR, estado: "quizas" })).toThrow(ErrorDeRespuestaDeDiferencias);
    expect(() => normalizarRespuestaDeDiferencias({ ...EJEMPLO_POR, estado: "quizas" })).toThrow(/estado "quizas"/);
    expect(() => normalizarRespuestaDeDiferencias({ ...EJEMPLO_TOTAL, partes: [{ ...PARTE_SEXO, estado: "otro" }] })).toThrow(/partes\[0\]\.estado/);
  });

  it("un estado ausente tampoco se acepta en silencio", () => {
    expect(() => normalizarRespuestaDeDiferencias({ ...EJEMPLO_POR, estado: undefined })).toThrow(ErrorDeRespuestaDeDiferencias);
  });

  it("un modo o una protección desconocidos hacen fallar", () => {
    expect(() => normalizarRespuestaDeDiferencias({ ...EJEMPLO_POR, modo: "cruzado" })).toThrow(/modo "cruzado"/);
    expect(() => normalizarRespuestaDeDiferencias({ ...EJEMPLO_POR, proteccion: "laxa" })).toThrow(/proteccion "laxa"/);
  });

  it("un veredicto, una marca o un motivo desconocidos quedan en null y se anotan en anomalias", () => {
    const r = normalizarRespuestaDeDiferencias({
      ...EJEMPLO_POR,
      motivo: "otro_motivo",
      grupos: [{ ...EJEMPLO_POR.grupos[1], veredicto: "casi", marca: "★", motivo: "raro", estado_celda: "oculta" }],
      regla: { ...REGLA, prueba: "chi" },
    });
    const g = r.grupos[0];
    expect([g.veredicto, g.marca, g.motivo, g.estado_celda]).toEqual([null, null, null, null]);
    expect(r.motivo).toBeNull();
    expect(r.regla.prueba).toBeNull();
    expect(r.anomalias).toEqual(expect.arrayContaining([
      'respuesta.grupos[ate].veredicto: valor desconocido "casi"',
      'respuesta.grupos[ate].marca: valor desconocido "★"',
      'respuesta.grupos[ate].motivo: valor desconocido "raro"',
      'respuesta.grupos[ate].estado_celda: valor desconocido "oculta"',
      'respuesta.motivo: valor desconocido "otro_motivo"',
      'regla.prueba: valor desconocido "chi"',
    ]));
    // El valor propio de la fila se conserva: solo lo desconocido se aparta.
    expect(g.valor).toBe(0.6667);
  });

  it("un grupo sin código o un filtro mal formado se anotan, no se descartan sin decir", () => {
    const r = normalizarRespuestaDeDiferencias({ ...EJEMPLO_POR, corte: [{ variable: "E2_sex" }], grupos: [{ etiqueta: "Sin código", base: 5 }] });
    expect(r.corte).toEqual([]);
    expect(r.grupos[0].codigo).toBeNull();
    expect(r.anomalias).toEqual(expect.arrayContaining(["respuesta.corte: filtro sin variable o sin código", "respuesta.grupos: grupo sin código"]));
  });

  it("un valor conocido no deja anomalias", () => {
    expect(normalizarRespuestaDeDiferencias(EJEMPLO_POR).anomalias).toEqual([]);
  });
});

describe("cuerpoDeDiferencias", () => {
  it("manda solo lo mínimo cuando el pedido no trae nada más", () => {
    expect(cuerpoDeDiferencias({ variable: "A1_leg", codigo: "4", por: "E2_sex" })).toEqual({ variable: "A1_leg", codigo: "4", por: "E2_sex" });
  });

  it("con otra, corte, bloque y base_datos los manda todos", () => {
    expect(
      cuerpoDeDiferencias({
        variable: "A1_leg", codigo: 4, por: "E2_sex", otra: "5",
        corte: [{ variable: "M5_district", codigo: "ate" }], bloque: "leg", base_datos: "Monitoreo territorial",
      }),
    ).toEqual({
      variable: "A1_leg", codigo: 4, por: "E2_sex", otra: "5",
      corte: [{ variable: "M5_district", codigo: "ate" }], bloque: "leg", base_datos: "Monitoreo territorial",
    });
  });

  it("omite los campos vacíos: otra nula o vacía, corte sin filtros, bloque y base nulos", () => {
    const cuerpo = cuerpoDeDiferencias({ variable: "A1_leg", codigo: "4", por: "E2_sex", otra: null, corte: [], bloque: null, base_datos: "" });
    expect(Object.keys(cuerpo).sort()).toEqual(["codigo", "por", "variable"]);
    expect(Object.keys(cuerpoDeDiferencias({ variable: "v", codigo: "1", por: "E2_sex", otra: "" }))).not.toContain("otra");
  });

  it("por total viaja como la cadena total", () => {
    expect(POR_TOTAL).toBe("total");
    expect(cuerpoDeDiferencias({ variable: "A1_leg", codigo: "4", por: POR_TOTAL })).toEqual({ variable: "A1_leg", codigo: "4", por: "total" });
  });
});

describe("apiTableroDiferencias", () => {
  it("hace POST a la ruta de diferencias con el cuerpo y devuelve la respuesta normalizada", async () => {
    responde(EJEMPLO_POR);
    const r = await apiTableroDiferencias({ variable: "A1_leg", codigo: "4", por: "M5_district", corte: [{ variable: "E2_sex", codigo: "1" }], bloque: "leg" });
    const p = pedido();
    expect(p.url).toBe("/api/dashboard/tablero/diferencias");
    expect(p.init.method).toBe("POST");
    expect(p.init.headers).toMatchObject({ "Content-Type": "application/json" });
    expect(p.cuerpo).toEqual({ variable: "A1_leg", codigo: "4", por: "M5_district", corte: [{ variable: "E2_sex", codigo: "1" }], bloque: "leg" });
    expect(r.grupos[1].marca).toBe("▲");
  });

  it("pasa la señal de cancelación a la red y no la manda si no hay", async () => {
    responde(EJEMPLO_POR);
    const control = new AbortController();
    await apiTableroDiferencias({ variable: "A1_leg", codigo: "4", por: "M5_district" }, { signal: control.signal });
    expect(pedido().init.signal).toBe(control.signal);

    responde(EJEMPLO_POR);
    await apiTableroDiferencias({ variable: "A1_leg", codigo: "4", por: "M5_district" });
    expect(pedido(1).init.signal).toBeUndefined();
  });

  it("un pedido cancelado propaga el aborto de la red", async () => {
    const abortado = new DOMException("Cancelado", "AbortError");
    fetchMock.mockRejectedValueOnce(abortado);
    const control = new AbortController();
    control.abort();
    await expect(apiTableroDiferencias({ variable: "A1_leg", codigo: "4", por: "M5_district" }, { signal: control.signal })).rejects.toBe(abortado);
  });

  it("E_TABLERO_DIFERENCIAS del servidor llega como ErrorDeDiferencias con su código, estado y detalles", async () => {
    responde({ error: { code: "E_TABLERO_DIFERENCIAS", message: "'77' no es una respuesta de 'A1_leg' en la base de esta tarjeta.", details: { variable: "A1_leg", codigo: "77" } } }, 400);
    const e = await apiTableroDiferencias({ variable: "A1_leg", codigo: "77", por: "E2_sex" }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErrorDeDiferencias);
    expect(e).toBeInstanceOf(ApiError);
    const err = e as ErrorDeDiferencias;
    expect(err.code).toBe("E_TABLERO_DIFERENCIAS");
    expect(err.estado).toBe(400);
    expect(err.detalles).toEqual({ variable: "A1_leg", codigo: "77" });
    expect(err.message).toContain("'77' no es una respuesta de 'A1_leg'");
  });

  it("E_TABLERO_CORTE conserva el tope y las variables en detalles", async () => {
    responde({ error: { code: "E_TABLERO_CORTE", message: "La cifra suma 3 variables entre filtros y segmento del cruce; el tope es 2.", details: { bloque: null, variables: ["E2_sex", "M3_edu", "M5_district"], tope: 2 } } }, 400);
    const e = (await apiTableroDiferencias({ variable: "A1_leg", codigo: "4", por: "M5_district" }).catch((x: unknown) => x)) as ErrorDeDiferencias;
    expect(e).toBeInstanceOf(ErrorDeDiferencias);
    expect(e.code).toBe("E_TABLERO_CORTE");
    expect(e.detalles).toEqual({ bloque: null, variables: ["E2_sex", "M3_edu", "M5_district"], tope: 2 });
  });

  it("un 409 de bases conserva su motivo (ErrorDeBase), y otro código sigue siendo ApiError sin detalle propio", async () => {
    responde({ error: { code: "E_TABLERO_BASE", message: "No existe.", details: { motivo: "no_existe" } } }, 409);
    const base = await apiTableroDiferencias({ variable: "v", codigo: "1", por: "E2_sex", base_datos: "X" }).catch((x: unknown) => x);
    expect(base).toMatchObject({ name: "ErrorDeBase", code: "E_TABLERO_BASE", motivo: "no_existe" });

    responde({ error: { code: "E_BAD_REQUEST", message: "Campo desconocido." } }, 400);
    const otro = await apiTableroDiferencias({ variable: "v", codigo: "1", por: "E2_sex" }).catch((x: unknown) => x);
    expect(otro).toBeInstanceOf(ApiError);
    expect(otro).not.toBeInstanceOf(ErrorDeDiferencias);
    expect((otro as ApiError).code).toBe("E_BAD_REQUEST");
  });

  it("una respuesta con un estado desconocido llega como ErrorDeRespuestaDeDiferencias", async () => {
    responde({ ...EJEMPLO_POR, estado: "quizas" });
    await expect(apiTableroDiferencias({ variable: "A1_leg", codigo: "4", por: "M5_district" })).rejects.toBeInstanceOf(ErrorDeRespuestaDeDiferencias);
  });
});
