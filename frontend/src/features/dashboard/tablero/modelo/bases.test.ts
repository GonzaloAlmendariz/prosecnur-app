import { describe, expect, it } from "vitest";

import {
  baseDeBloque,
  baseDelFiltro,
  baseDePagina,
  basePredeterminada,
  basesUsadas,
  cambiarBaseDePagina,
  capasDe,
  paletasDeLectura,
  conCapa,
  fijarBase,
  fuenteDeBase,
  rotuloDeBase,
  rotuloDeNombre,
  rotuloPropioDelFiltro,
  tieneVariasBases,
} from "./bases";
import { tableroVacio } from "./normalizar";
import type { Bloque, Consulta, FuenteDelTablero, Pagina, Tablero } from "./tipos";

const consulta = (extra: Partial<Consulta> = {}): Consulta => ({
  medida: "frecuencia", variables: ["p1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...extra,
});
const bloque = (id: string, c: Consulta | null): Bloque => ({ id, tipo: "barras", posicion: { col: 0, fila: 0, ancho: 4, alto: 3 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {} });
const pagina = (id: string, base: string | null, bloques: Bloque[] = []): Pagina => ({ id, nombre: id, icono: "", base_datos: base, filtro: null, bloques });

const compara = consulta({ variables: [], comparar_bases: [{ base_datos: "docentes", variable: "p15" }, { base_datos: "egresados", variable: "p9" }] });
const t: Tablero = {
  ...tableroVacio(),
  bases: { predeterminada: "estudiantes", rotulos: { docentes: "Profesores" } },
  rotulos: { estudiantes: { p1: "Satisfacción" }, docentes: { p1: "Clima laboral" } },
  cortes: { variables: ["sexo", "cargo"], cruzar_dos: false, formas: {}, origen: { cargo: "docentes" } },
  paginas: [
    pagina("pa", null, [bloque("b1", consulta()), bloque("b2", consulta({ base_datos: "administrativos" }))]),
    pagina("pb", "docentes", [bloque("b3", consulta()), bloque("b4", compara)]),
  ],
};

describe("base de una página, de un bloque y de un filtro", () => {
  it("la página hereda la predeterminada y el bloque la de su página, salvo que digan la suya", () => {
    expect(baseDePagina(t, t.paginas[0])).toBe("estudiantes");
    expect(baseDePagina(t, t.paginas[1])).toBe("docentes");
    expect(baseDeBloque(t, t.paginas[0], t.paginas[0].bloques[0])).toBe("estudiantes");
    expect(baseDeBloque(t, t.paginas[0], t.paginas[0].bloques[1])).toBe("administrativos");
    expect(baseDeBloque(t, t.paginas[1], t.paginas[1].bloques[0])).toBe("docentes");
  });

  it("un bloque que compara bases no tiene una sola", () => {
    expect(baseDeBloque(t, t.paginas[1], t.paginas[1].bloques[1])).toBeNull();
  });

  it("sin base fijada vale la activa que dice el motor; sin ninguna, la que nombran las capas", () => {
    const sinFijar = { ...t, bases: { ...t.bases, predeterminada: null } };
    expect(basePredeterminada(sinFijar, "egresados")).toBe("egresados");
    expect(basePredeterminada(sinFijar)).toBe("estudiantes");
    expect(basePredeterminada(tableroVacio())).toBe("default");
  });

  it("un filtro es de la base de su origen o de la predeterminada, y su rótulo se lee de esa base", () => {
    expect(baseDelFiltro(t, "cargo")).toBe("docentes");
    expect(baseDelFiltro(t, "sexo")).toBe("estudiantes");
    const conRotulos = conCapa(t, "docentes", "rotulos", { ...t.rotulos.docentes, cargo: "Cargo" });
    expect(rotuloPropioDelFiltro(conRotulos, "cargo")).toBe("Cargo");
    expect(rotuloPropioDelFiltro(conRotulos, "sexo")).toBeNull();
  });

  it("bases usadas: la predeterminada, las de las páginas, las de los bloques, las comparadas y las de los filtros", () => {
    expect(basesUsadas(t)).toEqual(["estudiantes", "administrativos", "docentes", "egresados"]);
  });
});

describe("capas por base", () => {
  it("un mismo nombre de pregunta es otra pregunta en otra base", () => {
    expect(capasDe(t, "estudiantes").rotulos.p1).toBe("Satisfacción");
    expect(capasDe(t, "docentes").rotulos.p1).toBe("Clima laboral");
  });

  it("una base sin capas las lee vacías, nunca indefinidas", () => {
    const c = capasDe(t, "egresados");
    expect(c).toMatchObject({ rotulos: {}, excluidas: [], paletas: {}, agrupaciones: {}, territorio: null });
    expect(c.escalas).toEqual({ confirmadas: [], descartadas: [] });
  });

  it("escribir una capa vacía la quita del documento y no toca las otras bases", () => {
    const sin = conCapa(t, "docentes", "rotulos", {});
    expect(sin.rotulos).toEqual({ estudiantes: { p1: "Satisfacción" } });
    expect(conCapa(t, "egresados", "excluidas", [])).toBe(t);
    expect(conCapa(t, "docentes", "rotulos", t.rotulos.docentes)).toBe(t);
  });
});

describe("rótulo de una base", () => {
  it("manda el del tablero, después el del motor y, sin ninguno, el nombre en formato de título", () => {
    expect(rotuloDeBase(t, "docentes", { docentes: "Docentes" })).toBe("Profesores");
    expect(rotuloDeBase(t, "estudiantes", { estudiantes: "Alumnos" })).toBe("Alumnos");
    expect(rotuloDeBase(t, "personal_administrativo")).toBe("Personal Administrativo");
    expect(rotuloDeNombre("default")).toBe("Base");
  });
});

describe("operaciones de base", () => {
  it("fijar la base y cambiar la de una página; volver a la predeterminada es heredar", () => {
    const sinFijar = { ...t, bases: { ...t.bases, predeterminada: null } };
    expect(fijarBase(sinFijar, "docentes").bases.predeterminada).toBe("docentes");
    expect(fijarBase(t, "estudiantes")).toBe(t);
    expect(cambiarBaseDePagina(t, "pa", "docentes").paginas[0].base_datos).toBe("docentes");
    expect(cambiarBaseDePagina(t, "pb", "estudiantes").paginas[1].base_datos).toBeNull();
    // Sin base fijada, la página guarda la suya aunque coincida con la activa: la activa puede cambiar.
    expect(cambiarBaseDePagina(sinFijar, "pa", "egresados", "egresados").paginas[0].base_datos).toBe("egresados");
  });
});

describe("fuente por base", () => {
  const variable = (v: string) => ({ variable: v, etiqueta: v, tipo: "unica" as const, opciones: [], sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1 });
  const fuente: FuenteDelTablero = {
    base: "estudiantes", bases: ["estudiantes", "docentes"], casos: { cuentan: 400, con_peso: 400 }, ponderado: false, variables: [variable("p13")], avisos: [],
    base_predeterminada: "estudiantes",
    bases_estudio: [{ base_datos: "estudiantes", rotulo: "Estudiantes", rotulo_origen: "nombre", madre: null, grano: "persona" }, { base_datos: "docentes", rotulo: "Docentes", rotulo_origen: "nombre", madre: null, grano: "persona" }],
    por_base: { docentes: { rotulo: "Docentes", rotulo_origen: "nombre", madre: null, grano: "persona", preparada: true, configurada: true, motivo: null, mensaje: null, casos: { cuentan: 120, con_peso: 120 }, ponderado: true, variables: [variable("p15")], avisos: [] } },
  };

  it("la de otra base trae sus preguntas, sus casos y su peso; una que no llegó es null", () => {
    const d = fuenteDeBase(fuente, "docentes");
    expect(d?.variables.map((v) => v.variable)).toEqual(["p15"]);
    expect(d?.casos.cuentan).toBe(120);
    expect(d?.ponderado).toBe(true);
    expect(fuenteDeBase(fuente, "estudiantes")).toBe(fuente);
    expect(fuenteDeBase(fuente, "egresados")).toBeNull();
  });

  it("solo un estudio con más de una base habla de bases", () => {
    expect(tieneVariasBases(fuente)).toBe(true);
    expect(tieneVariasBases({ bases_estudio: [fuente.bases_estudio[0]] })).toBe(false);
    expect(tieneVariasBases({ bases_estudio: [] })).toBe(false);
    expect(tieneVariasBases(null)).toBe(false);
    // ADR 0157: la tabla de un grupo que se repite declara su madre y no cuenta como otra base.
    const conTabla = [
      { ...fuente.bases_estudio[0], base_datos: "default", madre: null },
      { ...fuente.bases_estudio[0], base_datos: "rep_servicios", madre: "default", grano: "instancia" as const },
    ];
    expect(tieneVariasBases({ bases_estudio: conTabla })).toBe(false);
  });
});

describe("colores de una lista que comparten varias bases", () => {
  const conPaletas = (paletas: Tablero["paletas"]): Tablero => ({ ...tableroVacio(), paletas });

  it("una base sin colores para la lista lee los que la misma lista tiene en otra base", () => {
    const d = conPaletas({ estudiantes: { satisfaccion: { "1": "#2e7d32" } }, docentes: {} });
    expect(capasDe(d, "docentes").paletas).toEqual({ satisfaccion: { "1": "#2e7d32" } });
    expect(paletasDeLectura(d, "docentes")).toBe(paletasDeLectura(d, "docentes"));
  });

  it("los colores propios de la base ganan, y una lista vaciada a propósito no hereda", () => {
    const d = conPaletas({ estudiantes: { satisfaccion: { "1": "#2e7d32" }, sexo: { "1": "#111111" } }, docentes: { satisfaccion: { "1": "#ff0000" }, sexo: {} } });
    expect(capasDe(d, "docentes").paletas).toEqual({ satisfaccion: { "1": "#ff0000" }, sexo: {} });
  });
});
