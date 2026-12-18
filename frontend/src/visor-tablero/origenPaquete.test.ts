import { afterEach, describe, expect, it, vi } from "vitest";
import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import type { Bloque, CategoriasDeFiltro, Pagina, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { rotuloDelFiltro } from "../features/dashboard/tablero/vista/BarraFiltros";
import { ArchivoAusente, desdeSegmento, filtroDeRuta, filtrosDeLaBarra, lectorPorFetch, origenDelPaquete, rutaDeEstado, segmento, type LectorDeArchivos } from "./origenPaquete";

const consulta = (variables: string[], cortes = true) => ({ medida: "frecuencia" as const, variables, cruce: null, cortes, filtro: null, items: [], comparar_total: false, base_datos: null });
const bloque = (id: string, variables: string[], cortes = true): Bloque => ({
  id,
  tipo: "barras",
  posicion: { col: 0, fila: 0, ancho: 4, alto: 4 },
  consulta: consulta(variables, cortes),
  aspecto: {},
  interaccion: {},
  animacion: {},
});
const pagina: Pagina = { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [bloque("edu", ["M3_edu"]), bloque("emp", ["M4"], false), bloque("sexo", ["E2_sex"])] };
const tablero: Tablero = { ...tableroVacio(), rotulos: { default: { E2_sex: "Sexo" } }, cortes: { variables: ["E2_sex", "M3_edu"], cruzar_dos: true, formas: { E2_sex: "segmentado" } }, paginas: [pagina] };

const resultado = (codigo: string, etiqueta: string, corte: { variable: string; codigo: string }[] = []) => ({
  medida: "frecuencia",
  variables: ["x"],
  cruce: null,
  corte,
  ponderado: false,
  escala: "proporcion",
  orden_filas: "cuestionario",
  proporciones_suman_uno: true,
  base: 100,
  avisos: [],
  celdas: [{ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor: 1, n: 100, denominador: 100, estado: "publicable" }],
});

describe("nombres de archivo del paquete, iguales a los de R", () => {
  it("segmento: letras, dígitos, guion y guion bajo tal cual; lo demás como ~ y su byte en hexadecimal", () => {
    expect(segmento("E2_sex")).toBe("E2_sex");
    expect(segmento("Han aumentado")).toBe("Han~20aumentado");
    expect(segmento("año")).toBe("a~C3~B1o");
    expect(desdeSegmento("a~C3~B1o")).toBe("año");
  });

  it("ruta de un estado: sin filtro, uno y dos en el orden de los filtros declarados", () => {
    expect(rutaDeEstado("p1", [], ["E2_sex"])).toBe("datos/p1/todos.json");
    expect(rutaDeEstado("p1", [{ variable: "E2_sex", codigo: "1" }], ["E2_sex"])).toBe("datos/p1/E2_sex=1.json");
    expect(rutaDeEstado("p1", [{ variable: "M3_edu", codigo: "2" }, { variable: "E2_sex", codigo: "1" }], ["E2_sex", "M3_edu"])).toBe(
      "datos/p1/E2_sex=1+M3_edu=2.json",
    );
    expect(filtroDeRuta("datos/p1/M5_district=ate.json")).toEqual({ pagina: "p1", filtro: { variable: "M5_district", codigo: "ate" } });
    expect(filtroDeRuta("datos/p1/E2_sex=1+M3_edu=2.json")).toBeNull();
  });

  it("ruta de un estado con varias opciones: comas en orden ASCII, como el motor", () => {
    const smp = { variable: "M5_district", codigo: "smp" };
    const ate = { variable: "M5_district", codigo: "ate" };
    const sexo = { variable: "E2_sex", codigo: "1" };
    expect(rutaDeEstado("p1", [smp, ate], ["M5_district", "E2_sex"])).toBe("datos/p1/M5_district=ate,smp.json");
    expect(rutaDeEstado("p1", [sexo, smp, ate], ["M5_district", "E2_sex"])).toBe("datos/p1/M5_district=ate,smp+E2_sex=1.json");
    // Códigos con caracteres fuera de [A-Za-z0-9_-] se escriben con "~XX" antes de ordenar.
    expect(rutaDeEstado("p1", [{ variable: "dep", codigo: "b" }, { variable: "dep", codigo: "A b" }], ["dep"])).toBe("datos/p1/dep=A~20b,b.json");
    expect(filtroDeRuta("datos/p1/M5_district=ate,smp.json")).toBeNull();
  });
});

describe("origen del paquete", () => {
  it("cada bloque lee el estado que pide: el que no responde y el de la propia variable leen todos.json", async () => {
    const leidos: string[] = [];
    const archivos: Record<string, unknown> = {
      "datos/p1/todos.json": { pagina: "p1", corte: [], resultados: [{ bloque: "emp", resultado: resultado("t", "Total") }, { bloque: "sexo", resultado: resultado("1", "Hombre") }] },
      "datos/p1/E2_sex=1.json": { pagina: "p1", corte: [{ variable: "E2_sex", codigo: "1" }], resultados: [{ bloque: "edu", resultado: resultado("2", "Secundaria", [{ variable: "E2_sex", codigo: "1" }]) }] },
    };
    const leer: LectorDeArchivos = async (ruta) => {
      leidos.push(ruta);
      if (!(ruta in archivos)) throw new ArchivoAusente(ruta);
      return archivos[ruta];
    };
    const r = await origenDelPaquete(leer, tablero).resultadosDePagina(pagina, [{ variable: "E2_sex", codigo: "1" }]);
    expect(r.edu?.corte).toEqual([{ variable: "E2_sex", codigo: "1" }]);
    expect(r.emp?.celdas[0].etiqueta).toBe("Total");
    expect(r.sexo?.celdas[0].etiqueta).toBe("Hombre");
    expect([...new Set(leidos)].sort()).toEqual(["datos/p1/E2_sex=1.json", "datos/p1/todos.json"]);
  });

  it("la ficha técnica, sin consulta, se lee de todos.json con cualquier filtro (contrato E8, 13.9)", async () => {
    const ficha: Bloque = { ...bloque("ficha", []), tipo: "ficha_tecnica", consulta: null };
    const texto: Bloque = { ...bloque("txt", []), tipo: "texto", consulta: null };
    const conFicha: Pagina = { ...pagina, bloques: [ficha, texto] };
    const leidos: string[] = [];
    const leer: LectorDeArchivos = async (ruta) => {
      leidos.push(ruta);
      if (ruta !== "datos/p1/todos.json") throw new ArchivoAusente(ruta);
      return { pagina: "p1", corte: [], resultados: [{ bloque: "ficha", resultado: { ...resultado("t", "Total"), medida: "ficha", ficha: { casos: 1283 } } }] };
    };
    const r = await origenDelPaquete(leer, { ...tablero, paginas: [conFicha] }).resultadosDePagina(conFicha, [{ variable: "E2_sex", codigo: "1" }]);
    expect(r.ficha).not.toBeNull();
    expect(r.txt).toBeNull();
    expect([...new Set(leidos)]).toEqual(["datos/p1/todos.json"]);
  });

  it("un estado que el paquete no trae llega como error, con la ruta", async () => {
    const leer: LectorDeArchivos = async (ruta) => {
      throw new ArchivoAusente(ruta);
    };
    await expect(origenDelPaquete(leer, tablero).resultadosDePagina(pagina, [])).rejects.toThrow("El paquete no trae el archivo datos/p1/todos.json.");
  });

  it("filtros de la barra: códigos de los archivos y etiquetas de un bloque sin filtro, emparejadas por código", () => {
    const indice = {
      schema: "paquete/v1" as const,
      generado: "",
      visor: false,
      resumen: { paginas: 1, bloques: 3, filtros: { variables: ["E2_sex", "M3_edu"], cruzar_dos: true }, estados: 3, completos: 3, base_insuficiente: 0, sin_publicar: 0, categorias: [] as CategoriasDeFiltro[] },
      carpetas: [],
      recursos: [],
      listas: [],
      archivos: ["tablero.json", "datos/p1/todos.json", "datos/p1/E2_sex=1.json", "datos/p1/E2_sex=2.json", "datos/p1/M3_edu=1.json", "datos/p1/E2_sex=1+M3_edu=1.json"].map((ruta) => ({ ruta, clase: "datos", bytes: 1 })),
      peso_total_bytes: 1,
    };
    const sinFiltro = { sexo: null, edu: null, emp: null } as Record<string, null>;
    const conSexo = { ...sinFiltro, sexo: resultadoNormal("1", "Hombre") };
    const barra = filtrosDeLaBarra({ tablero, indice }, conSexo, pagina);
    expect(barra[0]).toEqual({ variable: "E2_sex", rotulo: "Sexo", forma: "segmentado", categorias: [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "2" }] });
    expect(barra[1].categorias).toEqual([{ codigo: "1", etiqueta: "1" }]);

    // Con las categorías publicadas en el índice, mandan ellas (orden y etiqueta); null se completa con el bloque.
    const conIndice = {
      ...indice,
      resumen: {
        ...indice.resumen,
        categorias: [
          { variable: "E2_sex", etiqueta: "¿Cuál es su sexo?", categorias: [{ codigo: "2", etiqueta: "Mujer" }, { codigo: "1", etiqueta: null }, { codigo: "3", etiqueta: "Otros" }] },
          { variable: "M3_edu", etiqueta: "¿Cuál es el nivel educativo más alto que ha completado?", categorias: [{ codigo: "1", etiqueta: "Primaria o menos" }] },
        ],
      },
    };
    const barra2 = filtrosDeLaBarra({ tablero, indice: conIndice }, conSexo, pagina);
    expect(barra2[0].categorias).toEqual([{ codigo: "2", etiqueta: "Mujer" }, { codigo: "1", etiqueta: "Hombre" }, { codigo: "3", etiqueta: "Otros" }]);
    expect(barra2[1].categorias).toEqual([{ codigo: "1", etiqueta: "Primaria o menos" }]);
    // El enunciado publicado es el del filtro: el rótulo del documento manda a la vista, el enunciado va al puntero.
    expect(barra2[0]).toMatchObject({ rotulo: "Sexo", enunciado: "¿Cuál es su sexo?" });
    // Sin rótulo en el documento, la barra recibe el enunciado y lo recorta (modelo/rotulos.ts).
    expect(barra2[1]).toMatchObject({ rotulo: "¿Cuál es el nivel educativo más alto que ha completado?", enunciado: "¿Cuál es el nivel educativo más alto que ha completado?" });
    expect(rotuloDelFiltro(barra2[1])).toEqual({ corto: "Nivel educativo más alto", completo: "¿Cuál es el nivel educativo más alto que ha completado?" });

    // Con etiqueta null, el respaldo es el título de un bloque de esa misma pregunta.
    const paginaConTitulo: Pagina = { ...pagina, bloques: pagina.bloques.map((b) => (b.id === "edu" ? { ...b, aspecto: { titulo: "¿Qué estudios tiene?" } } : b)) };
    const sinEtiqueta = { ...conIndice, resumen: { ...conIndice.resumen, categorias: conIndice.resumen.categorias.map((c) => ({ ...c, etiqueta: null })) } };
    expect(filtrosDeLaBarra({ tablero, indice: sinEtiqueta }, conSexo, paginaConTitulo)[1].enunciado).toBe("¿Qué estudios tiene?");
  });
});

