import { describe, expect, it } from "vitest";

import { normalizarTablero, tableroVacio } from "./normalizar";
import {
  actualizarBloque,
  agregarBloque,
  agregarPagina,
  alinearBloques,
  bloqueNuevo,
  borrarBloques,
  borrarPagina,
  cambiarTipo,
  tamanoAlCambiarDeTipo,
  combinarDosFiltros,
  conExtremos,
  declararFiltro,
  mostrarCasos,
  declararTerritorio,
  emparejarArea,
  duplicarBloques,
  excluirPregunta,
  extremosDeEscala,
  formaDeFiltro,
  ID_OTROS,
  moverFiltro,
  ponerAgrupaciones,
  problemasDeAgrupaciones,
  rotularPregunta,
  duplicarPagina,
  ErrorDeOperacion,
  fijarPosiciones,
  idNuevo,
  moverBloques,
  moverConTeclado,
  previaDeMovimiento,
  previaDeTamano,
  redimensionarBloque,
  redimensionarConTeclado,
  renombrarPagina,
  renombrarTablero,
} from "./operaciones";
import { choca } from "./rejilla";
import { tamanoMinimo } from "./capacidadDeTipos";
import { CATALOGO } from "./catalogo";
import { TIPOS_BLOQUE, type Bloque, type Consulta, type Pagina, type Posicion, type Tablero, type TipoBloque } from "./tipos";

const consulta = (variable: string): Consulta => ({
  medida: "frecuencia",
  variables: [variable],
  cruce: null,
  cortes: true,
  filtro: null,
  items: [],
  comparar_total: false,
  base_datos: null,
});

const bloque = (id: string, posicion: Posicion, tipo: TipoBloque = "barras"): Bloque => ({
  id,
  tipo,
  posicion,
  consulta: tipo === "texto" ? null : consulta(`v_${id}`),
  aspecto: { titulo: `Bloque ${id}` },
  interaccion: {},
  animacion: {},
});

const pagina = (id: string, bloques: Bloque[]): Pagina => ({ id, nombre: id.toUpperCase(), icono: "", base_datos: null, filtro: null, bloques });

/**
 * Página p1, 12 columnas:
 *   fila 0-5:  a (0..3)  b (4..7)  c (8..11)
 *   fila 6-11: d (0..5)
 */
function tablero(): Tablero {
  return {
    ...tableroVacio(),
    paginas: [
      pagina("p1", [
        bloque("a", { col: 0, fila: 0, ancho: 4, alto: 6 }),
        bloque("b", { col: 4, fila: 0, ancho: 4, alto: 6 }),
        bloque("c", { col: 8, fila: 0, ancho: 4, alto: 6 }),
        bloque("d", { col: 0, fila: 6, ancho: 6, alto: 6 }),
      ]),
      pagina("p2", [bloque("e", { col: 0, fila: 0, ancho: 12, alto: 3 }, "fila_cifras")]),
    ],
  };
}

const pos = (t: Tablero, id: string): Posicion => {
  for (const p of t.paginas) for (const b of p.bloques) if (b.id === id) return b.posicion;
  throw new Error(`sin ${id}`);
};

function sinSolapes(t: Tablero): boolean {
  return t.paginas.every((p) =>
    p.bloques.every((x, i) => p.bloques.every((y, j) => i === j || !choca(x.posicion, y.posicion))),
  );
}

/** R lo rechazaría si no: el resultado pasa por el mismo normalizador que el documento guardado. */
const valeParaR = (t: Tablero) => expect(() => normalizarTablero(JSON.parse(JSON.stringify(t)))).not.toThrow();

const azarFijo = (...valores: number[]) => {
  let i = 0;
  return () => valores[i++ % valores.length];
};

