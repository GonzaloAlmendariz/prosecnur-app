// @vitest-environment happy-dom
/**
 * El gráfico comparado de la tanda 1 (diseño de comparar gráficos, secciones 3.3 y 3.4): filas del gráfico sin comparar
 * ("Otros", primeras), grupos con casos y hasta 12 de mayor base, trama de base pequeña con el mínimo del tablero, y lo
 * que siempre está a la vista: casos de cada grupo, "Total del estudio, N casos", "Total 34.2 %" bajo cada respuesta y
 * la raya del Total; la fila del Total en las apiladas, su columna en el mapa de calor y su fila en el girado, con el
 * pie "Porcentaje de cada grupo.".
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Filtro, Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { armarComparado, contextoDeComparado, gruposDeTodos, tipoDeComparar } from "./comparado";
import { CruceComparado, type FormaDibujada } from "./CruceComparado";

type Grupo = [codigo: string, etiqueta: string, base: number];
type Opcion = [codigo: string, etiqueta: string];

const OPCIONES: Opcion[] = [["1", "Inseguridad"], ["2", "Limpieza pública"], ["3", "Transporte"], ["4", "Falta de áreas verdes"], ["5", "Otro"]];
const SEXO: Grupo[] = [["1", "Mujer", 655], ["2", "Hombre", 628]];

/** Un cruce tal como lo escribe R: cada grupo con su base en `denominador`. */
function cruceDe(grupos: Grupo[], opciones: Opcion[] = OPCIONES, otros?: { codigos: string[]; valor: number }): Resultado {
  const r = normalizarResultado({
    medida: "cruce", variables: ["P1"], cruce: "sexo", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: grupos.reduce((a, g) => a + g[2], 0), avisos: [],
    celdas: grupos.flatMap(([sc, se, base], j) =>
      opciones.map(([c, e], i) => (base === 0
        ? { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: null, n: 0, denominador: 0, estado: "base_insuficiente" }
        : { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: (10 + i + j) / 100, n: null, denominador: base, estado: "publicable" }))),
    grupos: otros ? grupos.map(([sc, se, base]) => ({ codigo: "_otros", etiqueta: "Otros", codigos: otros.codigos, segmento_codigo: sc, segmento_etiqueta: se, valor: otros.valor, n: null, denominador: base, estado: "publicable" })) : [],
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

/** El gráfico sin comparar (el Total), con el filtro que se le pase. */
function totalDe(valores: number[], opciones: Opcion[] = OPCIONES, corte: Filtro[] = [], otros?: { codigos: string[]; valor: number }): Resultado {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["P1"], cruce: null, corte, ponderado: false, escala: "proporcion", orden_filas: "cuestionario",
    proporciones_suman_uno: true, base: 1283, avisos: [],
    celdas: opciones.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: valores[i], n: null, denominador: 1283, estado: "publicable" })),
    grupos: otros ? [{ codigo: "_otros", etiqueta: "Otros", codigos: otros.codigos, segmento_codigo: null, segmento_etiqueta: null, valor: otros.valor, n: null, denominador: 1283, estado: "publicable" }] : [],
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

const MINIMO = { insuficiente: 30 };
const BARRAS = bloqueDePrueba("barras");

describe("armar el comparado", () => {
  it("las filas son las del gráfico sin comparar, en su orden y con su recorte de primeras", () => {
    const total = totalDe([0.137, 0.342, 0.179, 0.219, 0.122]);
    const d = armarComparado(cruceDe(SEXO), total, BARRAS, MINIMO);
    expect(d.filas.map((f) => f.codigo)).toEqual(["1", "2", "3", "4", "5"]);
    expect(d.filas[1].total?.valor).toBe(0.342);
    const mayores = armarComparado(cruceDe(SEXO), total, bloqueDePrueba("barras", {}, { orden: "mayor", primeras: 3 }), MINIMO);
    expect(mayores.filas.map((f) => f.etiqueta)).toEqual(["Limpieza pública", "Falta de áreas verdes", "Transporte"]);
  });

  it("con \"Otros\", la fila de Otros reemplaza a las opciones que reúne, con el Total y sin él", () => {
    const otros = { codigos: ["4", "5"], valor: 0.25 };
    const conTotal = armarComparado(cruceDe(SEXO, OPCIONES, otros), totalDe([0.3, 0.2, 0.25, 0.15, 0.1], OPCIONES, [], otros), BARRAS, MINIMO);
    expect(conTotal.filas.map((f) => f.codigo)).toEqual(["1", "2", "3", "_otros"]);
    const sinTotal = armarComparado(cruceDe(SEXO, OPCIONES, otros), null, BARRAS, MINIMO);
    expect(sinTotal.filas.map((f) => f.codigo)).toEqual(["1", "2", "3", "_otros"]);
    expect(sinTotal.total).toBeNull();
  });

  it("el Total se llama del estudio sin filtro y con el filtro con él, con su base", () => {
    expect(armarComparado(cruceDe(SEXO), totalDe([0.3, 0.2, 0.2, 0.2, 0.1]), BARRAS, MINIMO).total).toEqual({ rotulo: "Total del estudio", base: 1283 });
    expect(armarComparado(cruceDe(SEXO), totalDe([0.3, 0.2, 0.2, 0.2, 0.1], OPCIONES, [{ variable: "zona", codigo: "1" }]), BARRAS, MINIMO).total?.rotulo).toBe("Total con el filtro");
  });

  it("un grupo con menos casos que el mínimo del tablero va con trama; uno sin casos se nombra aparte", () => {
    const d = armarComparado(cruceDe([["1", "Sí", 24], ["2", "No", 1259], ["3", "Cedros", 0]]), null, BARRAS, MINIMO);
    expect(d.grupos.map((g) => [g.etiqueta, g.chica])).toEqual([["Sí", true], ["No", false]]);
    expect(d.sinCasos.map((s) => s.etiqueta)).toEqual(["Cedros"]);
  });

  it("con más de 12 grupos se dibujan los 12 de mayor base, en el orden del cuestionario, nunca por su cifra", () => {
    const barrios: Grupo[] = Array.from({ length: 16 }, (_x, i) => [String(i + 1), `Barrio ${i + 1}`, 100 + i]);
    barrios[0][2] = 20; // el primero, el de menor base, queda fuera aunque su cifra sea la mayor
    const d = armarComparado(cruceDe(barrios), null, BARRAS, MINIMO);
    expect(d.grupos).toHaveLength(12);
    expect(d.grupos.map((g) => g.codigo)).toEqual(["5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "16"]);
    expect(gruposDeTodos(d)).toBe("12 de 16 grupos");
    expect(gruposDeTodos(armarComparado(cruceDe(SEXO), null, BARRAS, MINIMO))).toBeNull();
    // Los que elige el lector en "Ver como" (dos o más con casos) mandan sobre los de partida; todos quedan a la vista.
    const elegidos = armarComparado(cruceDe(barrios), null, BARRAS, MINIMO, ["1", "2", "3"]);
    expect(elegidos.grupos.map((g) => g.codigo)).toEqual(["1", "2", "3"]);
    expect(gruposDeTodos(elegidos)).toBe("3 de 16 grupos");
    expect(elegidos.todos?.map((g) => g.codigo)).toHaveLength(16);
  });

  it("el contexto de la regla: grupos, filas y el largo de sus rótulos", () => {
    const d = armarComparado(cruceDe([["1", "Comerciante en puesto o tienda propia", 206], ["2", "No sabe", 52]]), null, BARRAS, MINIMO);
    expect(contextoDeComparado("barras", d, { w: 1136, h: 464 }, false)).toMatchObject({ tipo: "barras", g: 2, k: 5, letras: [37, 7], palabra: 11, opLetras: 21, palabraOp: 11 });
  });

  it("el tipo de la regla sale del bloque y su medida", () => {
    expect(tipoDeComparar(bloqueDePrueba("barras"))).toBe("barras");
    expect(tipoDeComparar(bloqueDePrueba("barras", { medida: "multiple" }))).toBe("multiple");
    expect(tipoDeComparar(bloqueDePrueba("escala"))).toBe("escala");
    expect(tipoDeComparar(bloqueDePrueba("escala", { variables: ["A", "B"] }))).toBe("bateria");
    expect(tipoDeComparar(bloqueDePrueba("dona"))).toBe("dona");
    expect(tipoDeComparar(bloqueDePrueba("cifra", { medida: "promedio" }))).toBe("promedio");
    expect(tipoDeComparar(bloqueDePrueba("texto"))).toBeNull();
  });

  it("unas líneas o una dispersión de promedios son líneas o dispersión: el tipo manda sobre la medida", () => {
    expect(tipoDeComparar(bloqueDePrueba("lineas", { medida: "promedio" }))).toBe("lineas");
    expect(tipoDeComparar(bloqueDePrueba("lineas", { medida: "media", variables: ["A", "B"] }))).toBe("lineas");
    expect(tipoDeComparar(bloqueDePrueba("dispersion", { medida: "media", variables: ["A", "B"] }))).toBe("dispersion");
    expect(tipoDeComparar(bloqueDePrueba("cifra", { medida: "media" }))).toBe("media");
  });
});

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

const pintar = (r: Resultado, total: Resultado | null, forma: FormaDibujada) => {
  const bloque = bloqueDePrueba("cruce", { medida: "cruce", cruce: "sexo" });
  const carga: CargaDeBloque = { estado: "listo", resultado: r };
  const datos = armarComparado(r, total, BARRAS, MINIMO);
  act(() => root.render(<CruceComparado bloque={bloque} carga={carga} contexto={contextoDePrueba()} resaltado={null} datos={datos} forma={forma} />));
};
/** El texto que se lee de cada nodo: sus piezas separadas como en pantalla (cada rótulo y sus casos van en su caja). */
const leido = (e: Element): string => {
  const partes: string[] = [];
  const recorrer = (n: Node) => (n.nodeType === 3 ? partes.push(n.textContent ?? "") : n.childNodes.forEach(recorrer));
  recorrer(e);
  return partes.join(" ").replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
};
const textos = (sel: string) => [...host.querySelectorAll(sel)].map(leido);

describe("lo que siempre está a la vista al comparar", () => {
  const TOTAL = totalDe([0.342, 0.219, 0.179, 0.137, 0.122]);

  it("pegadas: leyenda con cada grupo y sus casos, el Total del estudio, Total bajo cada respuesta y su raya", () => {
    pintar(cruceDe(SEXO), TOTAL, "pegadas");
    expect(textos(".tb-comparado-ley > li")).toEqual(["Mujer, 655 casos", "Hombre, 628 casos", "Total del estudio, 1,283 casos"]);
    expect(textos(".tb-comparado-total-op")[0]).toBe("Total 34.2 %");
    expect(host.querySelectorAll(".tb-agrupada")).toHaveLength(5);
    // Una raya por grupo bajo cada respuesta, donde terminaba la barra sin comparar.
    const rayas = [...host.querySelectorAll<HTMLElement>(".tb-comparado-raya")];
    expect(rayas).toHaveLength(10);
    expect(rayas[0].style.getPropertyValue("--tb-total")).toBe("0.342");
  });

  it("pegadas: un grupo chico lleva trama y sus casos en aviso, y la nota del mínimo", () => {
    pintar(cruceDe([["1", "Sí", 24], ["2", "No", 1259]]), TOTAL, "pegadas");
    expect(host.querySelectorAll(".tb-agrupada-fila.is-chica")).toHaveLength(5);
    expect(host.querySelector(".tb-comparado-ley > li.is-chica .tb-comparado-chica-casos")?.textContent).toBe("24 casos");
    expect(textos(".tb-comparado-nota-chica")).toEqual(["Menos de 30 casos."]);
  });

  it("apiladas: la fila del Total arriba, con sus casos, y cada grupo debajo", () => {
    pintar(cruceDe(SEXO), TOTAL, "apiladas");
    const filas = [...host.querySelectorAll(".tb-comparado-apiladas > .tb-cruce-fila")];
    expect(filas).toHaveLength(3);
    expect(filas[0].classList.contains("is-total")).toBe(true);
    expect(textos(".tb-comparado-apiladas .tb-cruce-rot")).toEqual(["Total 1,283 casos", "Mujer 655 casos", "Hombre 628 casos"]);
    // La leyenda es la de las respuestas: el color es de la respuesta, no del grupo.
    expect(textos(".tb-comparado-ley > li")).toEqual(OPCIONES.map(([, e]) => e));
  });

  it("mapa de calor: el Total es la primera columna, con sus casos", () => {
    pintar(cruceDe(SEXO), TOTAL, "calor");
    expect(textos(".tb-comparado-calor .tb-calor-col")).toEqual(["Total 1,283 casos", "Mujer 655 casos", "Hombre 628 casos"]);
    expect(host.querySelectorAll(".tb-comparado-calor .tb-calor-celda.is-total")).toHaveLength(5);
    expect(host.querySelector(".tb-comparado-notas")).toBeNull();
  });

  it("mapa de calor girado: el Total y los grupos en filas, las respuestas en columnas, y el pie", () => {
    pintar(cruceDe(SEXO), TOTAL, "calorGirado");
    expect(textos(".tb-comparado-girado .tb-calor-col")).toEqual(OPCIONES.map(([, e]) => e));
    expect(textos(".tb-comparado-girado-rot")).toEqual(["Total 1,283 casos", "Mujer 655 casos", "Hombre 628 casos"]);
    expect(textos(".tb-comparado-notas > span")).toEqual(["Porcentaje de cada grupo."]);
  });

  it("con más de 12 grupos, la leyenda dice cuántos se dibujan de cuántos", () => {
    const barrios: Grupo[] = Array.from({ length: 16 }, (_x, i) => [String(i + 1), `B${i + 1}`, 100 + i]);
    pintar(cruceDe(barrios), TOTAL, "calor");
    expect(textos(".tb-comparado-de")).toEqual(["12 de 16 grupos"]);
    expect(host.querySelectorAll(".tb-comparado-calor .tb-calor-col")).toHaveLength(13);
  });

  it("la tabla para el lector de pantalla trae el Total y cada grupo con su base", () => {
    pintar(cruceDe(SEXO), TOTAL, "pegadas");
    expect(textos(".tb-solo-lector th").slice(0, 4)).toEqual(["Opción", "Total del estudio (1,283 casos)", "Mujer (655 casos)", "Hombre (628 casos)"]);
  });
});
