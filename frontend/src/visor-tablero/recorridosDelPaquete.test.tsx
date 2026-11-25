// @vitest-environment happy-dom
/**
 * Gráficos propios y comparaciones de un recorrido en el visor: se leen de `datos/_recorridos/` de un paquete real
 * (recorte mínimo de un paquete armado con el motor, `fixtures/paquete-con-escenas/`). El escenario pide las cifras
 * por grupos de `resolverEscena`; aquí se comprueba cada grupo contra los archivos, sin calcular nada.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { crearUseCargasDeOrigen, SIN_ESTE_FILTRO, type OrigenDeEscenas } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import { resolverEscena } from "../features/dashboard/tablero/escenas/entradas";
import type { CargasDeGrupos } from "../features/dashboard/tablero/escenas/fuente";
import { normalizarTablero } from "../features/dashboard/tablero/modelo/normalizar";
import { bloqueComparado } from "../features/dashboard/tablero/modelo/consultaComparada";
import { Cruce } from "../features/dashboard/tablero/bloques/Cruce";
import { contextoDePrueba } from "../features/dashboard/tablero/bloques/pruebaDeBloques";
import type { Bloque, Filtro, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { ArchivoAusente, normalizarComparacionesDeEscena, origenDelPaquete, rutaDeComparacionesDeEscena, rutaDeEstado, rutaDeEstadoDeRecorrido, type LectorDeArchivos } from "./origenPaquete";

const RAIZ = path.join(__dirname, "fixtures", "paquete-con-escenas");
const crudo = (ruta: string): unknown => JSON.parse(readFileSync(path.join(RAIZ, ruta), "utf8"));
const tablero: Tablero = normalizarTablero(crudo("tablero.json"));
const recorrido: Recorrido = tablero.recorridos[0];
const VARIABLES = tablero.cortes.variables;

/** Lector sobre la carpeta del fixture: lo que no está es un archivo ausente, como un 404. */
function lector(leidos: string[] = []): LectorDeArchivos {
  return async (ruta) => {
    leidos.push(ruta);
    try {
      return crudo(ruta);
    } catch {
      throw new ArchivoAusente(ruta);
    }
  };
}

const SJL: Filtro = { variable: "M5_district", codigo: "sjl" };
const escena = (id: string) => {
  const e = recorrido.pasos.find((p) => p.id === id)?.escena;
  if (!e) throw new Error(`El fixture no trae la escena ${id}.`);
  return e;
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("rutas de los recorridos en el paquete", () => {
  it("los gráficos propios usan el mismo nombre de estado que una página, bajo datos/_recorridos/<recorrido>", () => {
    expect(rutaDeEstadoDeRecorrido("r1", [], VARIABLES)).toBe("datos/_recorridos/r1/todos.json");
    expect(rutaDeEstadoDeRecorrido("r1", [SJL], VARIABLES)).toBe("datos/_recorridos/r1/M5_district=sjl.json");
    expect(rutaDeEstadoDeRecorrido("r 1", [SJL], VARIABLES)).toBe("datos/_recorridos/r~201/M5_district=sjl.json");
    // Lo único que cambia respecto de una página es la carpeta.
    expect(rutaDeEstado("panorama", [SJL], VARIABLES).replace("datos/panorama/", "")).toBe(rutaDeEstadoDeRecorrido("r1", [SJL], VARIABLES).replace("datos/_recorridos/r1/", ""));
  });

  it("las comparaciones de una escena van en escena~<escena>.json", () => {
    expect(rutaDeComparacionesDeEscena("r1", "e13")).toBe("datos/_recorridos/r1/escena~e13.json");
    expect(rutaDeComparacionesDeEscena("r1", "e 13")).toBe("datos/_recorridos/r1/escena~e~2013.json");
  });
});

describe("comparaciones guardadas (escena~e13.json real)", () => {
  it("se leen con bloque, lado, pregunta, corte y su resultado cruzado", () => {
    const lista = normalizarComparacionesDeEscena(crudo("datos/_recorridos/r1/escena~e13.json"));
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ bloque: "barras_3", lado: null, comparar: "E2_sex", corte: [] });
    expect(lista[0].resultado?.medida).toBe("cruce");
    expect(lista[0].resultado?.celdas.length).toBeGreaterThan(0);
  });

  it("una entrada sin bloque o sin pregunta de comparar no se inventa", () => {
    expect(normalizarComparacionesDeEscena({ resultados: [{ comparar: "E2_sex", resultado: null }, { bloque: "b1", resultado: null }] })).toEqual([]);
    expect(normalizarComparacionesDeEscena({})).toEqual([]);
    expect(normalizarComparacionesDeEscena({ resultados: [{ bloque: "b1", lado: "x", comparar: "E2_sex", corte: [{ variable: "v" }], resultado: null }] })).toEqual([
      { bloque: "b1", lado: null, comparar: "E2_sex", via: "cruce", parte: null, corte: [], resultado: null },
    ]);
  });
});

