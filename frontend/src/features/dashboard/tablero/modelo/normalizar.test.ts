import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CLAVES_DEL_MODELO,
  ErrorDeTablero,
  normalizarEstadoDelPaquete,
  normalizarFuente,
  normalizarIndiceDelPaquete,
  normalizarPaqueteLanzado,
  normalizarRespuestaResolver,
  normalizarResultado,
  normalizarResumenDelPaquete,
  normalizarTablero,
  tableroVacio,
} from "./normalizar";
import {
  ESTILOS_RECORRIDO,
  FORMAS_DE_CORTE,
  MAQUETAS,
  MEDIDAS,
  NIVELES_TERRITORIO,
  TIPOS_ANOTACION,
  TIPOS_BLOQUE,
  TRANSICIONES,
  type Paso,
  type Tablero,
} from "./tipos";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
/** Fixture compartido con testthat (`test-dashboard-tablero-modelo.R`). */
const FIXTURE_R = path.join(RAIZ, "api/tests/testthat/fixtures/tablero/documento-v1-completo.json");
/** El mismo documento tal como lo devuelve `GET /api/dashboard/tablero` (lo genera testthat). */
const FIXTURE_R_GET = path.join(RAIZ, "api/tests/testthat/fixtures/tablero/documento-v1-completo.get.json");
const MODELO_R = path.join(RAIZ, "api/R/dashboard_tablero_modelo.R");
const CAPAS_R = path.join(RAIZ, "api/R/dashboard_tablero_modelo_capas.R");
const CONTENEDORES_LIBRES = new Set(["aspecto", "interaccion", "animacion"]);

/** Lo que hace el serializador de la API (`serializer_unboxed_json(na = "null")`): cada null sale como {}. */
function formaDelGet(x: unknown): unknown {
  if (x === null) return {};
  if (Array.isArray(x)) return x.map(formaDelGet);
  if (typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, formaDelGet(v)]));
  return x;
}

/**
 * Lo que el normalizador devuelve de la forma del GET: el documento canónico, salvo
 * dentro de los contenedores libres, donde un null vuelve como {} (cabecera de normalizar.ts).
 */
function canonicoLeidoDelGet(x: unknown, dentroDeLibre = false): unknown {
  if (x === null) return dentroDeLibre ? {} : null;
  if (Array.isArray(x)) return x.map((v) => canonicoLeidoDelGet(v, dentroDeLibre));
  if (typeof x === "object") {
    return Object.fromEntries(
      Object.entries(x).map(([k, v]) => [k, canonicoLeidoDelGet(v, dentroDeLibre || CONTENEDORES_LIBRES.has(k))]),
    );
  }
  return x;
}

const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Lámina canónica: todas las claves de `.tablero_norm_paso`, con sus valores de partida. */
const paso = (p: Partial<Paso> & Pick<Paso, "id" | "maqueta">): Paso => ({
  pagina: null, foco: null, foco_b: null, item: null, filtro: [], filtro_a: [], filtro_b: [], comparar: null,
  titular: "", apoyo: "", nota: "", puntos: [], alinear: null, enfasis: null, anotaciones: [], construir: null,
  transicion: null, duracion: null, tramo: null, imagen: null, imagen_alt: "", division: null, mapa_modo: null,
  saltar_sin_cifra: false, ...p,
});

