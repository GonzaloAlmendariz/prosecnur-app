/**
 * El catálogo del paquete responde solo lo que viaja: un estado de página está si su archivo está en el índice; una
 * comparación, si alguna escena la guardó con el mismo bloque, pregunta, parte y corte. Con otro corte nunca sirve: sería
 * la cifra de otro filtro.
 */
import { describe, expect, it } from "vitest";

import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import type { Bloque, IndiceDelPaquete, Pagina, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import type { GrupoDeCarga, OrigenDeLaParte } from "../features/dashboard/tablero/escenas/entradas";
import { FUERA_DEL_CORTE } from "../features/dashboard/tablero/escenas/pedidoComparado";
import type { ComparacionPublicada } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { normalizarGruposDeEscena } from "./origenPaquete";
import { comparacionDelPaquete, crearCatalogo, escenasConArchivo, faltaDelGrupo, gruposConSuOrigen, gruposDelCatalogo, panelesDelCatalogo } from "./catalogoDelPaquete";

const barras: Bloque = {
  id: "edu",
  tipo: "barras",
  posicion: { col: 0, fila: 0, ancho: 6, alto: 6 },
  consulta: { medida: "frecuencia", variables: ["M3_edu"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto: { titulo: "Nivel educativo" },
  interaccion: {},
  animacion: {},
};
const pagina: Pagina = { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [barras] };
const tablero: Tablero = { ...tableroVacio(), cortes: { variables: ["E2_sex"], cruzar_dos: false, formas: {} }, paginas: [pagina] };
const indice = (rutas: string[]): IndiceDelPaquete => ({
  schema: "paquete/v1",
  generado: "",
  visor: true,
  resumen: { paginas: 1, bloques: 1, filtros: { variables: ["E2_sex"], cruzar_dos: false }, estados: 2, completos: 2, base_insuficiente: 0, sin_publicar: 0, categorias: [] },
  carpetas: [],
  recursos: [],
  listas: [],
  archivos: rutas.map((ruta) => ({ ruta, clase: "json", bytes: 1 })),
  peso_total_bytes: 0,
});
const comparada = (corte: { variable: string; codigo: string }[], lado: "a" | "b" | null = null): ComparacionPublicada => ({ bloque: "edu", lado, comparar: "E2_sex", via: "cruce", parte: null, corte, resultado: null });
const grupo = (filtro: { variable: string; codigo: string }[], comparado = false): GrupoDeCarga => ({
  clave: "g",
  pagina: { ...pagina, bloques: [barras] },
  filtro,
  propio: false,
  comparado,
  ...(comparado ? { partes: { edu: { escena: "s5~vivo3", bloque: "edu", lado: null, comparar: "E2_sex", parte: null } } } : {}),
});

describe("catálogo del paquete", () => {
  const rutas = ["datos/p1/todos.json", "datos/p1/E2_sex=1.json", "datos/_recorridos/r1/escena~s2.json"];
  const escenas = { s2: { comparaciones: [comparada([])], grupos: [{ comparar: "E2_sex", corte: [], categorias: [{ codigo: "1", etiqueta: "Hombre", n: 40 }, { codigo: "2", etiqueta: "Mujer", n: 60 }] }] } };
  const c = crearCatalogo(tablero, "r1", indice(rutas), escenas, ["s2"]);

  it("lee del índice qué escenas traen su archivo", () => {
    expect(escenasConArchivo(indice(rutas), "r1", ["s1", "s2", "s3"])).toEqual(["s2"]);
    expect(escenasConArchivo(null, "r1", ["s2"])).toEqual([]);
  });

  it("un estado de página está si su archivo viaja; otro filtro, no", () => {
    expect(faltaDelGrupo(c, grupo([]))).toBeNull();
    expect(faltaDelGrupo(c, grupo([{ variable: "E2_sex", codigo: "1" }]))).toBeNull();
    expect(faltaDelGrupo(c, grupo([{ variable: "E2_sex", codigo: "2" }]))).toBe("filtro");
  });

  it("una comparación guardada en otra escena sirve con el mismo corte y no con otro", () => {
    const o = { escena: "s5~vivo3", bloque: "edu", lado: null, comparar: "E2_sex", parte: null };
    expect(comparacionDelPaquete(c, o, [])).toEqual({ escena: "s2", lado: null });
    expect(comparacionDelPaquete(c, o, [{ variable: "M5_district", codigo: "ate" }])).toBeNull();
    expect(faltaDelGrupo(c, grupo([], true))).toBeNull();
    expect(faltaDelGrupo(c, grupo([{ variable: "M5_district", codigo: "ate" }], true))).toBe("comparar");
  });

  // Una comparación guardada es una cifra con su base: solo sirve a quien pide esa misma cifra (revisión de contratos, K10).
  describe("una comparación guardada no se presta a otra cifra", () => {
    const o: OrigenDeLaParte = { escena: "s5~vivo3", bloque: "edu", lado: null, comparar: "E2_sex", parte: null };
    const otro: Bloque = { ...barras, id: "ocupacion", consulta: barras.consulta ? { ...barras.consulta, variables: ["L1_ocup"] } : null };
    const deOtro = (b: Bloque, origen: OrigenDeLaParte): GrupoDeCarga => ({ clave: "g", pagina: { ...pagina, bloques: [b] }, filtro: [], propio: false, comparado: true, partes: { [b.id]: origen } });

    it("otro bloque: la de Nivel educativo por sexo no es la de Ocupación por sexo", () => {
      expect(comparacionDelPaquete(c, o, [])).toEqual({ escena: "s2", lado: null });
      expect(comparacionDelPaquete(c, { ...o, bloque: "ocupacion" }, [])).toBeNull();
      expect(faltaDelGrupo(c, deOtro(otro, { ...o, bloque: "ocupacion" }))).toBe("comparar");
      // El origen no se cambia por el de otra escena: sigue apuntando a la suya, que no tiene archivo.
      expect(gruposConSuOrigen(c, [deOtro(otro, { ...o, bloque: "ocupacion" })])[0].partes?.ocupacion.escena).toBe("s5~vivo3");
    });

    it("otra pregunta de comparar: la guardada por sexo no es la de por distrito", () => {
      expect(comparacionDelPaquete(c, { ...o, comparar: "M5_district" }, [])).toBeNull();
      expect(faltaDelGrupo(c, deOtro(barras, { ...o, comparar: "M5_district" }))).toBe("comparar");
    });

    it("otra parte: el cruce entero no es un grupo, ni un grupo es otro", () => {
      // Guardada sin parte (el cruce): no sirve a quien pide el grupo 1.
      expect(comparacionDelPaquete(c, { ...o, parte: "1" }, [])).toBeNull();
      expect(faltaDelGrupo(c, deOtro(barras, { ...o, parte: "1" }))).toBe("comparar");
      // Guardada grupo por grupo: cada una sirve a su grupo, no al otro ni a quien pide el cruce.
      const porGrupos = crearCatalogo(tablero, "r1", indice(rutas), { s2: { comparaciones: [{ ...comparada([]), via: "grupos", parte: "1" }], grupos: null } }, ["s2"]);
      expect(comparacionDelPaquete(porGrupos, { ...o, parte: "1" }, [])).toEqual({ escena: "s2", lado: null });
      expect(comparacionDelPaquete(porGrupos, { ...o, parte: "2" }, [])).toBeNull();
      expect(comparacionDelPaquete(porGrupos, o, [])).toBeNull();
    });
  });

  it("la parte comparada de la escena viva se lee del archivo de la escena que la guardó", () => {
    const [g] = gruposConSuOrigen(c, [grupo([], true)]);
    expect(g.partes?.edu.escena).toBe("s2");
  });

  it("los grupos de comparar salen de cualquier escena con ese corte; con otro corte, el gráfico no está", () => {
    const gruposDe = gruposDelCatalogo(c);
    expect(gruposDe("E2_sex", [], null, "s9")).toHaveLength(2);
    expect(gruposDe("E2_sex", [{ variable: "M3_edu", codigo: "1" }], null, "s9")).toBe(FUERA_DEL_CORTE);
    expect(gruposDe("M3_edu", [], null, "s9")).toBeNull();
    // Mientras se leen los archivos de las escenas, se espera.
    expect(gruposDelCatalogo(crearCatalogo(tablero, "r1", indice(rutas), {}, ["s2"]))("M3_edu", [], null, "s9")).toBeUndefined();
  });

  it("paneles o sustitución se deciden con la comparación del mismo corte y del mismo lado (F7)", () => {
    const via = (v: ComparacionPublicada["via"], corte: { variable: string; codigo: string }[], lado: "a" | "b" | null = null): ComparacionPublicada => ({ ...comparada(corte, lado), via: v });
    const otro = { variable: "M5_district", codigo: "ate" };
    // Con otro corte se guardó por sustitución; con este, en paneles: manda la de este corte.
    const conDos = crearCatalogo(tablero, "r1", indice(rutas), { s2: { comparaciones: [via("sustitucion", [otro]), via("grupos", [])], grupos: null } }, ["s2"]);
    const paneles = panelesDelCatalogo(conDos);
    const o = { escena: "s5", bloque: "edu", lado: null, comparar: "E2_sex" };
    expect(paneles(o, [])).toBe(true);
    expect(paneles(o, [otro])).toBe(false);
    // Un corte que ninguna guardó no se sabe.
    expect(paneles(o, [{ variable: "M5_district", codigo: "sjl" }])).toBeUndefined();
    // Al revés: la de otro corte en paneles no hace paneles a la de este.
    const alReves = crearCatalogo(tablero, "r1", indice(rutas), { s2: { comparaciones: [via("grupos", [otro]), via("sustitucion", [])], grupos: null } }, ["s2"]);
    expect(panelesDelCatalogo(alReves)(o, [])).toBe(false);
    // El mismo lado va primero.
    const lados = crearCatalogo(tablero, "r1", indice(rutas), { s2: { comparaciones: [via("sustitucion", [], "a"), via("grupos", [], "b")], grupos: null } }, ["s2"]);
    expect(panelesDelCatalogo(lados)({ ...o, lado: "b" }, [])).toBe(true);
    expect(panelesDelCatalogo(lados)({ ...o, lado: "a" }, [])).toBe(false);
  });

  it("los grupos se buscan también por su base; un paquete anterior sin base se busca como antes (F6)", () => {
    const grupos = [{ comparar: "E2_sex", base_datos: "b1", corte: [], categorias: [{ codigo: "1", etiqueta: "Hombre", n: 640 }] }];
    const conBase = gruposDelCatalogo(crearCatalogo(tablero, "r1", indice(rutas), { s2: { comparaciones: null, grupos } }, ["s2"]));
    expect(conBase("E2_sex", [], "b1", "s9")).toHaveLength(1);
    expect(conBase("E2_sex", [], "b2", "s9")).toBeNull();
    expect(conBase("E2_sex", [], null, "s9")).toHaveLength(1);
    // Sin base guardada (paquete anterior), cualquier base.
    const anterior = gruposDelCatalogo(crearCatalogo(tablero, "r1", indice(rutas), { s2: { comparaciones: null, grupos: [{ ...grupos[0], base_datos: null }] } }, ["s2"]));
    expect(anterior("E2_sex", [], "b2", "s9")).toHaveLength(1);
    // El lector del paquete lee la base de cada entrada (ejemplo real del motor).
    const leido = normalizarGruposDeEscena({ categorias_de_comparar: [{ comparar: "E2_sex", base_datos: "b1", corte: [], categorias: [{ codigo: "1", etiqueta: "Hombre", n: 640 }, { codigo: "2", etiqueta: "Mujer", n: 641 }, { codigo: "3", etiqueta: "Otro", n: 2 }] }] });
    expect(leido?.[0].base_datos).toBe("b1");
    expect(normalizarGruposDeEscena({ categorias_de_comparar: [{ comparar: "E2_sex", corte: [], categorias: [] }] })?.[0].base_datos).toBeUndefined();
  });
});
