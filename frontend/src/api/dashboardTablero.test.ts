import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConflictoDeRevision,
  esErrorAlGuardar,
  apiTableroFuente,
  parametroDeFiltro,
  apiTableroGuardar,
  apiTableroLeer,
  apiTableroPaqueteLanzar,
  apiTableroPaqueteResumen,
  apiTableroPlantilla,
  apiTableroPlantillas,
  apiTableroResolver,
  apiTableroMapaPorGrupos,
  normalizarMapaPorGrupos,
  apiTableroGeo,
  apiTableroImagenes,
  apiTableroSubirImagen,
  ErrorDeTerritorio,
  documentoParaR,
  imagenesDelTablero,
  normalizarListaDePlantillas,
} from "./dashboardTablero";
import { ApiError, SESSION_KEY } from "./core";
import { ErrorDeTablero, tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import { pasoNuevo } from "../features/dashboard/tablero/modelo/operacionesDeRecorridos";
import type { Tablero } from "../features/dashboard/tablero/modelo/tipos";

const fetchMock = vi.hoisted(() => vi.fn<(input: string, init?: RequestInit) => Promise<Response>>());

vi.mock("./core", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./core")>()),
  apiFetch: fetchMock,
  headers: (extra: Record<string, string> = {}) => extra,
}));

function responde(body: unknown, status = 200, cabeceras: Record<string, string> = {}) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status, headers: cabeceras }));
}

function pedido(i = 0): { url: string; init: RequestInit; cuerpo: Record<string, unknown> | null } {
  const [url, init = {}] = fetchMock.mock.calls[i];
  return { url, init, cuerpo: typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null };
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
});

afterEach(() => vi.unstubAllGlobals());

const DOC_R = {
  schema: "tablero/v1",
  revision: 2,
  identidad: { titulo: "Tablero", subtitulo: "" },
  tema: [],
  cortes: { variables: ["sexo"], cruzar_dos: false },
  minimo_casos: { suprimir: 5, insuficiente: 30 },
  paginas: [
    {
      id: "p1", nombre: "Inicio", icono: "",
      bloques: [{ id: "b1", tipo: "barras", posicion: { col: 0, fila: 0, ancho: 4, alto: 6 }, consulta: { medida: "frecuencia", variables: ["p1"], cruce: {}, cortes: true }, aspecto: [], interaccion: [], animacion: [] }],
    },
  ],
};

describe("apiTableroLeer", () => {
  it("lee el documento de R y lo deja en forma canónica", async () => {
    responde({ ok: true, documento: DOC_R });
    const t = await apiTableroLeer();
    expect(pedido().url).toBe("/api/dashboard/tablero");
    expect(t.revision).toBe(2);
    expect(t.paginas[0].bloques[0].consulta?.cruce).toBeNull();
    expect(t.vistas).toEqual([]);
  });
});

