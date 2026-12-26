import { describe, expect, it } from "vitest";
import { tableroVacio } from "../../modelo/normalizar";
import type { Pagina, Tablero, VariableDeFuente } from "../../modelo/tipos";
import {
  contextoDeClases,
  cuentasPorClase,
  esConstruida,
  esDeLaClase,
  esRecodificada,
  graficoDePartida,
  nivelTerritorial,
  nombreDeSeccion,
  preguntasEnOtrasPaginas,
  rotuloSinMarcaDeRecodificada,
} from "./clasesDePregunta";
import { gruposDePreguntas, ID_DE_CONSTRUIDAS, SIN_SECCION } from "./modeloBiblioteca";
import { VARIABLES_CONSTRUIDAS } from "./clasesDePregunta";

const SECCIONES: Record<string, string> = {
  modulo_a: "MÓDULO A. INFORMACIÓN GENERAL",
  modulo_b: "MÓDULO B. USO DE TIC",
  marco_muestral: "VARIABLES DEL MARCO MUESTRAL",
  crianza_derivadas: "PERSONAS RESPONSABLES DE LA CRIANZA",
};

const v = (variable: string, etiqueta: string, raiz: string | null, extra: Partial<VariableDeFuente> = {}): VariableDeFuente => {
  const seccion = raiz ? { id: raiz, etiqueta: SECCIONES[raiz] ?? raiz } : null;
  return { variable, etiqueta, tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion, seccion_raiz: seccion, lista: null, ordinal: null, contexto: null, bateria: 1, ...extra };
};

const fuente: VariableDeFuente[] = [
  v("consentimiento", "¿Aceptas participar?", null),
  v("A1", "Ciclo", "modulo_a"),
  v("A1_recod", "Ciclo", "modulo_a"),
  v("A4", "¿Cuál es tu edad?", "modulo_a", { tipo: "numerica" }),
  v("A5", "Lugar de nacimiento", "modulo_a", { territorial: { nivel: "departamento", coinciden: 24, opciones: 27 } }),
  v("A6_1", "¿En qué distrito de Lima Metropolitana?", "modulo_a", { territorial: { nivel: "distrito", coinciden: 43, opciones: 43 } }),
  v("A12", "¿Cómo solventas tus estudios?", "modulo_a", { tipo: "multiple" }),
  v("B8_1", "WhatsApp", "modulo_b", { bateria: 8 }),
  v("B8_2", "Uso de TIC en clase", "modulo_b", { bateria: 8 }),
  v("B9", "Asistencia a clases", "modulo_b", { tipo: "escala" }),
  v("B16", "¿Trabajas?", "modulo_b", { seccion: { id: "laboral", etiqueta: "EXPERIENCIA LABORAL" } }),
  v("sexo_marco", "Sexo (padrón de matrícula)", "marco_muestral"),
  v("educ_madre", "Nivel educativo de la madre", "crianza_derivadas"),
  v("zona_residencia", "Zona de residencia", null),
  v("carrera_grupo", "Carrera en tres grupos", null),
];
const ctx = contextoDeClases(fuente, null);
const de = (variable: string) => fuente.find((x) => x.variable === variable)!;