describe("ids nuevos", () => {
  it("siguen el patrón de R y no repiten los usados", () => {
    const id = idNuevo("b", new Set(["b-000000"]), azarFijo(0, 0.5));
    expect(id).toMatch(/^b-[a-z0-9]{6}$/);
    expect(id).not.toBe("b-000000");
  });

  it("un azar que siempre repite no deja la operación sin id", () => {
    const usados = new Set(["b-000000", "b-3"]);
    expect(idNuevo("b", usados, () => 0)).toBe("b-4");
  });
});

describe("mover", () => {
  it("llevar a sobre b: a gana el empate y b baja lo justo", () => {
    const t = moverBloques(tablero(), "p1", ["a"], "a", { col: 4, fila: 0 });
    expect(pos(t, "a")).toEqual({ col: 4, fila: 0, ancho: 4, alto: 6 });
    expect(pos(t, "b").fila).toBe(6);
    expect(sinSolapes(t)).toBe(true);
    valeParaR(t);
  });

  it("no muta el documento que recibe", () => {
    const original = tablero();
    const copia = JSON.stringify(original);
    moverBloques(original, "p1", ["a"], "a", { col: 4, fila: 3 });
    expect(JSON.stringify(original)).toBe(copia);
  });

  it("un grupo se mueve junto y no sale de las 12 columnas", () => {
    const previa = previaDeMovimiento(tablero().paginas[0].bloques, ["a", "b"], "a", { col: 9, fila: 0 });
    const a = previa.find((b) => b.id === "a")!.posicion;
    const b = previa.find((x) => x.id === "b")!.posicion;
    // b termina en la columna 12: a solo pudo correrse 4.
    expect(a.col).toBe(4);
    expect(b.col).toBe(8);
    expect(b.col + b.ancho).toBe(12);
  });

  it("flecha a la derecha corre una columna; en el borde no cambia nada", () => {
    const t = moverConTeclado(tablero(), "p1", ["d"], 1, 0);
    expect(pos(t, "d").col).toBe(1);
    const t0 = tablero();
    expect(moverConTeclado(t0, "p1", ["c"], 1, 0)).toBe(t0);
  });

  it("flecha abajo salta por debajo del vecino que comparte columnas", () => {
    const t0: Tablero = {
      ...tablero(),
      paginas: [pagina("p1", [bloque("a", { col: 0, fila: 0, ancho: 6, alto: 6 }), bloque("d", { col: 0, fila: 6, ancho: 6, alto: 4 })])],
    };
    const t = moverConTeclado(t0, "p1", ["a"], 0, 1);
    expect(pos(t, "d").fila).toBe(0);
    expect(pos(t, "a").fila).toBe(4);
    expect(sinSolapes(t)).toBe(true);
  });

  it("flecha abajo con un vecino pegado que no cabe arriba: el bloque salta y el vecino baja lo justo", () => {
    // d (columnas 0 a 5) no cabe en el lugar de a: b ocupa sus columnas 4 y 5. a queda donde saltó y d baja bajo él.
    const t = moverConTeclado(tablero(), "p1", ["a"], 0, 1);
    expect(pos(t, "a").fila).toBe(6);
    expect(pos(t, "d").fila).toBe(12);
    expect(pos(t, "b").fila).toBe(0);
    expect(sinSolapes(t)).toBe(true);
    valeParaR(t);
  });

  it("flecha abajo sin vecino pegado baja una fila y deja el hueco encima", () => {
    const t = moverConTeclado(tablero(), "p1", ["c"], 0, 1);
    expect(pos(t, "c").fila).toBe(1);
    expect(pos(t, "a").fila).toBe(0);
    expect(pos(t, "d").fila).toBe(6);
    // Y vuelve a subir con la flecha contraria: el hueco no es una trampa.
    expect(pos(moverConTeclado(t, "p1", ["c"], 0, -1), "c").fila).toBe(0);
  });

  it("flecha arriba con un vecino pegado encima: intercambian sitio", () => {
    const t = moverConTeclado(tablero(), "p1", ["d"], 0, -1);
    expect(pos(t, "d").fila).toBe(0);
    // a y b compartían celdas con d: a cabe en el lugar que dejó d; b baja lo justo.
    expect(pos(t, "a").fila).toBe(6);
    expect(pos(t, "b").fila).toBe(6);
    expect(pos(t, "c").fila).toBe(0);
    expect(sinSolapes(t)).toBe(true);
  });

  it("soltar un bloque más abajo lo deja ahí: no sube al hueco, y nadie más se mueve", () => {
    const t = moverBloques(tablero(), "p1", ["b"], "b", { col: 6, fila: 9 });
    expect(pos(t, "b")).toEqual({ col: 6, fila: 9, ancho: 4, alto: 6 });
    expect(["a", "c", "d"].map((id) => pos(t, id).fila)).toEqual([0, 0, 6]);
    valeParaR(t);
  });

  it("soltar un bloque en el sitio de otro: el vecino toma el lugar que quedó libre", () => {
    const t0: Tablero = { ...tablero(), paginas: [pagina("p1", [bloque("a", { col: 0, fila: 0, ancho: 6, alto: 6 }), bloque("d", { col: 0, fila: 6, ancho: 6, alto: 4 }), bloque("z", { col: 0, fila: 10, ancho: 6, alto: 3 })])] };
    const t = moverBloques(t0, "p1", ["a"], "a", { col: 0, fila: 4 });
    expect([pos(t, "d").fila, pos(t, "a").fila]).toEqual([0, 4]);
    // z quedaba bajo a: baja lo justo, sin reordenar la página.
    expect(pos(t, "z").fila).toBe(10);
    expect(sinSolapes(t)).toBe(true);
  });

  it("flecha arriba sobre el primero de la columna no hace nada", () => {
    const t0 = tablero();
    expect(moverConTeclado(t0, "p1", ["a"], 0, -1)).toBe(t0);
  });
});