function resultadoNormal(codigo: string, etiqueta: string) {
  return {
    medida: "frecuencia" as const,
    variables: ["E2_sex"],
    cruce: null,
    corte: [],
    ponderado: false,
    escala: "proporcion" as const,
    orden_filas: "cuestionario",
    proporciones_suman_uno: true,
    base: 100,
    avisos: [],
    celdas: [{ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor: 1, n: 100, denominador: 100, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null }],
    partes: [],
    grupos: [],
    total: null,
    codigos: [],
  };
}

describe("contornos del mapa en el paquete (E6)", () => {
  it("lee recursos/geo.json si está y da null si el paquete no lo trae", async () => {
    const { geoDelPaquete, ArchivoAusente: Ausente } = await import("./origenPaquete");
    const geo = { nivel: "distrito", vista: [-77.2, -12.2, -76.8, -11.9], areas: [{ ubigeo: "150103", nombre: "ATE", estudio: true, codigo: "ate", contorno: "limite", centro: [-76.9, -12], anillos: [[-77, -12, -76.9, -12, -76.9, -12.1]] }], avisos: [] };
    const conGeo = await geoDelPaquete(async (ruta) => (ruta === "recursos/geo.json" ? geo : null));
    expect(conGeo?.areas[0].codigo).toBe("ate");
    expect(await geoDelPaquete(async (ruta) => Promise.reject(new Ausente(ruta)))).toBeNull();
  });
});