describe("origen del paquete: gráficos propios y comparaciones", () => {
  it("un gráfico propio lee el estado de su filtro, y con la pregunta del propio gráfico lee todos.json", async () => {
    const leidos: string[] = [];
    const origen = origenDelPaquete(lector(leidos), tablero);
    const g = recorrido.graficos[0];
    const pagina = { id: "_recorridos:r1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [{ id: g.id, tipo: g.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: g.consulta, aspecto: g.aspecto, interaccion: g.interaccion, animacion: {} }] };
    const sin = await origen.resultadosDePropios?.("r1", pagina, []);
    expect(sin?.resultados.g_prop?.base).toBe(1283);
    const con = await origen.resultadosDePropios?.("r1", pagina, [SJL]);
    expect(con?.resultados.g_prop?.corte).toEqual([SJL]);
    expect(leidos).toEqual(expect.arrayContaining(["datos/_recorridos/r1/todos.json", "datos/_recorridos/r1/M5_district=sjl.json"]));
    // g_prop pregunta M3_edu: un filtro sobre esa pregunta no lo parte y se lee el total.
    const leidosDeLaPropia: string[] = [];
    await origenDelPaquete(lector(leidosDeLaPropia), tablero).resultadosDePropios?.("r1", pagina, [{ variable: "M3_edu", codigo: "1" }]);
    expect(leidosDeLaPropia).toEqual(["datos/_recorridos/r1/todos.json"]);
  });

  it("un estado que el paquete no trae queda como faltante con su corte, sin lanzar", async () => {
    const origen = origenDelPaquete(lector(), tablero);
    const g = recorrido.graficos[0];
    const pagina = { id: "_recorridos:r1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [{ id: g.id, tipo: g.tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: g.consulta, aspecto: g.aspecto, interaccion: g.interaccion, animacion: {} }] };
    const otro: Filtro = { variable: "M5_district", codigo: "no_existe" };
    const r = await origen.resultadosDePropios?.("r1", pagina, [otro]);
    expect(r?.resultados).toEqual({});
    expect(r?.faltan.get("g_prop")).toEqual([otro]);
  });

  it("las comparaciones de una escena se leen una vez; sin archivo dan null; otro error se propaga", async () => {
    const leidos: string[] = [];
    const origen = origenDelPaquete(lector(leidos), tablero);
    expect((await origen.comparacionesDeEscena?.("r1", "e13"))?.length).toBe(1);
    await origen.comparacionesDeEscena?.("r1", "e13");
    expect(leidos).toEqual(["datos/_recorridos/r1/escena~e13.json"]);
    expect(await origen.comparacionesDeEscena?.("r1", "e99")).toBeNull();
    const roto = origenDelPaquete(async () => Promise.reject(new Error("El archivo respondió 500.")), tablero);
    await expect(roto.comparacionesDeEscena?.("r1", "e13")).rejects.toThrow("500");
  });
});

/** Monta el hook del visor sobre el paquete real y devuelve lo último que entregó. */
async function cargasDe(origen: OrigenDeEscenas, idEscena: string, filtroDeLector: Filtro[] | null = null) {
  const resuelta = resolverEscena(tablero, recorrido, escena(idEscena));
  const grupos = filtroDeLector ? resuelta.grupos.map((g) => ({ ...g, filtro: filtroDeLector })) : resuelta.grupos;
  const useCargas = crearUseCargasDeOrigen(origen, recorrido);
  const ultimo: { v: CargasDeGrupos | null } = { v: null };
  function Sonda() {
    ultimo.v = useCargas(grupos);
    return null;
  }
  await act(async () => root.render(<Sonda />));
  await act(async () => {
    await new Promise((r) => setTimeout(r, 10));
  });
  return { ultimo, grupos };
}

describe("escenas del paquete real con el hook del visor", () => {
  it("la escena de un gráfico propio (e14) dibuja sus cifras del archivo de su estado", async () => {
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(lector(), tablero), "e14");
    expect(grupos.map((g) => g.propio)).toEqual([true]);
    expect(ultimo.v?.porGrupo[grupos[0].clave].g_prop).toMatchObject({ estado: "listo", resultado: { base: 1283 } });
    expect(ultimo.v?.calculando).toBe(false);
  });

  it("un gráfico propio responde al filtro del lector con su estado, igual que una página", async () => {
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(lector(), tablero), "e14", [SJL]);
    expect(ultimo.v?.porGrupo[grupos[0].clave].g_prop).toMatchObject({ estado: "listo", resultado: { corte: [SJL] } });
  });

  it("un filtro que el paquete no publicó para el gráfico propio dice 'No disponible con este filtro'", async () => {
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(lector(), tablero), "e14", [{ variable: "M5_district", codigo: "no_existe" }]);
    expect(ultimo.v?.porGrupo[grupos[0].clave].g_prop).toEqual(SIN_ESTE_FILTRO);
  });

  it("la escena que compara (e13) dibuja la comparación guardada con su pregunta", async () => {
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(lector(), tablero), "e13");
    // El comparado y su Total: el mismo gráfico sin comparar, que se lee de los datos de su página. Este recorte del
    // paquete no trae los datos de la página: el Total llega como error y el comparado se dibuja sin él.
    expect(grupos.map((g) => g.comparado)).toEqual([true, false]);
    expect(grupos[1].pagina.bloques.map((b) => [b.id, b.consulta?.cruce ?? null])).toEqual([["barras_3", null]]);
    const c = ultimo.v?.porGrupo[grupos[0].clave].barras_3;
    expect(c).toMatchObject({ estado: "listo", resultado: { medida: "cruce" } });
    expect(ultimo.v?.porGrupo[grupos[1].clave].barras_3?.estado).toBe("error");
  });

  it("la comparación de e13 trae la base de cada grupo y el visor la dice junto a su nombre (Otro, 2 casos)", async () => {
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(lector(), tablero), "e13");
    const carga = ultimo.v?.porGrupo[grupos[0].clave].barras_3;
    if (carga?.estado !== "listo" || !carga.resultado) throw new Error("La comparación de e13 no llegó.");
    const bases = new Map(carga.resultado.celdas.map((c) => [c.segmento_etiqueta, c.denominador]));
    expect([...bases]).toEqual([["Hombre", 640], ["Mujer", 641], ["Otro", 2]]);
    expect(carga.resultado.celdas.every((c) => c.n === null)).toBe(true);
    const bloque = bloqueComparado(tablero.paginas[0].bloques.find((b) => b.id === "barras_3") as Bloque, "E2_sex");
    await act(async () => root.render(<Cruce bloque={bloque} carga={carga} contexto={contextoDePrueba()} resaltado={null} />));
    expect([...host.querySelectorAll(".tb-escala-ley li")].map((li) => li.textContent)).toEqual(["Hombre640 casos", "Mujer641 casos", "Otro2 casos"]);
  });

  it("la comparación con un filtro del lector que el paquete no guardó no muestra la cifra de otro filtro", async () => {
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(lector(), tablero), "e13", [SJL]);
    expect(ultimo.v?.porGrupo[grupos[0].clave].barras_3).toEqual(SIN_ESTE_FILTRO);
  });

  it("un paquete cuya escena declara un filtro y cuyo archivo trae otro corte no muestra esa cifra", async () => {
    const conFiltro: Recorrido = { ...recorrido, pasos: recorrido.pasos.map((p) => (p.id === "e13" && p.escena ? { ...p, escena: { ...p.escena, estado: { ...p.escena.estado, filtro: [SJL] } } } : p)) };
    const resuelta = resolverEscena(tablero, conFiltro, conFiltro.pasos.find((p) => p.id === "e13")?.escena ?? escena("e13"));
    const useCargas = crearUseCargasDeOrigen(origenDelPaquete(lector(), tablero), conFiltro);
    const ultimo: { v: CargasDeGrupos | null } = { v: null };
    function Sonda() {
      ultimo.v = useCargas(resuelta.grupos);
      return null;
    }
    await act(async () => root.render(<Sonda />));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(ultimo.v?.porGrupo[resuelta.grupos[0].clave].barras_3).toEqual(SIN_ESTE_FILTRO);
  });

  it("el archivo de comparaciones ausente (404) no tumba la escena: dice que el paquete no trae el gráfico", async () => {
    const sinComparaciones: LectorDeArchivos = async (ruta) => {
      if (ruta.includes("escena~")) throw new ArchivoAusente(ruta);
      return lector()(ruta);
    };
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(sinComparaciones, tablero), "e13");
    expect(ultimo.v?.porGrupo[grupos[0].clave].barras_3).toEqual({ estado: "no_publicado" });
  });

  it("el archivo de un gráfico propio ausente (404 sin filtro) es no_publicado y no lanza", async () => {
    const sinPropios: LectorDeArchivos = async (ruta) => {
      if (ruta.startsWith("datos/_recorridos/r1/") && !ruta.includes("escena~")) throw new ArchivoAusente(ruta);
      return lector()(ruta);
    };
    const { ultimo, grupos } = await cargasDe(origenDelPaquete(sinPropios, tablero), "e14");
    expect(ultimo.v?.porGrupo[grupos[0].clave].g_prop).toEqual({ estado: "no_publicado" });
  });
});