describe("clasificación de las preguntas de la biblioteca", () => {
  it("territorial: la que reconoce el motor por sus opciones, con su nivel", () => {
    expect(nivelTerritorial(de("A5"), null)).toBe("departamento");
    expect(nivelTerritorial(de("A6_1"), null)).toBe("distrito");
    expect(nivelTerritorial(de("A1"), null)).toBeNull();
    expect(fuente.filter((x) => esDeLaClase(x, "territorial", ctx)).map((x) => x.variable)).toEqual(["A5", "A6_1"]);
  });

  it("territorial: la declarada en Datos lo es con el nivel declarado, aunque el motor no la reconozca o proponga otro", () => {
    expect(nivelTerritorial(de("zona_residencia"), { variable: "zona_residencia", nivel: "distrito" })).toBe("distrito");
    expect(nivelTerritorial(de("A5"), { variable: "A5", nivel: "provincia" })).toBe("provincia");
    const conDeclarada = contextoDeClases(fuente, { variable: "zona_residencia", nivel: "distrito" });
    expect(esDeLaClase(de("zona_residencia"), "territorial", conDeclarada)).toBe(true);
  });

  it("construida: en una sección de variables del marco o derivadas, o sin sección al final de la base", () => {
    expect(esConstruida(de("sexo_marco"), ctx)).toBe(true);
    // La sección no lo dice en su nombre, pero sí en su identificador del instrumento.
    expect(esConstruida(de("educ_madre"), ctx)).toBe(true);
    expect(esConstruida(de("zona_residencia"), ctx)).toBe(true);
    expect(esConstruida(de("carrera_grupo"), ctx)).toBe(true);
  });

  it("construida: una pregunta sin sección que va antes de las secciones sigue siendo una pregunta", () => {
    expect(esConstruida(de("consentimiento"), ctx)).toBe(false);
    expect(esConstruida(de("A1"), ctx)).toBe(false);
  });

  it("construida: en un cuestionario sin secciones ninguna lo es", () => {
    const plano = [v("p1", "Uno", null), v("p2", "Dos", null)];
    const c = contextoDeClases(plano, null);
    expect(plano.some((x) => esConstruida(x, c))).toBe(false);
  });

  it("recodificada: por su nombre en el instrumento, y no cuenta como construida", () => {
    expect(esRecodificada("A1_recod")).toBe(true);
    expect(esRecodificada("A1")).toBe(false);
    expect(esConstruida(v("x_recod", "X", "marco_muestral"), ctx)).toBe(false);
  });

  it("una de una opción en batería es escala o batería, no una opción", () => {
    expect(esDeLaClase(de("B8_1"), "escala", ctx)).toBe(true);
    expect(esDeLaClase(de("B8_1"), "unica", ctx)).toBe(false);
    expect(esDeLaClase(de("B9"), "escala", ctx)).toBe(true);
    expect(esDeLaClase(de("A1"), "unica", ctx)).toBe(true);
  });

  it("cuenta las preguntas de cada clase sin las excluidas", () => {
    expect(cuentasPorClase(fuente, [], ctx)).toEqual({ unica: 9, multiple: 1, escala: 3, numerica: 1, territorial: 2, construida: 4 });
    expect(cuentasPorClase(fuente, ["A5", "zona_residencia"], ctx)).toMatchObject({ unica: 7, territorial: 1, construida: 3 });
  });
});

describe("filtros de la biblioteca", () => {
  const capas = { excluidas: [], rotulos: {} };
  const variablesDe = (clases: Parameters<typeof esDeLaClase>[1][], busqueda = "") =>
    gruposDePreguntas(fuente, capas, busqueda, { clases, contexto: ctx }).flatMap((g) => g.preguntas.map((p) => p.variable));

  it("una clase deja solo sus preguntas", () => {
    expect(variablesDe(["territorial"])).toEqual(["A5", "A6_1"]);
    expect(variablesDe(["numerica"])).toEqual(["A4"]);
    expect(variablesDe(["construida"])).toEqual(["sexo_marco", "educ_madre", "zona_residencia", "carrera_grupo"]);
  });

  it("varias clases listan las preguntas de cualquiera de ellas, en el orden del cuestionario", () => {
    expect(variablesDe(["territorial", "numerica"])).toEqual(["A4", "A5", "A6_1"]);
  });

  it("sin clase se listan todas, salvo la original de una recodificada", () => {
    expect(variablesDe([])).toHaveLength(fuente.length - 1);
    expect(variablesDe([])).not.toContain("A1");
  });

  it("la clase se combina con la búsqueda", () => {
    expect(variablesDe(["territorial"], "distrito")).toEqual(["A6_1"]);
    expect(variablesDe(["numerica"], "distrito")).toEqual([]);
  });

  it("la búsqueda encuentra por código, por enunciado y por el grupo dentro de la sección", () => {
    expect(variablesDe([], "a6_1")).toEqual(["A6_1"]);
    expect(variablesDe([], "nacimiento")).toEqual(["A5"]);
    expect(variablesDe([], "experiencia laboral")).toEqual(["B16"]);
  });

  it("la búsqueda encuentra por el rótulo del tablero", () => {
    const conRotulo = gruposDePreguntas(fuente, { excluidas: [], rotulos: { A12: "Financiamiento" } }, "financia");
    expect(conRotulo.flatMap((g) => g.preguntas.map((p) => p.variable))).toEqual(["A12"]);
  });

  it("las secciones van con nombre de título; las sin sección, aparte de las construidas del final", () => {
    const g = gruposDePreguntas(fuente, capas, "");
    expect(g.map((x) => [x.seccion, x.preguntas.length])).toEqual([
      ["Módulo A. Información general", 5],
      ["Módulo B. Uso de TIC", 4],
      ["Variables del marco muestral", 1],
      ["Personas responsables de la crianza", 1],
      [SIN_SECCION, 1],
      [VARIABLES_CONSTRUIDAS, 2],
    ]);
    expect(g[g.length - 1].id).toBe(ID_DE_CONSTRUIDAS);
  });
});