describe("apiTableroGuardar", () => {
  const documento: Tablero = { ...tableroVacio(), revision: 2, cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} } };

  it("manda el documento validado con expected_revision y devuelve el guardado", async () => {
    responde({ ok: true, documento: { ...DOC_R, revision: 3 } });
    const t = await apiTableroGuardar(documento, 2);
    const p = pedido();
    expect(p.url).toBe("/api/dashboard/tablero");
    expect(p.init.method).toBe("PUT");
    expect(p.cuerpo?.expected_revision).toBe(2);
    expect((p.cuerpo?.documento as Tablero).schema).toBe("tablero/v1");
    expect(t.revision).toBe(3);
  });

  it("el 409 E_TABLERO_REVISION es un ConflictoDeRevision con la revisión vigente", async () => {
    responde({
      error: {
        code: "E_TABLERO_REVISION",
        message: "El tablero cambió desde que lo abriste. Vuelve a cargarlo antes de guardar.",
        details: { expected_revision: 2, current_revision: 5 },
      },
    }, 409);
    const e = await apiTableroGuardar(documento, 2).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ConflictoDeRevision);
    expect(e).toBeInstanceOf(ApiError);
    const c = e as ConflictoDeRevision;
    expect(c.code).toBe("E_TABLERO_REVISION");
    expect(c.current_revision).toBe(5);
    expect(c.expected_revision).toBe(2);
    expect(esErrorAlGuardar(e)).toBe(true);
  });

  it("el 409 de revisión pasa por el manejo de sesión de handle(): adopta X-Pulso-Session", async () => {
    localStorage.setItem(SESSION_KEY, "sid-viejo");
    responde(
      { error: { code: "E_TABLERO_REVISION", message: "Cambió.", details: { expected_revision: 2, current_revision: 5 } } },
      409,
      { "X-Pulso-Session": "sid-nuevo" },
    );
    await expect(apiTableroGuardar(documento, 2)).rejects.toBeInstanceOf(ConflictoDeRevision);
    expect(localStorage.getItem(SESSION_KEY)).toBe("sid-nuevo");
  });

  it("otro 409 sigue como ApiError y no como conflicto de revisión", async () => {
    responde({ error: { code: "E_TABLERO_SIN_BASE", message: "Sin base.", details: {} } }, 409);
    const e = await apiTableroGuardar(documento, 2).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).not.toBeInstanceOf(ConflictoDeRevision);
    expect((e as ApiError).code).toBe("E_TABLERO_SIN_BASE");
  });

  it("un documento inválido falla antes de llegar a la red", async () => {
    const malo = { ...documento, cortes: { variables: ["sexo"], cruzar_dos: false, formas: { edad: "fichas" as const } } };
    const e = await apiTableroGuardar(malo, 2).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ErrorDeTablero);
    expect(e).not.toBeInstanceOf(ApiError);
    expect(esErrorAlGuardar(e)).toBe(true);
    expect(esErrorAlGuardar(new TypeError("Failed to fetch"))).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("apiTableroGeo", () => {
  it("pide el mapa en el nivel pedido y normaliza áreas y emparejamiento", async () => {
    responde({
      ok: true, nivel: ["distrito"], procedencia: { fuente: "IMP", licencia: "Sin licencia anotada", archivo: "x" }, vista: [-77.2, -12.3, -76.8, -11.9],
      areas: [
        { ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite", centro: [-76.9, -12.03], anillos: [[-76.95, -12.01, -76.94, -12.02, -76.93, -12.0]] },
        { ubigeo: "150101", nombre: "LIMA", estudio: false, codigo: null, contorno: "limite", centro: [-77.0, -12.05], anillos: [] },
        { nombre: "SIN UBIGEO" },
      ],
      territorio: { variable: "M5_district", nivel: "distrito", emparejadas: [{ codigo: "ate", etiqueta: "Ate", ubigeo: "150103" }], sin_area: [{ codigo: "x", etiqueta: null, ubigeo: null, motivo: "sin_ubigeo" }] },
      avisos: [{ codigo: "categorias_sin_area", mensaje: "Una categoría no tiene área." }],
    });
    const g = await apiTableroGeo("distrito");
    expect(pedido().url).toBe("/api/dashboard/tablero/geo?nivel=distrito");
    expect(g.nivel).toBe("distrito");
    expect(g.areas.map((a) => [a.ubigeo, a.estudio, a.codigo])).toEqual([["150103", true, "ate"], ["150101", false, null]]);
    expect(g.territorio?.sin_area).toEqual([{ codigo: "x", etiqueta: null, ubigeo: null, motivo: "sin_ubigeo" }]);
    expect(g.avisos).toHaveLength(1);
  });

  it("un 409 sin territorio llega como ErrorDeTerritorio con su motivo", async () => {
    responde({ error: { code: "E_TABLERO_TERRITORIO", message: "El tablero no declara su pregunta territorial.", details: { motivo: "sin_territorio" } } }, 409);
    const e = await apiTableroGeo().catch((x: unknown) => x);
    expect(pedido().url).toBe("/api/dashboard/tablero/geo");
    expect(e).toBeInstanceOf(ErrorDeTerritorio);
    expect((e as ErrorDeTerritorio).motivo).toBe("sin_territorio");
  });

  it("otro error sigue como ApiError", async () => {
    responde({ error: { code: "E_TABLERO_SIN_BASE", message: "Sin base" } }, 409);
    const e = await apiTableroGeo().catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).not.toBeInstanceOf(ErrorDeTerritorio);
  });
});

describe("imágenes del tablero", () => {
  it("cada logo se pide por su id con el sid en la dirección", () => {
    almacen.set(SESSION_KEY, "s 1");
    const urls = imagenesDelTablero([{ id: "logo-1" }]);
    expect(urls["logo-1"]).toMatch(/\/api\/dashboard\/tablero\/imagen\/logo-1\?sid=s%201$/);
  });

  it("subir manda solo el nombre y los datos, y devuelve la imagen registrada", async () => {
    responde({ ok: true, imagen: { id: "u-1", nombre: "logo.png", tipo: "png", ancho: 120, alto: 40, bytes: 900, nueva: true } });
    const imagen = await apiTableroSubirImagen("logo.png", "data:image/png;base64,AAAA");
    const p = pedido();
    expect([p.url, p.init.method]).toEqual(["/api/dashboard/tablero/imagen", "POST"]);
    // El motor rechaza cualquier otro campo.
    expect(p.cuerpo).toEqual({ nombre: "logo.png", datos: "data:image/png;base64,AAAA" });
    expect(imagen).toEqual({ id: "u-1", nombre: "logo.png", ancho: 120, alto: 40, bytes: 900 });
  });

  it("el rechazo del motor llega con su código y su causa; una respuesta sin imagen no se da por buena", async () => {
    responde({ error: { code: "E_TABLERO_IMAGEN", message: "La imagen mide 8 por 8 px; cada lado va de 16 a 4000 px." } }, 422);
    const e = await apiTableroSubirImagen("x.png", "data:image/png;base64,AAAA").catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ code: "E_TABLERO_IMAGEN" });
    expect((e as ApiError).message).toContain("16 a 4000 px");
    responde({ ok: true, imagen: {} });
    await expect(apiTableroSubirImagen("x.png", "data:image/png;base64,AAAA")).rejects.toBeInstanceOf(ApiError);
  });

  it("la lista descarta lo que no trae id y deja en null lo que el motor no leyó", async () => {
    responde({ ok: true, imagenes: [{ id: "u-1", nombre: "logo.png", tipo: "png", ancho: 120, alto: 40, bytes: 900 }, { nombre: "sin id" }, { id: "u-2", nombre: "b.jpg", ancho: null, alto: null, bytes: null }] });
    expect(await apiTableroImagenes()).toEqual([
      { id: "u-1", nombre: "logo.png", ancho: 120, alto: 40, bytes: 900 },
      { id: "u-2", nombre: "b.jpg", ancho: null, alto: null, bytes: null },
    ]);
    expect(pedido().url).toBe("/api/dashboard/tablero/imagenes");
    responde({ ok: true, imagenes: [] });
    expect(await apiTableroImagenes()).toEqual([]);
  });
});

