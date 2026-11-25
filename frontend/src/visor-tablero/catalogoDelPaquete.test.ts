/**
 * El catálogo del paquete responde solo lo que viaja: un estado de página está si su archivo está en el índice; una
 * comparación, si alguna escena la guardó con el mismo bloque, pregunta, parte y corte. Con otro corte nunca sirve: sería
 * la cifra de otro filtro.
 */
import { describe, expect, it } from "vitest";

import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import type { Bloque, IndiceDelPaquete, Pagina, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import type { GrupoDeCarga } from "../features/dashboard/tablero/escenas/entradas";
import { FUERA_DEL_CORTE } from "../features/dashboard/tablero/escenas/pedidoComparado";
import type { ComparacionPublicada } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { comparacionDelPaquete, crearCatalogo, escenasConArchivo, faltaDelGrupo, gruposConSuOrigen, gruposDelCatalogo } from "./catalogoDelPaquete";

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
});