describe("nombre de una sección", () => {
  it("pasa de mayúsculas a título y conserva la letra que la ordena", () => {
    expect(nombreDeSeccion("MÓDULO A. INFORMACIÓN GENERAL")).toBe("Módulo A. Información general");
    expect(nombreDeSeccion("SECCIÓN II: ACCESO A SERVICIOS")).toBe("Sección II: Acceso a servicios");
    expect(nombreDeSeccion("INDICADORES DERIVADOS")).toBe("Indicadores derivados");
  });

  it("conserva las siglas que el estudio escribe en mayúsculas", () => {
    expect(nombreDeSeccion("MÓDULO B. USO DE TIC", new Set(["TIC"]))).toBe("Módulo B. Uso de TIC");
    expect(ctx.siglas.has("TIC")).toBe(true);
    // Un rótulo todo en mayúsculas no enseña siglas.
    expect(contextoDeClases([v("x", "USO DE TIC", null)], null).siglas.size).toBe(0);
  });

  it("deja como viene el nombre que ya trae minúsculas", () => {
    expect(nombreDeSeccion("Consentimiento informado")).toBe("Consentimiento informado");
    expect(nombreDeSeccion("Datos del INEI")).toBe("Datos del INEI");
  });
});

describe("lo demás que dice la tarjeta", () => {
  it("el gráfico con que nace es el primero que la galería ofrece a su tipo", () => {
    expect(graficoDePartida(de("A1"), null)).toBe("Barras");
    expect(graficoDePartida(de("A12"), null)).toBe("Múltiple");
    expect(graficoDePartida(de("A4"), null)).toBe("Cifra destacada");
    expect(graficoDePartida(de("B9"), null)).toBe("Escala");
  });

  it("el rótulo no repite la marca de recodificada", () => {
    expect(rotuloSinMarcaDeRecodificada("Ciclo (recodificada)")).toBe("Ciclo");
    expect(rotuloSinMarcaDeRecodificada("Vivienda actual (recodificada, A7_recod)")).toBe("Vivienda actual (A7_recod)");
    expect(rotuloSinMarcaDeRecodificada("Sexo (padrón de matrícula)")).toBe("Sexo (padrón de matrícula)");
    expect(rotuloSinMarcaDeRecodificada("Ciclo")).toBe("Ciclo");
  });

  it("dice en qué otra página del tablero está una pregunta, sin contar la abierta ni las de otra base", () => {
    const pagina = (id: string, nombre: string, base: string | null): Pagina => ({ id, nombre, icono: "", base_datos: base, filtro: null, bloques: [] });
    const paginas = [pagina("p1", "Perfil", null), pagina("p2", "Territorio", null), pagina("p3", "Hogares", "hogares")];
    const t: Tablero = { ...tableroVacio(), paginas };
    const usadas: Record<string, string[]> = { p1: ["A1"], p2: ["A5", "A1"], p3: ["A12"] };
    const en = preguntasEnOtrasPaginas(t, paginas[0], null, (_t, p) => new Set(usadas[p.id]));
    expect([...en]).toEqual([["A5", "Territorio"], ["A1", "Territorio"]]);
  });
});