describe("recursos del paquete en el visor (E8)", () => {
  it("imágenes por id desde el índice, sin los contornos; contornos desde su recurso", async () => {
    const { imagenesDelPaquete, rutaDeGeo, paginaConTerritorio } = await import("./origenPaquete");
    const indice = {
      schema: "paquete/v1" as const, generado: "", visor: true,
      resumen: { paginas: 1, bloques: 1, filtros: { variables: [], cruzar_dos: false }, estados: 1, completos: 1, base_insuficiente: 0, sin_publicar: 0, categorias: [] },
      carpetas: ["recursos"],
      recursos: [
        { id: "8f0c", archivo: "recursos/8f0c.png", tipo: "png", ext: "png", ancho: 120, alto: 40 },
        { id: "geo", archivo: "recursos/geo.json", tipo: "geo", ext: "json", ancho: null, alto: null },
      ],
      listas: [],
      archivos: [], peso_total_bytes: 0,
    };
    expect(imagenesDelPaquete(indice)).toEqual({ "8f0c": "recursos/8f0c.png" });
    expect(rutaDeGeo(indice)).toBe("recursos/geo.json");
    expect(rutaDeGeo(null)).toBe("recursos/geo.json");
    // Las áreas ordenadas también leen los contornos (12.6), no solo los mapas.
    expect(paginaConTerritorio({ ...pagina, bloques: [{ ...bloque("a", ["M5"]), tipo: "areas" }] })).toBe(true);
    expect(paginaConTerritorio(pagina)).toBe(false);
  });
});

