import { describe, expect, it } from "vitest";
import type { VariableDeFuente } from "../../modelo/tipos";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, Pagina } from "../../modelo/tipos";
import {
  SIN_SECCION,
  gruposDeBloques,
  gruposDePreguntas,
  preguntasDeLaPagina,
  rotuloDeAnadirSeccion,
  seccionALaPagina,
  textoDeLasQueNoEntran,
  totalDePreguntas,
} from "./modeloBiblioteca";

const v = (variable: string, etiqueta: string, raiz: string | null, tipo: VariableDeFuente["tipo"] = "unica"): VariableDeFuente => ({
  variable,
  etiqueta,
  tipo,
  opciones: [],
  sirve_como_corte: false,
  categorias: [],
  seccion: null,
  seccion_raiz: raiz ? { id: raiz, etiqueta: raiz === "g1" ? "Datos generales" : "Actitudes centrales" } : null,
  lista: null,
  ordinal: null,
  contexto: null,
  bateria: 1,
});
const fuente = [
  v("M5", "¿En qué distrito vive actualmente?", "g1"),
  v("A1", "La mayoría de las personas refugiadas suelen huir", "g2", "escala"),
  v("E2", "¿Cuál es su sexo?", "g1"),
  v("nota", "Observaciones", null),
  v("oculta", "Pregunta excluida", "g1"),
];
const tablero = { excluidas: ["oculta"], rotulos: {} };

describe("biblioteca de preguntas", () => {
  it("agrupa por sección del cuestionario, en orden, con las sueltas al final y sin las excluidas", () => {
    const g = gruposDePreguntas(fuente, tablero, "");
    expect(g.map((x) => x.seccion)).toEqual(["Datos generales", "Actitudes centrales", SIN_SECCION]);
    expect(g[0].preguntas.map((p) => p.variable)).toEqual(["M5", "E2"]);
    expect(totalDePreguntas(fuente, tablero.excluidas)).toBe(4);
  });

  it("busca sin tildes en el enunciado, la sección y el tipo", () => {
    expect(gruposDePreguntas(fuente, tablero, "DISTRITO")[0].preguntas.map((p) => p.variable)).toEqual(["M5"]);
    expect(gruposDePreguntas(fuente, tablero, "actitudes").flatMap((x) => x.preguntas.map((p) => p.variable))).toEqual(["A1"]);
    expect(gruposDePreguntas(fuente, tablero, "escala").flatMap((x) => x.preguntas.map((p) => p.variable))).toEqual(["A1"]);
    expect(gruposDePreguntas(fuente, tablero, "excluida")).toEqual([]);
  });
});

describe("biblioteca de bloques", () => {
  it("solo los tipos con vista, por familia; sin territorio no hay mapas", () => {
    const conVista = (t: string) => ["cifra", "barras", "dona", "tabla", "mapa_cobertura"].includes(t);
    const g = gruposDeBloques(false, conVista, "");
    expect(g.map((x) => x.familia)).toEqual(["Cifras", "Distribuciones", "Datos"]);
    expect(gruposDeBloques(true, conVista, "").some((x) => x.familia === "Territorio")).toBe(true);
    expect(gruposDeBloques(false, conVista, "dona").flatMap((x) => x.tipos.map((t) => t.tipo))).toEqual(["dona"]);
  });
});

describe("la sección entera a la página", () => {
  const capas = { excluidas: ["oculta"], rotulos: {}, territorio: null };
  const siempre = () => true;
  const generales = (busqueda = "") => gruposDePreguntas(fuente, capas, busqueda)[0];

  it("entran las que no están en la página, en el orden del cuestionario; las demás se cuentan con su causa", () => {
    const s = seccionALaPagina(generales(), fuente, capas, "", new Set(["E2"]), siempre);
    expect(s.entran.map((x) => x.variable)).toEqual(["M5"]);
    expect(s).toMatchObject({ yaEstan: 1, excluidas: 1, sinGrafico: 0 });
    expect(textoDeLasQueNoEntran(s)).toBe("No se añadieron: 1 ya estaba en la página; 1 está excluida en Datos.");
  });

  it("una pregunta cuyo gráfico de partida no tiene vista no entra y se dice", () => {
    const s = seccionALaPagina(generales(), fuente, capas, "", new Set(), (t) => t !== "barras");
    expect(s.entran).toEqual([]);
    expect(textoDeLasQueNoEntran(s)).toContain("2 no tienen gráfico");
    expect(rotuloDeAnadirSeccion(s, 2)).toBe("Sin preguntas que añadir");
  });

  it("de una pregunta y su recodificada entra una sola; con la original ya puesta, ninguna", () => {
    const base = fuente.find((x) => x.variable === "M5")!;
    const conRecod = [base, { ...base, variable: "M5_recod" }];
    const g = gruposDePreguntas(conRecod, capas, "")[0];
    expect(g.preguntas.map((x) => x.variable)).toEqual(["M5_recod"]);
    expect(seccionALaPagina(g, conRecod, capas, "", new Set(), siempre).entran.map((x) => x.variable)).toEqual(["M5_recod"]);
    expect(seccionALaPagina(g, conRecod, capas, "", new Set(["M5"]), siempre)).toMatchObject({ entran: [], yaEstan: 1 });
  });

  it("con una búsqueda puesta vale lo que se lista", () => {
    const s = seccionALaPagina(generales("distrito"), fuente, capas, "distrito", new Set(), siempre);
    expect(s.entran.map((x) => x.variable)).toEqual(["M5"]);
    expect(s.excluidas).toBe(0);
  });

  it("el rótulo concuerda con el número y, con todas en la página, lo dice", () => {
    const con = (n: number) => ({ entran: Array.from({ length: n }, (_, i) => v(`q${i}`, "x", null)), yaEstan: 0, excluidas: 0, sinGrafico: 0 });
    expect(rotuloDeAnadirSeccion(con(8), 8)).toBe("Añadir las 8 preguntas");
    expect(rotuloDeAnadirSeccion(con(3), 8)).toBe("Añadir 3 preguntas");
    expect(rotuloDeAnadirSeccion(con(1), 8)).toBe("Añadir 1 pregunta");
    expect(rotuloDeAnadirSeccion(con(0), 8)).toBe("Todas en la página");
    expect(textoDeLasQueNoEntran(con(8))).toBeNull();
  });

  it("cuenta las preguntas de los bloques y de las cifras en la base de la página, no las de otra base ni el segmento", () => {
    const b = (id: string, consulta: Partial<NonNullable<Bloque["consulta"]>>) => bloqueDePrueba("barras", consulta, {}, id);
    const pagina: Pagina = {
      id: "p1", nombre: "P", icono: "", base_datos: null, filtro: null,
      bloques: [
        b("b1", { variables: ["M5"] }),
        b("b2", { variables: ["A1"], base_datos: "otra" }),
        b("b3", { variables: ["nota"], cruce: "E2" }),
        b("b4", { variables: [], items: [{ id: "i", medida: "frecuencia", variables: ["oculta"], codigo: "1" }] }),
        b("b5", { variables: [], comparar_bases: [{ base_datos: "activa", variable: "Z1" }, { base_datos: "otra", variable: "Z2" }] }),
      ],
    };
    const t = { ...tableroVacio(), paginas: [pagina] };
    expect([...preguntasDeLaPagina(t, pagina, "activa")].sort()).toEqual(["M5", "Z1", "nota", "oculta"]);
  });
});