describe("documentoParaR", () => {
  it("la regla de las cifras de partida no viaja; la que no es de partida, sí", () => {
    const base = tableroVacio();
    const dePartida = documentoParaR(base);
    expect("proteccion" in dePartida).toBe(false);
    expect("mostrar_casos" in dePartida).toBe(false);
    expect(documentoParaR({ ...base, mostrar_casos: true, proteccion: "estricta" })).toMatchObject({ mostrar_casos: true, proteccion: "estricta" });
  });

  it("cada paso viaja como escena, nunca con las claves de una lámina", () => {
    const base = tableroVacio();
    const conPaso: Tablero = {
      ...base,
      recorridos: [{ id: "r1", nombre: "R", estilo: "editorial", patron: { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" }, publicar: true, graficos: [], pasos: [pasoNuevo("s1", "portada", { titular: "Portada" })] }],
    };
    const viaja = documentoParaR(conPaso) as { recorridos: { graficos: unknown[]; pasos: Record<string, unknown>[] }[] };
    expect(viaja.recorridos[0].graficos).toEqual([]);
    expect(viaja.recorridos[0].pasos[0]).toMatchObject({ id: "s1", clase: "portada", composicion: null, titular: "Portada" });
    expect("maqueta" in viaja.recorridos[0].pasos[0]).toBe(false);
  });
});

describe("apiTableroResolver", () => {
  it("manda solo lo pedido y normaliza resultados y consultas", async () => {
    responde({
      ok: true, revision: 3,
      resultados: { b1: { medida: "frecuencia", variables: ["p1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: null, avisos: [], celdas: [] }, b2: {} },
      consultas: [],
    });
    const r = await apiTableroResolver({ bloques: ["b1", "b2"], corte: [{ variable: "sexo", codigo: "2" }] });
    const p = pedido();
    expect(p.url).toBe("/api/dashboard/tablero/resolver");
    expect(p.init.method).toBe("POST");
    expect(p.cuerpo).toEqual({ bloques: ["b1", "b2"], corte: [{ variable: "sexo", codigo: "2" }] });
    expect(r.resultados.b1?.base).toBeNull();
    expect(r.resultados.b2).toBeNull();
    expect(r.consultas).toEqual({});
  });

  it("sin pedido manda un objeto vacío", async () => {
    responde({ ok: true, revision: 0, resultados: [], consultas: [] });
    await apiTableroResolver();
    expect(pedido().cuerpo).toEqual({});
  });
});

describe("apiTableroPlantilla", () => {
  it("pide la plantilla por su clave y devuelve el documento armado, sin guardarlo", async () => {
    responde({
      ok: true,
      documento: { ...DOC_R, revision: 0 },
      avisos: [{ codigo: "pocas_barras", mensaje: "Solo 1 pregunta de una opción tiene de 2 a 8 opciones con casos." }, { codigo: "x" }],
    });
    const { documento: t, avisos } = await apiTableroPlantilla("panorama");
    const p = pedido();
    expect(p.url).toBe("/api/dashboard/tablero/plantilla");
    expect(p.init.method).toBe("POST");
    expect(p.cuerpo).toEqual({ clave: "panorama" });
    expect(t.paginas[0].id).toBe("p1");
    expect(avisos, "un aviso sin mensaje no se inventa").toEqual([
      { codigo: "pocas_barras", mensaje: "Solo 1 pregunta de una opción tiene de 2 a 8 opciones con casos." },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("apiTableroPlantillas", () => {
  it("lee la lista del motor con su orden, páginas y bloques, y la causa de las que no aplican", async () => {
    responde({
      ok: true,
      plantillas: [
        { clave: "panorama", nombre: "Panorama", descripcion: "Cifra de casos", paginas: 1, bloques: 6 },
        { clave: ["preguntas"], nombre: ["Preguntas"], descripcion: "Una página por sección", paginas: [7], bloques: [16] },
        { clave: "comparaciones", nombre: "Comparaciones", descripcion: "", paginas: 1, bloques: 12 },
        { clave: "blanco", nombre: "En blanco", descripcion: "Una página vacía", paginas: 1, bloques: 0 },
      ],
      avisos: [{ codigo: "plantilla_no_aplica", clave: "perfil", mensaje: "Ninguna pregunta de una opción sirve como filtro." }],
    });
    const lista = await apiTableroPlantillas();
    const p = pedido();
    expect(p.url).toBe("/api/dashboard/tablero/plantillas");
    expect(p.init.method ?? "GET").toBe("GET");
    expect(lista.plantillas.map((x) => x.clave)).toEqual(["panorama", "preguntas", "comparaciones", "blanco"]);
    expect(lista.plantillas[1]).toEqual({ clave: "preguntas", nombre: "Preguntas", descripcion: "Una página por sección", paginas: 7, bloques: 16 });
    expect(lista.avisos).toEqual([{ codigo: "plantilla_no_aplica", clave: "perfil", mensaje: "Ninguna pregunta de una opción sirve como filtro." }]);
  });

  it("descarta claves que no conoce y repetidas; un conteo raro queda en null", () => {
    const lista = normalizarListaDePlantillas({
      plantillas: [
        { clave: "otra", nombre: "Otra", paginas: 1, bloques: 1 },
        { clave: "perfil", nombre: "Perfil de la muestra", paginas: -1, bloques: "9" },
        { clave: "perfil", nombre: "Repetida", paginas: 1, bloques: 1 },
        "panorama",
      ],
      avisos: [{ codigo: "x" }, { mensaje: "Sin código", clave: "nada" }],
    });
    expect(lista.plantillas).toEqual([{ clave: "perfil", nombre: "Perfil de la muestra", descripcion: "", paginas: null, bloques: null }]);
    expect(lista.avisos).toEqual([{ codigo: "aviso", clave: null, mensaje: "Sin código" }]);
    expect(normalizarListaDePlantillas(null)).toEqual({ plantillas: [], avisos: [] });
  });

  it("un motor sin la ruta responde 404 y llega como ApiError", async () => {
    responde({ error: { code: "E_NOT_FOUND", message: "Unknown API route" } }, 404);
    await expect(apiTableroPlantillas()).rejects.toMatchObject({ code: "E_NOT_FOUND" });
  });
});

describe("fuente y paquete", () => {
  it("fuente", async () => {
    responde({ ok: true, base: "principal", bases: ["principal"], casos: { cuentan: 10, con_peso: 10 }, ponderado: false, variables: [], avisos: [] });
    const f = await apiTableroFuente();
    expect(pedido().url).toBe("/api/dashboard/tablero/fuente");
    expect(f.casos.cuentan).toBe(10);
  });

  it("fuente con el corte de un bloque: filtro=variable:codigo, dos pares separados por coma", async () => {
    const cuerpo = { ok: true, base: "principal", bases: ["principal"], casos: { cuentan: 4, con_peso: 4 }, ponderado: false, variables: [], avisos: [] };
    responde(cuerpo);
    await apiTableroFuente(undefined, [{ variable: "E2_sex", codigo: "2" }]);
    expect(pedido().url).toBe("/api/dashboard/tablero/fuente?filtro=E2_sex%3A2");
    responde(cuerpo);
    await apiTableroFuente(["hogares"], [{ variable: "E2_sex", codigo: "2" }, { variable: "M3_edu", codigo: "a:b" }]);
    expect(pedido(1).url).toBe("/api/dashboard/tablero/fuente?bases=hogares&filtro=E2_sex%3A2,M3_edu%3Aa%3Ab");
    expect(parametroDeFiltro([])).toBe("");
  });

  it("la fuente con filtro dice el corte con que contó; uno mal formado se ignora", async () => {
    responde({ ok: true, base: "principal", bases: ["principal"], casos: { cuentan: 4, con_peso: 4 }, ponderado: false, variables: [], avisos: [], filtro: [{ variable: "E2_sex", codigo: 2 }, { variable: "" }, "x"] });
    const f = await apiTableroFuente(undefined, [{ variable: "E2_sex", codigo: "2" }]);
    expect(f.filtro).toEqual([{ variable: "E2_sex", codigo: "2" }]);
  });

  it("resumen del paquete", async () => {
    responde({ ok: true, paginas: 1, bloques: 1, filtros: { variables: [], cruzar_dos: false }, estados: 1, tope: 1000, pasa_tope: false, archivos_de_datos: 1, peso_estimado_bytes: 6349, segundos_estimados: 2.1 });
    const r = await apiTableroPaqueteResumen();
    expect(pedido().url).toBe("/api/dashboard/tablero/paquete/resumen");
    expect(r.pasa_tope).toBe(false);
  });

  it("lanzar el paquete devuelve el trabajo", async () => {
    responde({ ok: true, job_id: "j9", kind: "dashboard.tablero_paquete" });
    const j = await apiTableroPaqueteLanzar();
    expect(pedido().url).toBe("/api/dashboard/tablero/paquete");
    expect(pedido().init.method).toBe("POST");
    expect(pedido().cuerpo).toEqual({ formato: "zip" });
    expect(j).toEqual({ job_id: "j9", kind: "dashboard.tablero_paquete" });
  });

  it("lanzar el archivo HTML único manda el formato en el cuerpo", async () => {
    responde({ ok: true, job_id: "j10", kind: "dashboard.tablero_paquete" });
    await apiTableroPaqueteLanzar("html");
    expect(pedido().init.method).toBe("POST");
    expect(pedido().cuerpo).toEqual({ formato: "html" });
  });

  it("sin página de lectura, el 409 del HTML llega con su código", async () => {
    responde({ error: { code: "E_TABLERO_HTML_SIN_VISOR", message: "Sin visor." } }, 409);
    const e = await apiTableroPaqueteLanzar("html").catch((x: unknown) => x);
    expect((e as ApiError).code).toBe("E_TABLERO_HTML_SIN_VISOR");
  });

  it("resumen del paquete con el archivo HTML único", async () => {
    responde({ ok: true, paginas: 1, bloques: 1, filtros: { variables: [], cruzar_dos: false }, estados: 1, tope: 1000, pasa_tope: false, archivos_de_datos: 1, peso_estimado_bytes: 6349, segundos_estimados: 2.1,
      html: { disponible: true, peso_estimado_bytes: 665959, partes: { visor: 641951, cifras: 24008, imagenes: 0, mapas: 0 }, imagenes: 0, umbral_aviso_bytes: 10485760, nivel: "normal", imagenes_sin_archivo: 0 } });
    const r = await apiTableroPaqueteResumen();
    expect(r.html).toEqual({ disponible: true, peso_estimado_bytes: 665959, partes: { visor: 641951, cifras: 24008, imagenes: 0, mapas: 0 }, imagenes: 0, umbral_aviso_bytes: 10485760, nivel: "normal", imagenes_sin_archivo: 0 });
  });

  it("un 409 del paquete vacío llega como ApiError con su código", async () => {
    responde({ error: { code: "E_TABLERO_PAQUETE_VACIO", message: "El tablero no tiene páginas: no hay nada que publicar." } }, 409);
    const e = await apiTableroPaqueteLanzar().catch((x: unknown) => x);
    expect((e as ApiError).code).toBe("E_TABLERO_PAQUETE_VACIO");
  });
});

describe("apiTableroMapaPorGrupos", () => {
  const RESULTADO = { medida: "frecuencia", variables: ["p1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: null, avisos: [], celdas: [] };

  it("manda solo lo pedido y normaliza los grupos", async () => {
    responde({
      ok: true, bloque: "m1", comparar: "sexo", via: "mapas", motivo: {}, causa: {},
      elegidos: ["1", "2"], sin_casos: [], con_casos: 2,
      grupos: [
        { codigo: "1", etiqueta: "Mujeres", n: 120, corte: [{ variable: "sexo", codigo: "1" }], resultado: RESULTADO },
        { codigo: "2", etiqueta: "Hombres", n: 98, corte: [{ variable: "sexo", codigo: "2" }], resultado: RESULTADO },
      ],
    });
    const r = await apiTableroMapaPorGrupos({ bloque: "m1", comparar: "sexo", corte: [{ variable: "edad", codigo: "3" }], grupos: ["1", "2"] });
    const p = pedido();
    expect(p.url).toBe("/api/dashboard/tablero/mapa/grupos");
    expect(p.init.method).toBe("POST");
    expect(p.cuerpo).toEqual({ bloque: "m1", comparar: "sexo", corte: [{ variable: "edad", codigo: "3" }], grupos: ["1", "2"] });
    expect(r.via).toBe("mapas");
    expect(r.motivo).toBeNull();
    expect(r.con_casos).toBe(2);
    expect(r.grupos.map((g) => [g.codigo, g.etiqueta, g.n])).toEqual([["1", "Mujeres", 120], ["2", "Hombres", 98]]);
    expect(r.grupos[0].corte).toEqual([{ variable: "sexo", codigo: "1" }]);
    expect(r.grupos[0].resultado?.base).toBeNull();
  });

  it("sin corte ni grupos manda solo bloque y pregunta", async () => {
    responde({ ok: true, bloque: "m1", comparar: "sexo", motivo: "tipo", grupos: {} });
    const r = await apiTableroMapaPorGrupos({ bloque: "m1", comparar: "sexo", corte: [], grupos: [] });
    expect(pedido().cuerpo).toEqual({ bloque: "m1", comparar: "sexo" });
    expect(r.motivo).toBe("tipo");
    expect(r.grupos).toEqual([]);
  });

  it("el normalizador no se rompe con una respuesta torcida: descarta el grupo sin código o sin resultado y vacía lo demás", () => {
    const r = normalizarMapaPorGrupos({
      bloque: ["m1"], comparar: "sexo", con_casos: "tres", elegidos: "1", sin_casos: [3, "2"],
      grupos: [null, { etiqueta: "sin código", resultado: RESULTADO }, { codigo: "5", resultado: {} }, { codigo: "6", resultado: { medida: "inventada" } }, { codigo: "7", n: "x", corte: [{ variable: "sexo" }], resultado: RESULTADO }],
    });
    expect(r.bloque).toBe("m1");
    expect(r.con_casos).toBeNull();
    expect(r.elegidos).toEqual([]);
    expect(r.sin_casos).toEqual(["2"]);
    expect(r.grupos.map((g) => g.codigo)).toEqual(["7"]);
    expect(r.grupos[0]).toMatchObject({ etiqueta: "7", n: null, corte: [] });
    expect(normalizarMapaPorGrupos(null).grupos).toEqual([]);
  });

  it("un error del motor llega como ApiError", async () => {
    responde({ ok: false, error: { code: "E_BAD_REQUEST", message: "Falta 'comparar'." } }, 400);
    await expect(apiTableroMapaPorGrupos({ bloque: "m1", comparar: "" })).rejects.toBeInstanceOf(ApiError);
  });
});