describe("redimensionar", () => {
  it("el asa derecha crece en columnas y empuja al vecino", () => {
    const t = redimensionarBloque(tablero(), "p1", "a", "e", 2, 0);
    expect(pos(t, "a").ancho).toBe(6);
    expect(sinSolapes(t)).toBe(true);
    valeParaR(t);
  });

  it("no baja de los mínimos del tipo (barras: 3 x 3)", () => {
    const previa = previaDeTamano(tablero().paginas[0].bloques, "a", "se", -10, -10);
    expect(previa.find((b) => b.id === "a")!.posicion).toEqual({ col: 0, fila: 0, ancho: 3, alto: 3 });
  });

  it("el asa izquierda mueve la columna y conserva el borde derecho", () => {
    const previa = previaDeTamano(tablero().paginas[0].bloques, "b", "w", -2, 0);
    expect(previa.find((x) => x.id === "b")!.posicion).toMatchObject({ col: 2, ancho: 6 });
  });

  it("Mayús y flechas: una columna más desde el borde derecho, sin pasar de 12", () => {
    const t = redimensionarConTeclado(tablero(), "p1", "d", 1, 0);
    expect(pos(t, "d").ancho).toBe(7);
    const tope = redimensionarConTeclado(tablero(), "p1", "c", 1, 0);
    expect(pos(tope, "c").ancho).toBe(4);
  });

  it("fijarPosiciones escribe lo que dejó un arrastre", () => {
    const previa = previaDeTamano(tablero().paginas[0].bloques, "d", "s", 0, 2);
    const t = fijarPosiciones(tablero(), "p1", previa, "d");
    expect(pos(t, "d").alto).toBe(8);
  });
});

