/**
 * Los archivos `escena~<escena>.json` que armó el motor (contrato comparar-guardar-publicar, 3.3; ejemplos reales del
 * commit d7c412bb0, una escena por vía, en `fixtures/escenas-del-motor/`): el visor lee de cada uno la vía, la parte, el
 * corte y los grupos con su corte, y ubica la parte que pide cada bloque comparado. El corte de cada parte se compara sin
 * orden y con el filtro del grupo dentro.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cargasDeComparacion, gruposPublicados, type ComparacionPublicada } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import type { GrupoDeCarga, OrigenDeLaParte } from "../features/dashboard/tablero/escenas/entradas";
import type { Bloque, Consulta, Filtro, Pagina } from "../features/dashboard/tablero/modelo/tipos";
import { normalizarComparacionesDeEscena, normalizarGruposDeEscena } from "./origenPaquete";

const RAIZ = path.join(__dirname, "fixtures", "escenas-del-motor");
const leer = (escena: string): unknown => JSON.parse(readFileSync(path.join(RAIZ, `escena~${escena}.json`), "utf8"));
const partes = (escena: string): ComparacionPublicada[] => normalizarComparacionesDeEscena(leer(escena));

const q = (c: Partial<Consulta>): Consulta => ({ medida: "frecuencia", variables: ["A7_trust"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...c });
const bloque = (id: string, consulta: Consulta): Bloque => ({ id, tipo: "barras", posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta, aspecto: {}, interaccion: {}, animacion: {} });
const pagina = (bloques: Bloque[], filtro: Filtro | null = null): Pagina => ({ id: "p1", nombre: "", icono: "", base_datos: null, filtro, bloques });

/** Un grupo comparado como lo arma `resolverEscena`: cada bloque pedido con su origen. */
function grupo(escena: string, pedidos: { bloque: Bloque; origen: Omit<OrigenDeLaParte, "escena"> }[], filtro: Filtro[] = [], filtroDePagina: Filtro | null = null): Pick<GrupoDeCarga, "pagina" | "filtro" | "partes"> {
  return { pagina: pagina(pedidos.map((p) => p.bloque), filtroDePagina), filtro, partes: Object.fromEntries(pedidos.map((p) => [p.bloque.id, { escena, ...p.origen }])) };
}

describe("archivos de escena del motor", () => {
  it("cada vía se lee con su parte; el bloque es siempre el de la entrada", () => {
    expect(partes("e_cruce").map((c) => [c.bloque, c.via, c.parte])).toEqual([["conf", "cruce", null], ["bat", "cruce", null]]);
    expect(partes("e_grupos").filter((c) => c.bloque === "edad").map((c) => [c.via, c.parte])).toEqual([["grupos", "1"], ["grupos", "2"], ["grupos", "3"]]);
    expect(partes("e_items").map((c) => c.parte)).toEqual(["i_conf", "@smp", "@sjl", "@ate"]);
    expect(partes("e_sust")).toMatchObject([{ bloque: "empleo", via: "sustitucion", parte: null, resultado: { cruce: "M5_district" } }]);
  });

  it("los grupos traen su corte, y también los del segmento de un cruce (paneles y sustitución)", () => {
    const cruce = normalizarGruposDeEscena(leer("e_cruce")) ?? [];
    expect(gruposPublicados(cruce, "M5_district", [{ variable: "M3_edu", codigo: "3" }])?.[0]).toEqual({ codigo: "smp", etiqueta: "San Martín de Porres", n: 128 });
    expect(gruposPublicados(cruce, "M5_district", [])).toBeUndefined();
    const paneles = normalizarGruposDeEscena(leer("e_paneles")) ?? [];
    expect(paneles.map((c) => c.comparar)).toEqual(["M3_edu", "E2_sex"]);
  });

  it("el cruce con el filtro de la escena se ubica por bloque, lado, pregunta y parte", () => {
    const comparado = bloque("conf", q({ medida: "cruce", cruce: "M5_district" }));
    const g = grupo("e_cruce", [{ bloque: comparado, origen: { bloque: "conf", lado: null, comparar: "M5_district", parte: null } }], [{ variable: "M3_edu", codigo: "3" }]);
    expect(cargasDeComparacion(g, null, () => partes("e_cruce")).conf).toMatchObject({ estado: "listo", resultado: { cruce: "M5_district" } });
    // Con otro filtro que el guardado no se muestra la cifra de otro corte.
    const otro = { ...g, filtro: [{ variable: "M3_edu", codigo: "1" }] };
    expect(cargasDeComparacion(otro, null, () => partes("e_cruce")).conf).toEqual({ estado: "no_publicado", causa: "filtro" });
  });

  it("un grupo con el fijo de la página: su corte (grupo y fijo, en el orden de los filtros) vale sin orden", () => {
    const pedidos = ["1", "2", "3"].map((c) => ({ bloque: bloque(`edad_m@${c}`, q({ medida: "media", variables: ["E1_age"], filtro: { variable: "M3_edu", codigo: c } })), origen: { bloque: "edad_m", lado: null, comparar: "M3_edu", parte: c } }));
    const cargas = cargasDeComparacion(grupo("e_fijo", pedidos, [], { variable: "E2_sex", codigo: "2" }), null, () => partes("e_fijo"));
    expect(Object.values(cargas).map((c) => c.estado)).toEqual(["listo", "listo", "listo"]);
    expect(cargas["edad_m@2"]).toMatchObject({ resultado: { medida: "media" } });
  });

  it("una fila mixta: el ítem del cruce y la parte de cada grupo, sin confundirlas", () => {
    const pedidos = [
      { bloque: bloque("fila#i_conf", q({ medida: "cruce", cruce: "M5_district" })), origen: { bloque: "fila", lado: null, comparar: "M5_district", parte: "i_conf" } },
      { bloque: bloque("fila@sjl", q({ medida: "conteo", variables: [], filtro: { variable: "M5_district", codigo: "sjl" } })), origen: { bloque: "fila", lado: null, comparar: "M5_district", parte: "@sjl" } },
    ];
    const cargas = cargasDeComparacion(grupo("e_items", pedidos), null, () => partes("e_items"));
    expect(cargas["fila#i_conf"]).toMatchObject({ estado: "listo", resultado: { medida: "cruce" } });
    expect(cargas["fila@sjl"]).toMatchObject({ estado: "listo", resultado: { medida: "conteo" } });
  });
});