/** Documento con todas las partes de la ampliación, en forma canónica. */
const COMPLETO: Tablero = {
  schema: "tablero/v1",
  revision: 7,
  identidad: {
    titulo: "Encuesta de egresados 2026",
    subtitulo: "Resultados generales",
    logos: [{ id: "logo1", alt: "Logo del cliente" }],
  },
  tema: { modo: "claro", densidad: "comoda", radio: 12, paleta: "pulso", tipografia: "sistema", fondo: null },
  paletas: { acuerdo: { "1": "#b42318", "5": "#1a7f37" } },
  rotulos: { p1: "Satisfacción general", sexo: "Sexo" },
  excluidas: ["p99"],
  cortes: { variables: ["sexo", "facultad"], cruzar_dos: true, formas: { sexo: "segmentado", facultad: "desplegable" } },
  minimo_casos: { suprimir: 5, insuficiente: 30 },
  proteccion: "aviso",
  mostrar_casos: true,
  agrupaciones: {
    p1: [
      { id: "favorable", etiqueta: "De acuerdo", codigos: ["4", "5"] },
      { id: "_otros", etiqueta: "Otros", codigos: ["98"] },
    ],
  },
  territorio: { variable: "departamento", nivel: "departamento", ambitos: [{ codigo: "LIM", ubigeo: "15" }, { codigo: "ARE", ubigeo: "04" }] },
  paginas: [
    {
      id: "p_panorama",
      nombre: "Panorama",
      icono: "layout-template",
      filtro: null,
      bloques: [
        {
          id: "b_cifras",
          tipo: "fila_cifras",
          posicion: { col: 0, fila: 0, ancho: 12, alto: 3 },
          consulta: {
            medida: "frecuencia",
            variables: ["p1"],
            cruce: null,
            cortes: true,
            filtro: null,
            items: [
              { id: "c1", medida: "conteo", variables: [], codigo: null },
              { id: "c2", medida: "frecuencia", variables: ["p1"], codigo: "5" },
            ],
            comparar_total: false,
          },
          aspecto: { titulo: "Cifras clave", formato: { decimales: 1, condicional: null } },
          interaccion: {},
          animacion: { entrada: "sube", duracion: 400 },
        },
        {
          id: "b_barras",
          tipo: "barras",
          posicion: { col: 0, fila: 3, ancho: 6, alto: 6 },
          consulta: {
            medida: "frecuencia",
            variables: ["p1"],
            cruce: null,
            cortes: false,
            filtro: { variable: "sexo", codigo: "2" },
            items: [],
            comparar_total: true,
          },
          aspecto: { orden: "formulario" },
          interaccion: { filtra: true },
          animacion: {},
        },
        {
          id: "b_cruce",
          tipo: "cruce",
          posicion: { col: 6, fila: 3, ancho: 6, alto: 6 },
          consulta: {
            medida: "cruce",
            variables: ["p1"],
            cruce: "facultad",
            cortes: true,
            filtro: null,
            items: [],
            comparar_total: false,
          },
          aspecto: {},
          interaccion: {},
          animacion: {},
        },
        {
          id: "b_texto",
          tipo: "texto",
          posicion: { col: 0, fila: 9, ancho: 4, alto: 3 },
          consulta: null,
          aspecto: { titulo: "Nota", texto: "Texto del analista." },
          interaccion: {},
          animacion: {},
        },
      ],
    },
    {
      id: "p_mujeres",
      nombre: "Mujeres",
      icono: "users",
      filtro: { variable: "sexo", codigo: "2" },
      bloques: [],
    },
  ],
  vistas: [{ id: "v1", nombre: "Mujeres de Ingeniería", pagina: "p_panorama", filtro: [{ variable: "sexo", codigo: "2" }, { variable: "facultad", codigo: "ING" }] }],
  recorridos: [
    {
      id: "r1",
      nombre: "Presentación al cliente",
      estilo: "editorial",
      patron: { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" },
      pasos: [
        paso({ id: "s1", maqueta: "portada", titular: "Encuesta de egresados" }),
        paso({
          id: "s2",
          maqueta: "grafico",
          pagina: "p_panorama",
          foco: "b_cifras",
          item: "c2",
          filtro: [{ variable: "sexo", codigo: "1" }],
          titular: "Satisfacción por sexo",
          anotaciones: [{ id: "a1", tipo: "llamada", ancla: "5", ancla_fin: null, lado: null, nota: "La más alta", dx: 0, dy: 0 }],
          transicion: "fundido",
          duracion: 6,
          tramo: [0, 3],
          division: 0.5,
        }),
      ],
    },
  ],
  escalas: { confirmadas: ["acuerdo"], descartadas: ["motivos"] },
};

function falla(x: unknown, code: string): ErrorDeTablero {
  try {
    normalizarTablero(x);
  } catch (e) {
    expect(e).toBeInstanceOf(ErrorDeTablero);
    expect((e as ErrorDeTablero).code).toBe(code);
    return e as ErrorDeTablero;
  }
  throw new Error(`se esperaba ${code} y el documento pasó`);
}

const conBloque = (cambio: (b: Record<string, unknown>) => void): unknown => {
  const d = copia(COMPLETO) as unknown as { paginas: { bloques: Record<string, unknown>[] }[] };
  cambio(d.paginas[0].bloques[1]);
  return d;
};

/**
 * Los fixtures de R anteriores a la capa `escalas` (contrato E3, sección 8) y a la regla de las cifras
 * (sección 11) no las traen; el documento canónico siempre las lleva, con sus valores de partida si faltan.
 */
function conEscalas(x: unknown): unknown {
  const o = x as Record<string, unknown>;
  return {
    ...o,
    escalas: o.escalas ?? { confirmadas: [], descartadas: [] },
    proteccion: o.proteccion ?? "aviso",
    mostrar_casos: o.mostrar_casos ?? false,
  };
}

describe("normalizarTablero: el documento completo entra y sale igual", () => {
  it("fixture propio", () => {
    expect(normalizarTablero(copia(COMPLETO))).toEqual(COMPLETO);
  });

  it("es idempotente", () => {
    const una = normalizarTablero(copia(COMPLETO));
    expect(normalizarTablero(una)).toEqual(una);
  });

  it("fixture de R (documento-v1-completo.json), el mismo que lee testthat", () => {
    expect(existsSync(FIXTURE_R), FIXTURE_R).toBe(true);
    const crudo: unknown = JSON.parse(readFileSync(FIXTURE_R, "utf8"));
    expect(normalizarTablero(crudo)).toEqual(conEscalas(crudo));
  });

  // Forma del serializador general de la API (cada null como {}). Las rutas del tablero ya mandan null
  // (golden de abajo), pero el lector tolera las dos: un {} vale null salvo dentro de un contenedor libre.
  it("la forma con cada null como {} se lee como el documento canónico", () => {
    expect(normalizarTablero(formaDelGet(copia(COMPLETO)))).toEqual(canonicoLeidoDelGet(COMPLETO));
    const crudo: unknown = JSON.parse(readFileSync(FIXTURE_R, "utf8"));
    expect(normalizarTablero(formaDelGet(crudo))).toEqual(conEscalas(canonicoLeidoDelGet(crudo)));
  });

  // Golden de testthat: la respuesta de la ruta tal como sale del serializador del tablero. Manda null de
  // verdad, también dentro de los contenedores libres, así que el documento vuelve exactamente igual.
  it.runIf(existsSync(FIXTURE_R_GET))("golden de la forma del GET (documento-v1-completo.get.json)", () => {
    // Es la respuesta entera de la ruta, `{ok, documento}`, como la lee `apiTableroLeer`.
    const respuesta = JSON.parse(readFileSync(FIXTURE_R_GET, "utf8")) as { documento?: unknown };
    const canonico: unknown = JSON.parse(readFileSync(FIXTURE_R, "utf8"));
    expect(normalizarTablero(respuesta.documento)).toEqual(conEscalas(canonico));
  });

  it("null es el tablero vacío en la revisión 0, con todas las partes", () => {
    expect(normalizarTablero(null)).toEqual(tableroVacio());
    expect(normalizarTablero({})).toEqual(tableroVacio());
  });
});

describe("normalizarTablero: lee la forma en que Plumber serializa", () => {
  it("NULL de R como {}, list() como [] y escalares en arreglos de uno", () => {
    const d = normalizarTablero({
      schema: ["tablero/v1"],
      revision: [3],
      identidad: { titulo: ["Título"], subtitulo: "", logos: [] },
      tema: [],
      cortes: { variables: ["sexo"], cruzar_dos: [false], formas: [] },
      minimo_casos: { suprimir: [5], insuficiente: [30] },
      territorio: {},
      paginas: [
        {
          id: "p1",
          nombre: "Inicio",
          icono: "",
          filtro: {},
          bloques: [
            { id: "b1", tipo: "texto", posicion: { col: [0], fila: 0, ancho: 4, alto: 2 }, consulta: {}, aspecto: [], interaccion: [], animacion: [] },
            { id: "b2", tipo: "barras", posicion: { col: 4, fila: 0, ancho: 4, alto: 2 }, consulta: { medida: "frecuencia", variables: ["p1"], cruce: {}, cortes: true } },
          ],
        },
      ],
    });
    expect(d.revision).toBe(3);
    expect(d.identidad.titulo).toBe("Título");
    expect(d.tema).toEqual({});
    expect(d.territorio).toBeNull();
    expect(d.paginas[0].filtro).toBeNull();
    expect(d.paginas[0].bloques[0].consulta).toBeNull();
    expect(d.paginas[0].bloques[0].aspecto).toEqual({});
    expect(d.paginas[0].bloques[1].consulta).toEqual({
      medida: "frecuencia",
      variables: ["p1"],
      cruce: null,
      cortes: true,
      filtro: null,
      items: [],
      comparar_total: false,
    });
  });

  it("un valor nulo del tema (null, {} o []) se lee como null: R lo guarda y el GET lo devuelve como {}", () => {
    const d = normalizarTablero({ tema: { modo: {}, densidad: [], radio: null, paleta: "pulso" } });
    expect(d.tema).toEqual({ modo: null, densidad: null, radio: null, paleta: "pulso" });
  });

  it("limpia el texto libre como .bit_texto: sin control, sin bordes y con tope", () => {
    const d = normalizarTablero({ identidad: { titulo: `  Hola\u0007 mundo  `, subtitulo: "x".repeat(400) } });
    expect(d.identidad.titulo).toBe("Hola mundo");
    expect(d.identidad.subtitulo).toHaveLength(300);
  });

  it("una revisión inválida se lee como 0, como calc_int", () => {
    expect(normalizarTablero({ revision: -2 }).revision).toBe(0);
    expect(normalizarTablero({ revision: "x" }).revision).toBe(0);
  });
});

describe("normalizarTablero: lo que el modelo no conoce falla", () => {
  it("un campo desconocido en un bloque", () => {
    const e = falla(conBloque((b) => { b.formato = { decimales: 2 }; }), "E_TABLERO_INVALIDO");
    expect(e.campo).toBe("formato");
  });

  it("un campo desconocido en la página, en el primer nivel y en la posición", () => {
    const d = copia(COMPLETO) as unknown as { paginas: Record<string, unknown>[] };
    d.paginas[0].slug = "panorama";
    expect(falla(d, "E_TABLERO_INVALIDO").campo).toBe("slug");
    expect(falla({ ...copia(COMPLETO), plantilla: "panorama" }, "E_TABLERO_INVALIDO").campo).toBe("plantilla");
    falla(conBloque((b) => { b.posicion = { col: 0, fila: 3, ancho: 6, alto: 6, w: 6 }; }), "E_TABLERO_POSICION");
  });

  it("un campo desconocido en la consulta es E_TABLERO_CONSULTA", () => {
    const e = falla(conBloque((b) => { (b.consulta as Record<string, unknown>).texto = "x"; }), "E_TABLERO_CONSULTA");
    expect(e.campo).toBe("texto");
  });

  it("un pagina.filtro mal formado es E_TABLERO_CORTE, como .tablero_norm_par", () => {
    const sinCodigo = copia(COMPLETO) as unknown as { paginas: Record<string, unknown>[] };
    sinCodigo.paginas[1].filtro = { variable: "sexo" };
    falla(sinCodigo, "E_TABLERO_CORTE");
    const ajeno = copia(COMPLETO) as unknown as { paginas: Record<string, unknown>[] };
    ajeno.paginas[1].filtro = { variable: "sexo", codigo: "2", rotulo: "Mujer" };
    expect(falla(ajeno, "E_TABLERO_CORTE").campo).toBe("rotulo");
    const lista = copia(COMPLETO) as unknown as { paginas: Record<string, unknown>[] };
    lista.paginas[1].filtro = "sexo";
    falla(lista, "E_TABLERO_CORTE");
  });

  it("una vista que apunta a una página que no existe", () => {
    const d = copia(COMPLETO);
    d.vistas[0].pagina = "p_retirada";
    expect(falla(d, "E_TABLERO_INVALIDO").message).toBe("La página 'p_retirada' no existe en el tablero.");
  });

  it("una vista con un filtro no declarado o con dos filtros sin cruzar_dos", () => {
    const noDeclarado = copia(COMPLETO);
    noDeclarado.vistas[0].filtro = [{ variable: "edad", codigo: "1" }];
    falla(noDeclarado, "E_TABLERO_CORTE");
    const sinCruce = copia(COMPLETO);
    sinCruce.cortes.cruzar_dos = false;
    falla(sinCruce, "E_TABLERO_CORTE");
  });

  it("tipo de bloque, medida y forma de filtro fuera del catálogo", () => {
    falla(conBloque((b) => { b.tipo = "foda"; }), "E_TABLERO_TIPO_BLOQUE");
    falla(conBloque((b) => { (b.consulta as Record<string, unknown>).medida = "indicador"; }), "E_TABLERO_MEDIDA");
    const forma = copia(COMPLETO) as unknown as { cortes: { formas: Record<string, string> } };
    forma.cortes.formas.sexo = "deslizador";
    falla(forma, "E_TABLERO_INVALIDO");
    const ajena = copia(COMPLETO);
    ajena.cortes.formas = { edad: "fichas" };
    falla(ajena, "E_TABLERO_INVALIDO");
  });

  it("rejilla: fuera de las 12 columnas y bloques montados", () => {
    falla(conBloque((b) => { b.posicion = { col: 8, fila: 3, ancho: 6, alto: 6 }; }), "E_TABLERO_POSICION");
    falla(conBloque((b) => { b.posicion = { col: 3, fila: 3, ancho: 6, alto: 6 }; }), "E_TABLERO_SOLAPE");
    falla(conBloque((b) => { b.posicion = { col: 0.5, fila: 3, ancho: 6, alto: 6 }; }), "E_TABLERO_POSICION");
  });

  it("identificadores inválidos o repetidos", () => {
    falla(conBloque((b) => { b.id = "b cruce"; }), "E_TABLERO_INVALIDO");
    falla(conBloque((b) => { b.id = "b_cruce"; }), "E_TABLERO_ID_DUPLICADO");
    const paginas = copia(COMPLETO);
    paginas.paginas[1].id = "p_panorama";
    falla(paginas, "E_TABLERO_ID_DUPLICADO");
  });

  it("schema de otra versión, mínimo invertido y variables repetidas", () => {
    falla({ schema: "tablero/v2" }, "E_TABLERO_INVALIDO");
    falla({ minimo_casos: { suprimir: 30, insuficiente: 5 } }, "E_TABLERO_MINIMO");
    falla({ minimo_casos: { suprimir: 5, insuficiente: 30, tope: 2 } }, "E_TABLERO_MINIMO");
    falla({ cortes: { variables: ["sexo", "sexo"] } }, "E_TABLERO_CONSULTA");
  });

  it("regla de las cifras: ausente o null es aviso, sin casos; otro valor falla", () => {
    expect(normalizarTablero({}).proteccion).toBe("aviso");
    expect(normalizarTablero({ proteccion: null }).proteccion).toBe("aviso");
    expect(normalizarTablero({ proteccion: ["estricta"] }).proteccion).toBe("estricta");
    expect(normalizarTablero({}).mostrar_casos).toBe(false);
    expect(normalizarTablero({ mostrar_casos: [true] }).mostrar_casos).toBe(true);
    falla({ proteccion: "minimo" }, "E_TABLERO_INVALIDO");
    falla({ mostrar_casos: "si" }, "E_TABLERO_INVALIDO");
  });

  it("agrupaciones con un código en dos grupos o sin códigos", () => {
    const dos = copia(COMPLETO);
    dos.agrupaciones.p1[1].codigos = ["5"];
    falla(dos, "E_TABLERO_INVALIDO");
    const vacia = copia(COMPLETO);
    vacia.agrupaciones.p1[0].codigos = [];
    falla(vacia, "E_TABLERO_INVALIDO");
  });

  it("una lámina sin maqueta, con un campo desconocido o con referencias rotas", () => {
    const conPaso = (cambio: (p: Record<string, unknown>) => void): unknown => {
      const d = copia(COMPLETO) as unknown as { recorridos: { pasos: Record<string, unknown>[] }[] };
      cambio(d.recorridos[0].pasos[1]);
      return d;
    };
    falla(conPaso((p) => { delete p.maqueta; }), "E_TABLERO_INVALIDO");
    falla(conPaso((p) => { p.maqueta = "collage"; }), "E_TABLERO_INVALIDO");
    expect(falla(conPaso((p) => { p.corteA = []; }), "E_TABLERO_INVALIDO").campo).toBe("corteA");
    falla(conPaso((p) => { p.foco = "b_fantasma"; }), "E_TABLERO_INVALIDO");
    falla(conPaso((p) => { p.pagina = "p_mujeres"; }), "E_TABLERO_INVALIDO");
    falla(conPaso((p) => { p.item = "c9"; }), "E_TABLERO_INVALIDO");
    falla(conPaso((p) => { p.filtro = [{ variable: "edad", codigo: "1" }]; }), "E_TABLERO_CORTE");
    falla(conPaso((p) => { p.tramo = [3, 3]; }), "E_TABLERO_INVALIDO");
    falla(conPaso((p) => { p.division = 0.9; }), "E_TABLERO_INVALIDO");
    falla(conPaso((p) => { p.duracion = 1; }), "E_TABLERO_INVALIDO");
  });

  it("colores, agrupaciones reservadas y ubigeos se validan como en R", () => {
    const color = copia(COMPLETO);
    color.paletas.acuerdo["1"] = "rojo";
    falla(color, "E_TABLERO_INVALIDO");
    const reservada = copia(COMPLETO);
    reservada.agrupaciones.p1[0].id = "_favorable";
    falla(reservada, "E_TABLERO_INVALIDO");
    const ubigeo = copia(COMPLETO);
    if (ubigeo.territorio) ubigeo.territorio.ambitos[0].ubigeo = "150101";
    falla(ubigeo, "E_TABLERO_INVALIDO");
    const logo = copia(COMPLETO) as unknown as { identidad: { logos: Record<string, unknown>[] } };
    logo.identidad.logos[0].archivo = "logo.png";
    falla(logo, "E_TABLERO_INVALIDO");
  });

  it("las claves que faltan en una lámina y en el patrón toman sus valores de partida", () => {
    const d = normalizarTablero({
      paginas: [{ id: "p1", bloques: [] }],
      recorridos: [{ id: "r1", pasos: [{ id: "s1", maqueta: "portada", foco: {}, duracion: {} }] }],
    });
    expect(d.recorridos[0].estilo).toBe("editorial");
    expect(d.recorridos[0].patron).toEqual({ logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" });
    expect(d.recorridos[0].pasos[0]).toEqual(paso({ id: "s1", maqueta: "portada" }));
  });
});

describe("normalizarTablero: catálogos y claves iguales a los de R, en los dos sentidos", () => {
  const modelo = readFileSync(MODELO_R, "utf8");
  const capas = readFileSync(CAPAS_R, "utf8");
  const textos = (cuerpo: string): string[] => [...cuerpo.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  /** `NOMBRE <- c(...)` en cualquiera de los dos archivos. */
  const vector = (nombre: string): string[] => {
    const m = `${modelo}\n${capas}`.match(new RegExp(`(?:^|\\n)${nombre.replace(/\./g, "\\.")} <- c\\(([^)]*)\\)`));
    if (!m) throw new Error(`no encontré ${nombre} en R`);
    return textos(m[1]);
  };
  /** Nombres de un vector con nombres (`c(departamento = 2L, ...)`) o de una lista (`list(logo = ...)`). */
  const nombres = (nombre: string): string[] => {
    const m = capas.match(new RegExp(`\\n${nombre} <- (?:c|list)\\(([^)]*)\\)`));
    if (!m) throw new Error(`no encontré ${nombre} en R`);
    return [...m[1].matchAll(/([A-Za-z_]+)\s*=/g)].map((x) => x[1]);
  };
  /** Claves que exige `.tablero_exigir_claves(x, c(...), "<qué>")` en capas.R. */
  const exigidas = (que: string): string[] => {
    const m = capas.match(new RegExp(`exigir_claves\\(\\w+, c\\(([^)]*)\\), (?:sprintf\\()?"${que}`));
    if (!m) throw new Error(`no encontré las claves de ${que} en capas.R`);
    return textos(m[1]);
  };
  /** Claves de `setdiff(names(x), c(...))` dentro de la función `.tablero_norm_<parte>` de modelo.R. */
  const ajenasDe = (parte: string): string[] => {
    const cuerpo = modelo.split(/\n(?=\.tablero_\w+ <- function)/).find((f) => f.startsWith(`.tablero_norm_${parte} <- function`));
    const m = cuerpo?.match(/setdiff\(names\(x\), c\(([^)]*)\)\)/);
    if (!m) throw new Error(`no encontré las claves de .tablero_norm_${parte}`);
    return textos(m[1]);
  };
  const igual = (ts: readonly string[], r: string[]) => expect([...ts].sort()).toEqual([...r].sort());

  it("los extractores encuentran las listas (si dejan de casar, el test falla y no queda verde)", () => {
    expect(vector("TABLERO_TIPOS_BLOQUE").length).toBeGreaterThan(20);
    expect(vector(".TABLERO_CLAVES_PASO").length).toBeGreaterThan(20);
  });

  it("listas de valores", () => {
    igual(TIPOS_BLOQUE, vector("TABLERO_TIPOS_BLOQUE"));
    igual(MEDIDAS, vector("TABLERO_MEDIDAS"));
    igual(MAQUETAS, vector("TABLERO_MAQUETAS"));
    igual(ESTILOS_RECORRIDO, vector("TABLERO_ESTILOS_RECORRIDO"));
    igual(TRANSICIONES, vector("TABLERO_TRANSICIONES"));
    igual(TIPOS_ANOTACION, vector("TABLERO_ANOTACIONES"));
    igual(FORMAS_DE_CORTE, vector("TABLERO_FORMAS_FILTRO"));
    igual(NIVELES_TERRITORIO, nombres("TABLERO_NIVELES_TERRITORIO"));
  });

  it("listas de claves de cada parte del documento", () => {
    igual(CLAVES_DEL_MODELO.documento, vector(".TABLERO_CLAVES_DOCUMENTO"));
    igual(CLAVES_DEL_MODELO.pagina, vector(".TABLERO_CLAVES_PAGINA"));
    igual(CLAVES_DEL_MODELO.bloque, vector(".TABLERO_CLAVES_BLOQUE"));
    igual(CLAVES_DEL_MODELO.posicion, vector(".TABLERO_CLAVES_POSICION"));
    igual(CLAVES_DEL_MODELO.consulta, vector(".TABLERO_CLAVES_CONSULTA"));
    igual(CLAVES_DEL_MODELO.paso, vector(".TABLERO_CLAVES_PASO"));
    igual(CLAVES_DEL_MODELO.identidad, ajenasDe("identidad"));
    igual(CLAVES_DEL_MODELO.cortes, ajenasDe("cortes"));
    igual(CLAVES_DEL_MODELO.minimo, ajenasDe("minimo"));
    igual(CLAVES_DEL_MODELO.filtro, exigidas("El filtro"));
    igual(CLAVES_DEL_MODELO.logo, exigidas("Un logo"));
    igual(CLAVES_DEL_MODELO.agrupacion, exigidas("Una agrupación"));
    igual(CLAVES_DEL_MODELO.territorio, exigidas("El territorio"));
    igual(CLAVES_DEL_MODELO.ambito, exigidas("Un área del territorio"));
    igual(CLAVES_DEL_MODELO.item, exigidas("Un ítem de la consulta"));
    igual(CLAVES_DEL_MODELO.vista, exigidas("Una vista"));
    igual(CLAVES_DEL_MODELO.anotacion, exigidas("Una anotación"));
    igual(CLAVES_DEL_MODELO.escalas, exigidas("Las escalas"));
    igual(CLAVES_DEL_MODELO.recorrido, exigidas("Un recorrido"));
    igual(CLAVES_DEL_MODELO.patron, nombres("TABLERO_PATRON_DEFECTO"));
  });

  it("ninguna lista de claves de TypeScript queda sin su par en R", () => {
    expect(Object.keys(CLAVES_DEL_MODELO).sort()).toEqual(
      ["agrupacion", "ambito", "anotacion", "bloque", "consulta", "cortes", "documento", "filtro", "identidad", "item",
        "logo", "minimo", "pagina", "paso", "patron", "posicion", "recorrido", "territorio", "vista", "escalas"].sort(),
    );
  });
});

describe("normalizarTablero: tolerancias alineadas con R", () => {
  it("un filtro suelto donde va la lista de filtros falla, como .tablero_arreglo", () => {
    const d = copia(COMPLETO) as unknown as { vistas: Record<string, unknown>[] };
    d.vistas[0].filtro = { variable: "sexo", codigo: "2" };
    falla(d, "E_TABLERO_INVALIDO");
  });

  it("un {} en el patrón, el estilo o un desplazamiento falla: solo la ausencia toma el valor de partida", () => {
    const conRecorrido = (cambio: (r: Record<string, unknown>) => void): unknown => {
      const d = copia(COMPLETO) as unknown as { recorridos: Record<string, unknown>[] };
      cambio(d.recorridos[0]);
      return d;
    };
    falla(conRecorrido((r) => { r.estilo = {}; }), "E_TABLERO_INVALIDO");
    falla(conRecorrido((r) => { r.patron = { logo: {} }; }), "E_TABLERO_INVALIDO");
    falla(conRecorrido((r) => {
      ((r.pasos as Record<string, unknown>[])[1].anotaciones as Record<string, unknown>[])[0].dx = {};
    }), "E_TABLERO_INVALIDO");
  });
});

// --- Resultado -------------------------------------------------------------------

const RESULTADO_R = {
  medida: "frecuencia",
  variables: ["p1"],
  cruce: null,
  corte: [{ variable: "sexo", codigo: "2" }],
  ponderado: true,
  escala: "proporcion",
  orden_filas: "cuestionario",
  proporciones_suman_uno: true,
  base: 412,
  avisos: [{ codigo: "fila_sin_codigo", mensaje: "Una fila no tiene código.", etiquetas: ["Otro"] }],
  celdas: [
    { codigo: "1", etiqueta: "Nada", segmento_codigo: null, segmento_etiqueta: null, valor: 0.12, n: 50, denominador: 412, estado: "publicable" },
    { codigo: "2", etiqueta: "Poco", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "suprimida" },
    { codigo: null, etiqueta: "Otro", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: 12, denominador: 20, estado: "base_insuficiente" },
  ],
};

describe("normalizarResultado", () => {
  it("lee la forma de .tablero_resolver_consulta", () => {
    const r = normalizarResultado(RESULTADO_R);
    expect(r).not.toBeNull();
    expect(r?.base).toBe(412);
    expect(r?.corte).toEqual([{ variable: "sexo", codigo: "2" }]);
    expect(r?.celdas[0]).toMatchObject({ valor: 0.12, n: 50, estado: "publicable", valor_total: null, diferencia: null });
    expect(r?.celdas[2]).toMatchObject({ codigo: null, valor: null, n: 12, denominador: 20, estado: "base_insuficiente" });
    expect(r?.avisos[0]).toEqual({ codigo: "fila_sin_codigo", mensaje: "Una fila no tiene código.", etiquetas: ["Otro"], codigos: [], casos: null });
    expect(r?.partes).toEqual([]);
  });

  it("un bloque sin consulta (NULL de R como {}) no tiene resultado", () => {
    expect(normalizarResultado({})).toBeNull();
    expect(normalizarResultado(null)).toBeNull();
  });

  it("la respuesta con ficha: true trae la Ficha técnica como resultado de medida ficha", () => {
    const r = normalizarRespuestaResolver({
      revision: 3, resultados: {}, consultas: {},
      ficha: { casos: 1283, base: "principal", ponderado: false, ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null }, tipo: "territorial", campo: { inicio: "2026-03-02", fin: "2026-03-21" }, universo: null, minimo_casos: { suprimir: 5, insuficiente: 30 }, faltan: ["universo"] },
    });
    expect(r.ficha?.medida).toBe("ficha");
    expect(r.ficha?.base).toBe(1283);
    expect(r.ficha?.ficha?.casos).toBe(1283);
    expect(normalizarRespuestaResolver({ revision: 3, resultados: {}, consultas: {} }).ficha).toBeUndefined();
  });

  it("modo aviso: celdas publicables sin casos, aviso de base pequeña con su umbral y base 0 sin celdas", () => {
    const r = normalizarResultado({
      ...RESULTADO_R,
      base: 22,
      celdas: [{ codigo: "1", etiqueta: "Sí", valor: 0.6364, n: null, denominador: null, estado: "publicable" }],
      avisos: [{ codigo: "base_pequena", mensaje: "Base pequeña", base: 22, umbral: 30 }],
    });
    expect(r?.celdas[0]).toMatchObject({ valor: 0.6364, n: null, denominador: null, estado: "publicable" });
    expect(r?.avisos[0]).toMatchObject({ codigo: "base_pequena", base: 22, umbral: 30 });
    const vacio = normalizarResultado({ ...RESULTADO_R, base: 0, celdas: [], avisos: [{ codigo: "sin_casos", mensaje: "" }] });
    expect(vacio?.base).toBe(0);
    expect(vacio?.celdas).toEqual([]);
    expect(vacio?.avisos.map((a) => a.codigo)).toEqual(["sin_casos"]);
  });

  it("una celda que no es publicable nunca conserva su valor (fail-closed)", () => {
    const r = normalizarResultado({
      ...RESULTADO_R,
      celdas: [
        { codigo: "2", etiqueta: "Poco", valor: 0.01, n: 3, denominador: 412, estado: "suprimida" },
        { codigo: "3", etiqueta: "Algo", valor: 0.5, n: 12, denominador: 20, estado: "base_insuficiente", valor_total: 0.4, diferencia: 0.1 },
      ],
    });
    expect(r?.celdas[0]).toMatchObject({ valor: null, n: null, denominador: null, estado: "suprimida" });
    // El total del estudio es publicable por sí mismo (revisión metodológica, S2): se conserva aunque la celda
    // filtrada no lo sea. La diferencia sí cae, porque necesita las dos cifras.
    expect(r?.celdas[1]).toMatchObject({ valor: null, n: 12, valor_total: 0.4, diferencia: null });
  });

  it("un estado de celda desconocido queda en error explícito, sin cifra y con aviso", () => {
    const r = normalizarResultado({ ...RESULTADO_R, celdas: [{ codigo: "1", etiqueta: "Nada", valor: 0.2, n: 40, denominador: 200, estado: "redondeada" }] });
    expect(r?.celdas[0]).toMatchObject({ estado: "error", estado_crudo: "redondeada", valor: null, n: null, denominador: null });
    expect(r?.avisos.map((a) => a.codigo)).toContain("estado_desconocido");
  });

  it("comparar con el total y partes por variable", () => {
    const r = normalizarResultado({
      ...RESULTADO_R,
      celdas: [{ codigo: "1", etiqueta: "Nada", valor: 0.2, n: 80, denominador: 400, estado: "publicable", valor_total: 0.15, diferencia: 0.05 }],
      partes: [{ clave: "p2", resultado: { ...RESULTADO_R, variables: ["p2"] } }],
    });
    expect(r?.celdas[0]).toMatchObject({ valor_total: 0.15, diferencia: 0.05 });
    expect(r?.partes[0].clave).toBe("p2");
    expect(r?.partes[0].resultado.variables).toEqual(["p2"]);
  });

  it("una medida o una escala que esta versión no conoce lanza", () => {
    expect(() => normalizarResultado({ ...RESULTADO_R, medida: "indicador" })).toThrow(ErrorDeTablero);
    expect(() => normalizarResultado({ ...RESULTADO_R, escala: "rango" })).toThrow(ErrorDeTablero);
  });

  it("respuesta de resolver: resultados por bloque, null en los bloques sin consulta y [] como objeto vacío", () => {
    const r = normalizarRespuestaResolver({ ok: true, revision: 4, resultados: { b1: RESULTADO_R, b2: {} }, consultas: [] });
    expect(r.revision).toBe(4);
    expect(r.resultados.b2).toBeNull();
    expect(r.resultados.b1?.base).toBe(412);
    expect(r.consultas).toEqual({});
  });
});

describe("normalizarFuente", () => {
  it("lee las variables y sus categorías de filtro", () => {
    const f = normalizarFuente({
      ok: true,
      base: "principal",
      bases: ["principal"],
      casos: { cuentan: 420, con_peso: 418 },
      ponderado: false,
      variables: [
        { variable: "sexo", etiqueta: "Sexo", tipo: "unica", opciones: [{ codigo: "1", etiqueta: "Hombre" }], sirve_como_corte: true, categorias: [{ codigo: "1", etiqueta: "Hombre", n: 200, menos_del_minimo: false }, { codigo: "9", etiqueta: null, n: 2, menos_del_minimo: true }] },
        { variable: "p1", etiqueta: "Satisfacción", tipo: "unica", ordinal: true, lista: "acuerdo", seccion: { id: "s2", etiqueta: "Servicios" }, seccion_raiz: { id: "s1", etiqueta: "Atención" }, bateria: 3, opciones: [], sirve_como_corte: true, categorias: [] },
        { variable: "fecha", etiqueta: "Fecha", tipo: "fecha", opciones: [], sirve_como_corte: false, categorias: [] },
      ],
      avisos: [],
    });
    expect(f.casos).toEqual({ cuentan: 420, con_peso: 418 });
    expect(f.variables.map((v) => v.variable)).toEqual(["sexo", "p1"]);
    expect(f.variables[0].categorias[1]).toEqual({ codigo: "9", etiqueta: null, n: 2, menos_del_minimo: true });
    expect(f.variables[1]).toMatchObject({ tipo: "escala", ordinal: true, lista: "acuerdo", seccion: { id: "s2", etiqueta: "Servicios" }, seccion_raiz: { id: "s1", etiqueta: "Atención" }, contexto: null, bateria: 3 });
    // `ordinal: null` (la lista no lo declara) no vuelve escala a la pregunta, y `seccion: null` queda null.
    expect(f.variables[0]).toMatchObject({ tipo: "unica", ordinal: null, seccion: null, seccion_raiz: null, bateria: 1 });
    expect(f.avisos).toEqual([expect.objectContaining({ codigo: "tipo_desconocido", etiquetas: ["fecha"] })]);
  });
});

describe("paquete", () => {
  it("resumen previo", () => {
    expect(normalizarResumenDelPaquete({
      ok: true, paginas: 2, bloques: 9, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 3, tope: 1000,
      pasa_tope: false, archivos_de_datos: 6, peso_estimado_bytes: 38093, segundos_estimados: 2.5,
    })).toMatchObject({
      paginas: 2, bloques: 9, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 3, tope: 1000,
      pasa_tope: false, archivos_de_datos: 6, peso_estimado_bytes: 38093, segundos_estimados: 2.5,
      viaja: { paginas: 2, bloques: 9, recorridos: 0, pasos: 0, imagenes: 0, geo: false, visor: false },
      efecto: null, recorridos: { total: 0 }, omitidos: [],
    });
  });

  it("resumen previo con lo que viaja, el efecto en el estudio, los recorridos y lo omitido (contrato E8, 13.7)", () => {
    const r = normalizarResumenDelPaquete({
      ok: true, paginas: 1, bloques: 2, filtros: { variables: ["M5_district", "E2_sex"], cruzar_dos: true, formas: {} },
      estados: 28, tope: 1000, pasa_tope: false, archivos_de_datos: 28, archivos_js: 29, peso_estimado_bytes: 275251, segundos_estimados: 5.4,
      viaja: { paginas: 1, bloques: 2, recorridos: 1, pasos: 3, imagenes: 1, geo: true, visor: false },
      efecto: { modo: "aviso", grupos: 27, umbral: 30, suprimir: null, base_pequena: 8, sin_casos: 0, completas: null, base_insuficiente: null, sin_publicar: null },
      recorridos: { total: 1, recorridos: [{ recorrido: "r1", pasos: [{ paso: "s1", avisos: [{ codigo: "ancla_huerfana" }] }] }] },
      omitidos: [{ pagina: "p1", bloque: "b3", corte: [{ variable: "E2_sex", codigo: "1" }, { variable: "M5_district", codigo: "ate" }] }],
    });
    expect(r.archivos_js).toBe(29);
    expect(r.viaja).toEqual({ paginas: 1, bloques: 2, recorridos: 1, pasos: 3, imagenes: 1, geo: true, visor: false });
    expect(r.efecto).toEqual({ modo: "aviso", grupos: 27, umbral: 30, suprimir: null, base_pequena: 8, sin_casos: 0, completas: null, base_insuficiente: null, sin_publicar: null });
    expect(r.recorridos.total).toBe(1);
    expect(r.omitidos).toEqual([{ pagina: "p1", bloque: "b3", corte: [{ variable: "E2_sex", codigo: "1" }, { variable: "M5_district", codigo: "ate" }] }]);
  });

  it("paquete lanzado: sin job_id es un error de forma", () => {
    expect(normalizarPaqueteLanzado({ ok: true, job_id: "j1", kind: "dashboard.tablero_paquete" })).toEqual({ job_id: "j1", kind: "dashboard.tablero_paquete" });
    expect(() => normalizarPaqueteLanzado({ ok: true })).toThrow(ErrorDeTablero);
  });

  it("índice y archivo de datos", () => {
    const indice = normalizarIndiceDelPaquete({
      schema: "paquete/v1", generado: "2026-11-20T12:00:00Z", visor: false,
      resumen: {
        paginas: 1, bloques: 2, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 1, completos: 1, base_insuficiente: 0, sin_publicar: 0,
        categorias: [
          { variable: "sexo", etiqueta: "¿Cuál es su sexo?", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "9", etiqueta: null }] },
          { variable: "edad", categorias: [] },
        ],
      },
      carpetas: ["recursos"], recursos: [], archivos: [{ ruta: "tablero.json", clase: "documento", bytes: 1200 }], peso_total_bytes: 1200,
    });
    expect(indice.archivos).toEqual([{ ruta: "tablero.json", clase: "documento", bytes: 1200 }]);
    // Los recursos son objetos desde E4 (logos) y E6 (contornos); un texto suelto de un paquete anterior es su ruta.
    const conRecursos = normalizarIndiceDelPaquete({
      schema: "paquete/v1", resumen: {}, archivos: [],
      recursos: [
        { id: "8f0c", archivo: "recursos/8f0c.png", tipo: "png", ext: "png", ancho: 120, alto: 40 },
        { id: "geo", archivo: "recursos/geo.json", tipo: "geo", ext: "json", ancho: null, alto: null },
        "recursos/viejo.jpg",
      ],
    });
    expect(conRecursos.recursos).toEqual([
      { id: "8f0c", archivo: "recursos/8f0c.png", tipo: "png", ext: "png", ancho: 120, alto: 40 },
      { id: "geo", archivo: "recursos/geo.json", tipo: "geo", ext: "json", ancho: null, alto: null },
      { id: "viejo", archivo: "recursos/viejo.jpg", tipo: null, ext: "jpg", ancho: null, alto: null },
    ]);
    expect(indice.resumen.categorias).toEqual([
      { variable: "sexo", etiqueta: "¿Cuál es su sexo?", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "9", etiqueta: null }] },
      { variable: "edad", etiqueta: null, categorias: [] },
    ]);
    expect(() => normalizarIndiceDelPaquete({ schema: "paquete/v2" })).toThrow(ErrorDeTablero);
    const estado = normalizarEstadoDelPaquete({ pagina: "p1", corte: [], resultados: [{ bloque: "b1", resultado: RESULTADO_R }, { bloque: "b2", resultado: {} }] });
    expect(estado.resultados.b1?.base).toBe(412);
    expect(estado.resultados.b2).toBeNull();
  });
});

describe("el modelo es puro", () => {
  it("ningún archivo de modelo/ importa fuera de su carpeta", () => {
    const fuentes = readdirSync(aqui).filter((f) => /\.ts$/.test(f) && !/\.test\.ts$/.test(f));
    expect(fuentes).toEqual(expect.arrayContaining(["tipos.ts", "normalizar.ts", "catalogo.ts", "contratoVista.ts"]));
    const ajenos = fuentes.flatMap((f) =>
      [...readFileSync(path.join(aqui, f), "utf8").matchAll(/from\s+["']([^"']+)["']/g)]
        .map((m) => m[1])
        .filter((spec) => !spec.startsWith("./"))
        .map((spec) => `${f}: ${spec}`),
    );
    expect(ajenos).toEqual([]);
  });
});