describe("alinear", () => {
  it("igualar el alto deja a todos con el mayor", () => {
    const t0 = actualizarBloque(tablero(), "b", { posicion: { col: 4, fila: 0, ancho: 4, alto: 4 } });
    const t = alinearBloques(t0, "p1", ["a", "b"], "alto");
    expect(pos(t, "b").alto).toBe(6);
  });

  it("una alineación que no mueve nada devuelve el mismo documento", () => {
    const t0 = tablero();
    expect(alinearBloques(t0, "p1", ["a", "b"], "arriba")).toBe(t0);
  });

  it("repartir pone la selección en una fila de 12 columnas", () => {
    const t0 = actualizarBloque(tablero(), "d", { posicion: { col: 0, fila: 6, ancho: 6, alto: 9 } });
    const t = alinearBloques(t0, "p1", ["a", "d"], "repartir");
    // Reparte el ancho y además iguala el alto al mayor (QA de E2, m4).
    expect(pos(t, "a")).toMatchObject({ col: 0, fila: 0, ancho: 6, alto: 9 });
    expect(pos(t, "d")).toMatchObject({ col: 6, fila: 0, ancho: 6, alto: 9 });
    expect(sinSolapes(t)).toBe(true);
  });
});

describe("crear, duplicar y borrar bloques", () => {
  it("bloqueNuevo toma el tamaño del catálogo y un id libre; agregarBloque lo pone al final", () => {
    const t0 = tablero();
    const nuevo = bloqueNuevo(t0, "dona", consulta("sexo"), azarFijo(0.1));
    expect(nuevo.posicion).toMatchObject({ ancho: 4, alto: 6 });
    const t = agregarBloque(t0, "p1", nuevo);
    expect(pos(t, nuevo.id)).toEqual({ col: 0, fila: 12, ancho: 4, alto: 6 });
    valeParaR(t);
  });

  it("agregarBloque con posición: entra ahí y los vecinos ceden", () => {
    const t0 = tablero();
    const nuevo = bloqueNuevo(t0, "cifra");
    const t = agregarBloque(t0, "p1", nuevo, { col: 0, fila: 0 });
    expect(pos(t, nuevo.id)).toMatchObject({ col: 0, fila: 0 });
    expect(pos(t, "a").fila).toBeGreaterThan(0);
    expect(sinSolapes(t)).toBe(true);
  });

  it("un tipo sin consulta no guarda la que se le pasa", () => {
    expect(bloqueNuevo(tablero(), "texto", consulta("x")).consulta).toBeNull();
  });

  it("un id repetido es un error de quien llama", () => {
    expect(() => agregarBloque(tablero(), "p1", bloque("a", { col: 0, fila: 0, ancho: 4, alto: 4 }))).toThrow(ErrorDeOperacion);
  });

  it("duplicar deja cada copia debajo de su original, con ids nuevos y sin compartir objetos", () => {
    const t0 = tablero();
    const { documento, ids } = duplicarBloques(t0, "p1", ["b"], azarFijo(0.3));
    expect(ids).toHaveLength(1);
    const copia = documento.paginas[0].bloques.find((x) => x.id === ids[0])!;
    expect(copia.posicion.fila).toBeGreaterThanOrEqual(6);
    expect(copia.aspecto).toEqual(t0.paginas[0].bloques[1].aspecto);
    expect(copia.aspecto).not.toBe(t0.paginas[0].bloques[1].aspecto);
    expect(sinSolapes(documento)).toBe(true);
    valeParaR(documento);
  });

  it("borrar quita los bloques y las láminas que los mostraban", () => {
    const t0: Tablero = {
      ...tablero(),
      recorridos: [{
        id: "r1",
        nombre: "R",
        estilo: "editorial",
        patron: { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" },
        publicar: true, graficos: [],
        pasos: [
          { ...pasoVacio("s1"), pagina: "p1", foco: "a" },
          { ...pasoVacio("s2"), pagina: "p1", foco: "b" },
        ],
      }],
    };
    const t = borrarBloques(t0, "p1", ["a"]);
    expect(t.paginas[0].bloques.map((b) => b.id)).toEqual(["b", "c", "d"]);
    expect(t.recorridos[0].pasos.map((p) => p.id)).toEqual(["s2"]);
    // Nadie sube al hueco que dejó a: la página se compacta solo con "Acomodar".
    expect(pos(t, "d").fila).toBe(6);
    expect(pos(borrarBloques(t0, "p1", ["a", "b", "c"]), "d").fila).toBe(6);
  });
});

describe("cambiar un bloque", () => {
  it("actualizarBloque cambia el aspecto sin tocar la geometría", () => {
    const t = actualizarBloque(tablero(), "a", { aspecto: { titulo: "Nuevo" } });
    expect(t.paginas[0].bloques[0].aspecto).toEqual({ titulo: "Nuevo" });
    expect(pos(t, "a")).toEqual(pos(tablero(), "a"));
  });

  it("actualizarBloque busca el bloque en cualquier página", () => {
    const t = actualizarBloque(tablero(), "e", { aspecto: { titulo: "Cifras" } });
    expect(t.paginas[1].bloques[0].aspecto.titulo).toBe("Cifras");
  });

  it("cambiarTipo conserva la consulta y, si el tamaño le alcanza al tipo nuevo, también el tamaño", () => {
    // Barras de 4 por 6 a escala: el mínimo de la escala es 4 por 3, así que el bloque no cambia de tamaño.
    const t = cambiarTipo(tablero(), "a", "escala");
    const b = t.paginas[0].bloques.find((x) => x.id === "a")!;
    expect(b.tipo).toBe("escala");
    expect(b.consulta).toEqual(consulta("v_a"));
    expect(b.posicion).toEqual({ col: 0, fila: 0, ancho: 4, alto: 6 });
    expect(sinSolapes(t)).toBe(true);
    valeParaR(t);
  });

  it("cambiarTipo: si el tamaño no le alcanza al tipo nuevo, toma su tamaño de partida sin achicar lo que ya era mayor (E11)", () => {
    // Una fila de 12 por 3 que pasa a dona: la dona pide 6 filas; su partida es 4 por 6 y el ancho de 12 se queda.
    expect(tamanoAlCambiarDeTipo({ col: 0, fila: 0, ancho: 12, alto: 3 }, "dona")).toEqual({ col: 0, fila: 0, ancho: 12, alto: CATALOGO.dona.alto });
    // Barras de 4 por 3 que pasan a mapa: el mapa parte en 7 por 10.
    expect(tamanoAlCambiarDeTipo({ col: 8, fila: 2, ancho: 4, alto: 3 }, "mapa_cobertura")).toEqual({ col: 5, fila: 2, ancho: CATALOGO.mapa_cobertura.ancho, alto: CATALOGO.mapa_cobertura.alto });
    // Para todos los tipos: después del cambio el bloque llega al mínimo de la tabla.
    for (const tipo of TIPOS_BLOQUE) {
      const p = tamanoAlCambiarDeTipo({ col: 11, fila: 0, ancho: 1, alto: 1 }, tipo);
      expect(p.ancho, tipo).toBeGreaterThanOrEqual(tamanoMinimo(tipo).ancho);
      expect(p.alto, tipo).toBeGreaterThanOrEqual(tamanoMinimo(tipo).alto);
      expect(p.col + p.ancho, tipo).toBeLessThanOrEqual(12);
    }
    const t = cambiarTipo(tablero(), "a", "mapa_cobertura");
    expect(pos(t, "a")).toMatchObject({ ancho: 7, alto: 10 });
    expect(sinSolapes(t)).toBe(true);
  });

  it("cambiarTipo a un tipo sin consulta la deja en null", () => {
    const t = cambiarTipo(tablero(), "a", "texto");
    expect(t.paginas[0].bloques.find((x) => x.id === "a")!.consulta).toBeNull();
  });
});

describe("páginas y título", () => {
  it("agregarPagina usa un nombre que no se repite", () => {
    const { documento, id } = agregarPagina(tablero(), undefined, azarFijo(0.7));
    expect(documento.paginas.at(-1)).toMatchObject({ id, nombre: "Página 3", bloques: [] });
    valeParaR(documento);
  });

  it("renombrar con un nombre vacío no cambia nada", () => {
    const t0 = tablero();
    expect(renombrarPagina(t0, "p1", "   ")).toBe(t0);
    expect(renombrarPagina(t0, "p1", "  Panorama   general ").paginas[0].nombre).toBe("Panorama general");
  });

  it("duplicar con otra categoría deja la copia después del original, con su filtro fijo", () => {
    const { documento, id } = duplicarPagina(tablero(), "p1", { nombre: "P1, Mujer", filtro: { variable: "sexo", codigo: "2" } }, azarFijo(0.11, 0.22, 0.33, 0.44, 0.55));
    expect(documento.paginas.map((p) => p.id)).toEqual(["p1", id, "p2"]);
    const copia = documento.paginas[1];
    expect(copia.filtro).toEqual({ variable: "sexo", codigo: "2" });
    expect(copia.bloques.map((b) => b.id)).not.toContain("a");
    valeParaR(documento);
  });

  it("borrar una página abre la anterior y se lleva sus vistas; la última no se borra", () => {
    const t0: Tablero = { ...tablero(), vistas: [{ id: "v1", nombre: "V", pagina: "p2", filtro: [] }] };
    const { documento, abierta } = borrarPagina(t0, "p2");
    expect(abierta).toBe("p1");
    expect(documento.vistas).toEqual([]);
    const sola = { ...tablero(), paginas: [tablero().paginas[0]] };
    expect(borrarPagina(sola, "p1").documento).toBe(sola);
  });

  it("el título del tablero se limpia de espacios y puede quedar vacío", () => {
    const t = renombrarTablero(tablero(), "  Encuesta   territorial ");
    expect(t.identidad.titulo).toBe("Encuesta territorial");
    expect(renombrarTablero(t, "").identidad.titulo).toBe("");
  });
});

function pasoVacio(id: string): Tablero["recorridos"][number]["pasos"][number] {
  return {
    id,
    maqueta: "grafico",
    pagina: null,
    foco: null,
    foco_b: null,
    item: null,
    filtro: [],
    filtro_a: [],
    filtro_b: [],
    comparar: null,
    titular: "",
    apoyo: "",
    nota: "",
    puntos: [],
    alinear: null,
    enfasis: null,
    anotaciones: [],
    construir: null,
    transicion: null,
    duracion: null,
    tramo: null,
    imagen: null,
    imagen_alt: "",
    division: null,
    mapa_modo: null,
    saltar_sin_cifra: false,
  };
}

/** Base en la que escriben las pruebas de capas: las capas del documento van por base. */
const B = "docentes";

describe("datos del tablero (sección Datos)", () => {
  const opcionesEscala = [
    { codigo: "1", etiqueta: "Totalmente en desacuerdo" },
    { codigo: "2", etiqueta: "En desacuerdo" },
    { codigo: "3", etiqueta: "Ni de acuerdo ni en desacuerdo" },
    { codigo: "4", etiqueta: "De acuerdo" },
    { codigo: "5", etiqueta: "Totalmente de acuerdo" },
    { codigo: "98", etiqueta: "No sabe" },
    { codigo: "99", etiqueta: "Prefiere no responder" },
  ];

  it("excluir e incluir una pregunta; repetir no cambia el documento", () => {
    const t = excluirPregunta(tablero(), B, "v_a", true);
    expect(t.excluidas).toEqual({ [B]: ["v_a"] });
    expect(excluirPregunta(t, B, "v_a", true)).toBe(t);
    // Sin excluidas, la base no deja su capa vacía en el documento.
    expect(excluirPregunta(t, B, "v_a", false).excluidas).toEqual({});
    // Excluir en otra base no toca la primera: un mismo nombre es otra pregunta en otra base.
    expect(excluirPregunta(t, "estudiantes", "v_a", true).excluidas).toEqual({ [B]: ["v_a"], estudiantes: ["v_a"] });
  });

  it("el rótulo vacío se quita y el tablero vuelve al enunciado", () => {
    const t = rotularPregunta(tablero(), B, "sexo", "  Sexo  ");
    expect(t.rotulos).toEqual({ [B]: { sexo: "Sexo" } });
    expect(rotularPregunta(t, B, "sexo", " ").rotulos).toEqual({});
  });

  it("declarar, ordenar y dar forma a los filtros; al quitarlo se va su forma", () => {
    let t = declararFiltro(tablero(), "sexo", true);
    t = declararFiltro(t, "edu", true);
    t = formaDeFiltro(t, "edu", "desplegable");
    t = moverFiltro(t, "edu", -1);
    expect(t.cortes.variables).toEqual(["edu", "sexo"]);
    expect(moverFiltro(t, "edu", -1)).toBe(t);
    t = declararFiltro(t, "edu", false);
    expect(t.cortes).toMatchObject({ variables: ["sexo"], formas: {} });
    // R rechaza la forma de un filtro no declarado.
    expect(formaDeFiltro(t, "edu", "fichas")).toBe(t);
    valeParaR(t);
    expect(combinarDosFiltros(t, true).cortes.cruzar_dos).toBe(true);
  });

  it("los extremos de una escala salen por código y dejan fuera 98 y 99", () => {
    const e = extremosDeEscala(opcionesEscala);
    expect(e?.favorable).toEqual({ id: "favorable", etiqueta: "De acuerdo o totalmente de acuerdo", codigos: ["4", "5"] });
    expect(e?.desfavorable).toEqual({ id: "desfavorable", etiqueta: "En desacuerdo o totalmente en desacuerdo", codigos: ["1", "2"] });
    expect(extremosDeEscala([{ codigo: "1", etiqueta: "Sí" }, { codigo: "2", etiqueta: "No" }])).toBeNull();
  });

  it("una escala de 7 con \"SIN INF\" en el 8 sigue siendo escala, y SIN INF no entra a ningún extremo", () => {
    const siete = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ codigo: String(n), etiqueta: n === 1 ? "Totalmente en desacuerdo" : n === 7 ? "Totalmente de acuerdo" : String(n) }));
    const e = extremosDeEscala([...siete, { codigo: "8", etiqueta: "SIN INF" }]);
    expect(e?.favorable.codigos).toEqual(["6", "7"]);
    expect(e?.desfavorable.codigos).toEqual(["1", "2"]);
    expect(extremosDeEscala([...siete, { codigo: "8", etiqueta: "No corresponde", no_sustantiva: true }])?.favorable.codigos).toEqual(["6", "7"]);
  });

  it("una escala de lo positivo a lo negativo pone el lado favorable en los códigos bajos", () => {
    const sat = ["Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho"].map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
    const e = extremosDeEscala(sat);
    expect(e?.favorable).toEqual({ id: "favorable", etiqueta: "Satisfecho o muy satisfecho", codigos: ["2", "1"] });
    expect(e?.desfavorable).toEqual({ id: "desfavorable", etiqueta: "Insatisfecho o muy insatisfecho", codigos: ["5", "4"] });
  });

  it("con etiquetas largas el extremo lleva un nombre breve y no se corta a mitad de palabra", () => {
    const largas = [1, 2, 3, 4].map((n) => ({ codigo: String(n), etiqueta: `Trabaja en empleo ${n} o en una actividad generadora de ingresos de tipo ${n}` }));
    const e = extremosDeEscala(largas);
    expect(e?.favorable.etiqueta).toBe("Los dos más altos");
    expect(e?.desfavorable.etiqueta).toBe("Los dos más bajos");
    const tres = extremosDeEscala([1, 2, 3].map((n) => ({ codigo: String(n), etiqueta: `Una etiqueta muy larga número ${n} que no cabe en un nombre corto de grupo` })));
    expect(tres?.favorable.etiqueta).toBe("El más alto");
  });

  it("una agrupación que solapa otra o cita un código que no existe no se guarda y dice por qué", () => {
    const otros = { id: ID_OTROS, etiqueta: "Otros", codigos: ["98", "99"] };
    const mala = { id: "u-1", etiqueta: "No responde", codigos: ["99", "77"] };
    const problemas = problemasDeAgrupaciones([otros, mala], opcionesEscala);
    expect(problemas.some((p) => p.includes("código 77"))).toBe(true);
    expect(problemas.some((p) => p.includes("está en Otros y en No responde"))).toBe(true);
    const t0 = tablero();
    expect(ponerAgrupaciones(t0, B, "A7", [otros, mala], opcionesEscala)).toBe(t0);
  });

  it("poner extremos conserva Otros; quitarlos deja solo Otros; una lista vacía borra la pregunta", () => {
    const otros = { id: ID_OTROS, etiqueta: "Otros", codigos: ["98", "99"] };
    const con = conExtremos([otros], extremosDeEscala(opcionesEscala), true);
    let t = ponerAgrupaciones(tablero(), B, "A7", con, opcionesEscala);
    expect(t.agrupaciones[B].A7.map((g) => g.id)).toEqual([ID_OTROS, "desfavorable", "favorable"]);
    valeParaR(t);
    t = ponerAgrupaciones(t, B, "A7", conExtremos(t.agrupaciones[B].A7, null, false), opcionesEscala);
    expect(t.agrupaciones[B].A7.map((g) => g.id)).toEqual([ID_OTROS]);
    expect(ponerAgrupaciones(t, B, "A7", [], opcionesEscala).agrupaciones).toEqual({});
  });
});