describe("lector por fetch, con el paquete servido en Cloudflare", () => {
  afterEach(() => vi.unstubAllGlobals());

  const pedidas = () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: URL | string) => {
      urls.push(String(u));
      return new Response("{}", { status: 200 });
    }));
    return urls;
  };

  it("codifica cada segmento: pide E2_sex%3D1.json y deja escena~e13.json igual", async () => {
    const urls = pedidas();
    const leer = lectorPorFetch("https://resultados-2026-k3f9qa.ejemplo.workers.dev/");
    await leer("datos/p1/E2_sex=1.json");
    await leer("datos/_recorridos/r1/escena~e13.json");
    await leer("datos/p1/M5_a+b.json");
    expect(urls).toEqual([
      "https://resultados-2026-k3f9qa.ejemplo.workers.dev/datos/p1/E2_sex%3D1.json",
      "https://resultados-2026-k3f9qa.ejemplo.workers.dev/datos/_recorridos/r1/escena~e13.json",
      "https://resultados-2026-k3f9qa.ejemplo.workers.dev/datos/p1/M5_a%2Bb.json",
    ]);
  });

  it("un 404 sigue siendo un archivo ausente", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    await expect(lectorPorFetch("https://x.ejemplo.workers.dev/")("datos/p1/E2_sex=9.json")).rejects.toBeInstanceOf(ArchivoAusente);
  });
});

describe("imágenes del paquete abierto desde el disco (copias `.js` del motor)", () => {
  it("usa el data URI que dejó la copia y, sin ella, la ruta de la imagen", async () => {
    const { recursosDelDisco } = await import("./origenPaquete");
    // Las dos copias ya cargadas: no hace falta un documento donde sumar el `<script>`.
    const ventana = { __TABLERO_RECURSOS: { "recursos/logo.png": "data:image/png;base64,AAAA", "recursos/roto.png": "no es una imagen" } } as unknown as Parameters<typeof recursosDelDisco>[2];
    const indice = { recursos: [
      { id: "logo", archivo: "recursos/logo.png", tipo: "imagen", ext: "png" },
      { id: "roto", archivo: "recursos/roto.png", tipo: "imagen", ext: "png" },
      { id: "geo", archivo: "recursos/geo.json", tipo: "geo", ext: "json" },
    ] } as unknown as Parameters<typeof recursosDelDisco>[0];
    const out = await recursosDelDisco(indice, "file:///paquete/index.html", ventana);
    expect(out).toEqual({ "recursos/logo.png": "data:image/png;base64,AAAA", "recursos/roto.png": "recursos/roto.png" });
  });
});