describe("mostrar el número de casos", () => {
  it("cambia mostrar_casos, nace apagado, y sigue siendo un documento válido", () => {
    const t = tableroVacio();
    expect(t.mostrar_casos).toBe(false);
    expect(t.proteccion).toBe("aviso");
    const con = mostrarCasos(t, true);
    expect(con.mostrar_casos).toBe(true);
    expect(normalizarTablero(con).mostrar_casos).toBe(true);
    expect(mostrarCasos(con, true)).toBe(con);
    expect(mostrarCasos(con, false).mostrar_casos).toBe(false);
  });
});

describe("territorio", () => {
  it("declarar pregunta y nivel; cambiar cualquiera borra las áreas; null lo quita", () => {
    let t = declararTerritorio(tableroVacio(), B, "dist", "distrito");
    expect(t.territorio).toEqual({ [B]: { variable: "dist", nivel: "distrito", ambitos: [] } });
    t = emparejarArea(t, B, "ate", "150103");
    expect(declararTerritorio(t, B, "dist", "distrito")).toBe(t);
    expect(declararTerritorio(t, B, "dist", "provincia").territorio[B]?.ambitos).toEqual([]);
    expect(declararTerritorio(t, B, null, "distrito").territorio).toEqual({});
  });

  it("dos categorías comparten un área (se suman en el mapa) y null deja la categoría sin área", () => {
    let t = emparejarArea(declararTerritorio(tableroVacio(), B, "dist", "distrito"), B, "ate", "150103");
    t = emparejarArea(t, B, "sjl", "150103");
    const juntas = [{ codigo: "ate", ubigeo: "150103" }, { codigo: "sjl", ubigeo: "150103" }];
    expect(t.territorio[B]?.ambitos).toEqual(juntas);
    expect(normalizarTablero(t).territorio[B]?.ambitos).toEqual(juntas);
    expect(emparejarArea(t, B, "sjl", null).territorio[B]?.ambitos).toEqual([{ codigo: "ate", ubigeo: "150103" }]);
  });
});
