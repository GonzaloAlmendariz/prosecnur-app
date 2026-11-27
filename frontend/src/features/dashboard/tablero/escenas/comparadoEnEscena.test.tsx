// @vitest-environment happy-dom
/**
 * Un gráfico comparado en su lugar de la escena (tandas 1 a 5 del diseño de comparar gráficos): toma la forma de la
 * regla (`formaComparada.ts`) con sus grupos, sus filas y su lugar; se dibuja con su Total si la forma ya se construyó
 * (pegadas, apiladas, mapa de calor, puntos, lista y cifras), y si no, con el respaldo de antes de la tanda 1, sin nota.
 * Nada se parte hasta tener el Total.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueComparado } from "../modelo/consultaComparada";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado, TipoBloque } from "../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../bloques/pruebaDeBloques";
import { BloqueDeEscena, formaQueCabe } from "./BloqueDeEscena";
import type { EntradaResuelta } from "./entradas";
import type { CargaDeEscena } from "./fuente";
import { formaDeLaEscena } from "./formaComparada";
import type { LugarDeBloque } from "./reparto";

type Grupo = [codigo: string, etiqueta: string, base: number];
const OPCIONES: [string, string][] = [["1", "Inseguridad"], ["2", "Limpieza pública"], ["3", "Transporte"], ["4", "Falta de áreas verdes"], ["5", "Otro"]];

function cruceDe(grupos: Grupo[], opciones = OPCIONES): Resultado {
  const r = normalizarResultado({
    medida: "cruce", variables: ["P1"], cruce: "g", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null,
    base: grupos.reduce((a, g) => a + g[2], 0), avisos: [],
    celdas: grupos.flatMap(([sc, se, base]) => opciones.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: 0.1 + i / 20, n: null, denominador: base, estado: "publicable" }))),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}
function totalDe(opciones = OPCIONES): Resultado {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["P1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [],
    celdas: opciones.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: 0.3 - i / 20, n: null, denominador: 1283, estado: "publicable" })),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

/** Un promedio por grupo, tal como lo escribe R: una celda por grupo, con su base. */
function promedioPorGrupos(grupos: Grupo[]): Resultado {
  const r = normalizarResultado({
    medida: "promedio", variables: ["P1"], cruce: "g", corte: [], ponderado: false, escala: "media", orden_filas: "cuestionario", proporciones_suman_uno: null,
    base: grupos.reduce((a, g) => a + g[2], 0), avisos: [], codigos: ["1", "2", "3", "4", "5"],
    celdas: grupos.map(([sc, se, base], j) => ({ codigo: null, etiqueta: "Promedio", segmento_codigo: sc, segmento_etiqueta: se, valor: 3.6 + j / 10, n: null, denominador: base, estado: "publicable" })),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}
function promedioTotal(): Resultado {
  const r = normalizarResultado({
    medida: "promedio", variables: ["P1"], cruce: null, corte: [], ponderado: false, escala: "media", orden_filas: "cuestionario", proporciones_suman_uno: null,
    base: 1283, avisos: [], codigos: ["1", "2", "3", "4", "5"],
    celdas: [{ codigo: null, etiqueta: "Promedio", segmento_codigo: null, segmento_etiqueta: null, valor: 3.57, n: null, denominador: 1283, estado: "publicable" }],
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

const SEXO: Grupo[] = [["1", "Mujer", 655], ["2", "Hombre", 628]];
const ZONA: Grupo[] = [["1", "Norte", 444], ["2", "Centro", 357], ["3", "Costa", 248], ["4", "Sur", 234]];
const OCUPACION: Grupo[] = Array.from({ length: 8 }, (_x, i) => [String(i + 1), `Ocupación con un nombre muy largo número ${i + 1}`, 100 + i]);

function entradaDe(tipo: TipoBloque, medida: "frecuencia" | "multiple" = "frecuencia", aspecto: Record<string, string> = {}): EntradaResuelta {
  const original: Bloque = bloqueDePrueba(tipo, { medida }, aspecto);
  return {
    clave: "u~b1",
    entrada: { bloque: "b1", lado: null, filtro: [], forma: null, item: null, tramo: null },
    pagina: null,
    original,
    vista: bloqueComparado(original, "g"),
    filtro: [],
    carga: { grupo: "c", bloque: "b1" },
    comparado: true,
    sinComparar: null,
    tramo: null,
    total: { grupo: "s", bloque: "b1" },
    vistaSinComparar: original,
  };
}

const LUGAR: LugarDeBloque = { clave: "u~b1", x: 72, y: 196, w: 1136, h: 464, zoom: 1, zoomMin: 1, principal: true };
const listo = (r: Resultado): CargaDeEscena => ({ estado: "listo", resultado: r });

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

const pintar = (entrada: EntradaResuelta, carga: CargaDeEscena, cargaTotal: CargaDeEscena | null, lugar = LUGAR) =>
  act(() =>
    root.render(
      <BloqueDeEscena entrada={entrada} lugar={lugar} carga={carga} cargaTotal={cargaTotal} contexto={contextoDePrueba()} rotulo={null} nota={null} avisoSinBloque={{ titulo: "Sin bloque", detalle: "" }} />,
    ),
  );
const slot = () => host.querySelector<HTMLElement>(".tb-esc-bloque");
/** El texto de un nodo con el espacio fino de las cifras ("34.2 %") como espacio simple. */
const texto = (x: Element | null | undefined) => (x?.textContent ?? "").replace(/[\u00a0\u202f]/g, " ");
const textos = (sel: string) => [...host.querySelectorAll(sel)].map(texto);

describe("gráfico comparado en la escena", () => {
  it("barras por dos grupos: barras pegadas con el Total", () => {
    pintar(entradaDe("barras"), listo(cruceDe(SEXO)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("agrupadas");
    expect(host.querySelector(".tb-comparado-ley-total")?.textContent).toContain("Total del estudio");
    expect(host.querySelector(".tb-esc-nota")).toBeNull();
  });

  it("escala por cuatro grupos: barras apiladas con la fila del Total", () => {
    pintar(entradaDe("escala"), listo(cruceDe(ZONA)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("apiladas");
    expect(host.querySelector(".tb-comparado-apiladas > .tb-cruce-fila.is-total")).not.toBeNull();
  });

  it("dona por cuatro grupos: barras apiladas (cuatro anillos ya no se comparan)", () => {
    pintar(entradaDe("dona"), listo(cruceDe(ZONA, OPCIONES.slice(0, 3))), listo(totalDe(OPCIONES.slice(0, 3))));
    expect(slot()?.dataset.formaComparada).toBe("apiladas");
  });

  it("barras por ocho grupos de nombre largo: mapa de calor girado, con su pie", () => {
    pintar(entradaDe("barras"), listo(cruceDe(OCUPACION)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("calor-girado");
    expect(host.querySelector(".tb-comparado-notas")?.textContent).toContain("Porcentaje de cada grupo.");
  });

  it("barras por cuatro grupos: puntos con su forma por grupo, el hilo, la raya del Total y las cifras al lado (tanda 3)", () => {
    pintar(entradaDe("barras"), listo(cruceDe(ZONA)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("puntos");
    expect(host.querySelector(".tb-esc-nota")).toBeNull();
    expect(host.querySelectorAll(".tb-puntos-fila")).toHaveLength(5);
    // Cabecera: Total y los cuatro grupos con sus casos; cada grupo con su forma.
    expect(textos(".tb-puntos-cab .tb-puntos-col-nombre")).toEqual(["Total", "Norte", "Centro", "Costa", "Sur"]);
    expect(textos(".tb-puntos-cab .tb-puntos-col > small")).toEqual(["1,283", "444", "357", "248", "234"]);
    expect(host.querySelectorAll(".tb-puntos-cab .tb-cmp-marca.is-anillo")).toHaveLength(0);
    expect(host.querySelectorAll(".tb-puntos-cab path.tb-cmp-marca-fig")).toHaveLength(3);
    // Primera fila: cuatro puntos, un hilo, la raya del Total y cinco cifras (la del Total en tenue).
    const fila = host.querySelector(".tb-puntos-fila");
    expect(fila?.querySelectorAll(".tb-puntos-punto")).toHaveLength(4);
    expect(fila?.querySelector(".tb-puntos-hilo")).not.toBeNull();
    expect(fila?.querySelector(".tb-puntos-total")).not.toBeNull();
    expect([...(fila?.querySelectorAll(".tb-puntos-cifra") ?? [])].map(texto)).toEqual(["30.0 %", "10.0 %", "10.0 %", "10.0 %", "10.0 %"]);
    // Eje de 0 al techo (la mayor cifra es 30.0 %: techo 40 %).
    expect(textos(".tb-puntos-eje-marcas > small")).toEqual(["0 %", "20 %", "40 %"]);
  });

  it("dona por dos grupos: dos donas con el anillo fino del Total y la leyenda al centro (tanda 2)", () => {
    pintar(entradaDe("dona"), listo(cruceDe(SEXO, OPCIONES.slice(0, 3))), listo(totalDe(OPCIONES.slice(0, 3))));
    expect(slot()?.dataset.formaComparada).toBe("donas");
    expect(host.querySelector(".tb-esc-nota")).toBeNull();
    expect(host.querySelector(".tb-donas.is-centro")).not.toBeNull();
    expect(host.querySelectorAll("svg[data-cmp-anillo]")).toHaveLength(2);
    // Cada dona: un arco por respuesta del grupo y el anillo fino del Total.
    expect(host.querySelectorAll('svg[data-cmp-anillo="0"] .tb-donas-grupo .tb-donas-arco')).toHaveLength(3);
    expect(host.querySelectorAll('svg[data-cmp-anillo="0"] .tb-donas-total .tb-donas-arco')).toHaveLength(3);
    expect(textos(".tb-donas-pie > b")).toEqual(["Mujer", "Hombre"]);
    expect(textos(".tb-donas-pie > small")).toEqual(["655 casos", "628 casos"]);
    expect(textos(".tb-donas-op-total")).toEqual(["Total 30.0 %", "Total 25.0 %", "Total 20.0 %"]);
    expect(texto(host.querySelector(".tb-donas-fino"))).toBe("Anillo fino: total del estudio, 1,283 casos");
    expect(host.querySelector(".tb-comparado-ley, .tb-comparado-pegadas")).toBeNull();
  });

  it("dona por tres grupos: tres donas en fila, el anillo del Total a la izquierda y la tabla de respuestas debajo", () => {
    const tres: Grupo[] = [["1", "Primaria o menos", 308], ["2", "Secundaria", 588], ["3", "Superior", 387]];
    pintar(entradaDe("dona"), listo(cruceDe(tres, OPCIONES.slice(0, 3))), listo(totalDe(OPCIONES.slice(0, 3))));
    expect(slot()?.dataset.formaComparada).toBe("donas");
    expect(host.querySelector(".tb-donas.is-fila:not(.is-angosta)")).not.toBeNull();
    expect(host.querySelector('svg[data-cmp-anillo="total"]')).not.toBeNull();
    expect(textos(".tb-donas-pie > b")).toEqual(["Total del estudio", "Primaria o menos", "Secundaria", "Superior"]);
    expect(host.querySelectorAll(".tb-donas-tabla > .tb-donas-fila")).toHaveLength(3);
    expect(textos(".tb-donas-tabla > .tb-donas-fila:first-child > .tb-donas-num")).toEqual(["30.0 %", "10.0 %", "10.0 %", "10.0 %"]);
  });

  it("dona por dos grupos en medio ancho: dos donas sin el anillo suelto, con la cabecera de la tabla", () => {
    pintar(entradaDe("dona"), listo(cruceDe(SEXO, OPCIONES.slice(0, 3))), listo(totalDe(OPCIONES.slice(0, 3))), { ...LUGAR, w: 548 });
    expect(host.querySelector(".tb-donas.is-angosta")).not.toBeNull();
    expect(host.querySelector('svg[data-cmp-anillo="total"]')).toBeNull();
    expect(textos(".tb-donas-fila.is-cab > .tb-donas-num")).toEqual(["Total, 1,283 casos", "Mujer", "Hombre"]);
  });

  it("tabla por cinco grupos: la columna del Total primero y una por grupo, con sus casos (tanda 4)", () => {
    pintar(entradaDe("tabla"), listo(cruceDe(ZONA.concat([["5", "Lima", 200]]))), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("tabla");
    expect(host.querySelector(".tb-esc-nota")).toBeNull();
    expect(textos(".tb-tabla-cmp thead .tb-tabla-cmp-nombre")).toEqual(["Total", "Norte", "Centro", "Costa", "Sur", "Lima"]);
    expect(textos(".tb-tabla-cmp thead small")).toEqual(["1,283", "444", "357", "248", "234", "200"]);
    expect(host.querySelectorAll(".tb-tabla-cmp tbody tr")).toHaveLength(5);
    expect([...(host.querySelector(".tb-tabla-cmp tbody tr")?.querySelectorAll("td") ?? [])].map(texto)).toEqual(["30.0 %", "10.0 %", "10.0 %", "10.0 %", "10.0 %", "10.0 %"]);
  });

  it("mientras llegan las cifras de los grupos, el gráfico sigue sin comparar con las del Total", () => {
    pintar(entradaDe("barras"), { estado: "cargando" }, listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBeUndefined();
    expect(slot()?.hasAttribute("data-esperando")).toBe(true);
    expect(host.querySelectorAll(".tb-barras > .tb-barra")).toHaveLength(5);
  });

  it("cifra por dos grupos: el Total arriba y una cifra grande por grupo, con su nombre y sus casos (tanda 5)", () => {
    pintar(entradaDe("cifra", "frecuencia", { codigo: "2" }), listo(cruceDe(SEXO)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("cifras");
    expect(texto(host.querySelector(".tb-cifras-grupo-total-num"))).toBe("25.0 %");
    expect(texto(host.querySelector(".tb-cifras-grupo-rot"))).toBe("Limpieza pública");
    expect(texto(host.querySelector(".tb-cifras-grupo-base"))).toBe("Total del estudio, 1,283 casos");
    expect(textos(".tb-cifras-grupo-num")).toEqual(["15.0 %", "15.0 %"]);
    expect(textos(".tb-cifras-grupo-nombre")).toEqual(["Mujer", "Hombre"]);
    expect(textos(".tb-cifras-grupo-casos")).toEqual(["655 casos", "628 casos"]);
    // Cada cifra abre la tarjeta del grupo, también con el teclado.
    expect(host.querySelectorAll(".tb-cifras-grupo-num[tabindex]")).toHaveLength(2);
  });

  it("cifra sin código: compara la opción que muestra la cifra sin comparar, la de más casos del Total", () => {
    pintar(entradaDe("cifra"), listo(cruceDe(SEXO)), listo(totalDe()));
    expect(texto(host.querySelector(".tb-cifras-grupo-total-num"))).toBe("30.0 %");
    expect(texto(host.querySelector(".tb-cifras-grupo-rot"))).toBe("Inseguridad");
  });

  it("cifra sin código y sin saber cuál es la mayor (una opción oculta en el Total): respaldo, nunca una opción al azar", () => {
    const total = totalDe();
    total.celdas[3] = { ...total.celdas[3], estado: "base_insuficiente", valor: null, n: 12 };
    pintar(entradaDe("cifra"), listo(cruceDe(SEXO)), listo(total));
    expect(slot()?.dataset.formaComparada).toBe("agrupadas");
    expect(host.querySelector(".tb-cifras-grupo")).toBeNull();
  });

  it("hallazgo por dos grupos: la frase con la cifra del Total arriba y las cifras de los grupos", () => {
    pintar(entradaDe("hallazgo", "frecuencia", { codigo: "1", texto: "El {cifra} dice que la inseguridad es el problema." }), listo(cruceDe(SEXO)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("cifras");
    expect(texto(host.querySelector(".tb-cifras-frase"))).toBe("El 30.0 % dice que la inseguridad es el problema.");
    expect(textos(".tb-cifras-grupo-num")).toEqual(["10.0 %", "10.0 %"]);
  });

  it("cifra por seis grupos: lista, una barra por grupo con sus casos y la línea del Total con su rótulo", () => {
    const seis: Grupo[] = ZONA.concat([["5", "Lima", 200], ["6", "Molino", 5]]);
    pintar(entradaDe("cifra", "frecuencia", { codigo: "1" }), listo(cruceDe(seis)), listo(totalDe()));
    expect(slot()?.dataset.formaComparada).toBe("lista");
    expect(host.querySelectorAll(".tb-lista-fila")).toHaveLength(6);
    expect(host.querySelectorAll(".tb-lista-barra")).toHaveLength(6);
    expect(textos(".tb-lista-base")).toEqual(["444 casos", "357 casos", "248 casos", "234 casos", "200 casos", "5 casos"]);
    expect(texto(host.querySelector(".tb-lista-total-rot"))).toBe("Total del estudio 30.0 %, 1,283 casos");
    expect(host.querySelectorAll(".tb-lista-total")).toHaveLength(6);
    // El grupo de 5 casos va con trama, sus casos en aviso y la nota al pie.
    expect(host.querySelectorAll(".tb-lista-fila.is-chica")).toHaveLength(1);
    expect(texto(host.querySelector(".tb-comparado-nota-chica"))).toBe("Menos de 30 casos.");
  });

  it("promedio por dos grupos: cifras; por cuatro, lista de puntos en la escala entera (de 1 a 5)", () => {
    const promedio = bloqueDePrueba("cifra", { medida: "promedio" });
    const entrada = (o: Bloque): EntradaResuelta => ({ ...entradaDe("cifra"), original: o, vista: bloqueComparado(o, "g"), vistaSinComparar: o });
    pintar(entrada(promedio), listo(promedioPorGrupos(SEXO)), listo(promedioTotal()));
    expect(slot()?.dataset.formaComparada).toBe("cifras");
    expect(texto(host.querySelector(".tb-cifras-grupo-total-num"))).toBe("3.57");
    expect(texto(host.querySelector(".tb-cifras-grupo-rot"))).toBe("Promedio, de 1 a 5");
    expect(textos(".tb-cifras-grupo-num")).toEqual(["3.60", "3.70"]);
    pintar(entrada(promedio), listo(promedioPorGrupos(ZONA)), listo(promedioTotal()));
    expect(slot()?.dataset.formaComparada).toBe("lista");
    expect(host.querySelectorAll(".tb-lista-punto")).toHaveLength(4);
    expect(textos(".tb-lista-eje-marcas > small")).toEqual(["1", "2", "3", "4", "5"]);
    expect(texto(host.querySelector(".tb-lista-total-rot"))).toBe("Total del estudio 3.57, 1,283 casos");
  });

  it("nada se parte hasta tener el Total; si el Total no llega, se dibuja sin él", () => {
    pintar(entradaDe("barras"), listo(cruceDe(SEXO)), { estado: "cargando" });
    expect(slot()?.dataset.formaComparada).not.toBe("calor");
    expect(host.querySelector(".tb-comparado-ley")).toBeNull();
    expect(formaQueCabe(entradaDe("barras"), listo(cruceDe(SEXO)), LUGAR, { estado: "cargando" })).toBeNull();
    pintar(entradaDe("barras"), listo(cruceDe(SEXO)), { estado: "error", mensaje: "x" });
    expect(slot()?.dataset.formaComparada).toBe("agrupadas");
    expect(host.querySelector(".tb-comparado-ley-total")).toBeNull();
  });

  it("dos gráficos de la misma familia en la escena: el que admite menos pone la forma de los dos", () => {
    const mitad: LugarDeBloque = { ...LUGAR, w: 548 };
    const a = formaQueCabe(entradaDe("barras"), listo(cruceDe(SEXO.concat([["3", "Otro", 300]]), OPCIONES.slice(0, 3))), mitad, listo(totalDe(OPCIONES.slice(0, 3))));
    const nueve = Array.from({ length: 9 }, (_x, i): [string, string] => [String(i + 1), `Opción ${i + 1}`]);
    const b = formaQueCabe(entradaDe("barras"), listo(cruceDe(SEXO.concat([["3", "Otro", 300]]), nueve)), mitad, listo(totalDe(nueve)));
    expect([a?.forma, b?.forma]).toEqual(["pegadas", "calor"]);
    const comun = formaDeLaEscena([a, b].flatMap((f) => (f ? [f] : [])));
    act(() =>
      root.render(
        <BloqueDeEscena entrada={entradaDe("barras")} lugar={mitad} carga={listo(cruceDe(SEXO.concat([["3", "Otro", 300]]), OPCIONES.slice(0, 3)))} cargaTotal={listo(totalDe(OPCIONES.slice(0, 3)))} formaComun={comun} contexto={contextoDePrueba()} rotulo={null} nota={null} avisoSinBloque={{ titulo: "", detalle: "" }} />,
      ),
    );
    expect(slot()?.dataset.formaComparada).toBe("calor");
  });

  describe("varias preguntas (tanda 4)", () => {
    const CLAVES = ["S1", "S2", "S3"];
    const conPartes = (r: Resultado, de: (k: string) => Resultado): Resultado => ({ ...r, partes: CLAVES.map((k) => ({ clave: k, resultado: de(k) })) });
    const entradaVarias = (tipo: TipoBloque, aspecto: Record<string, string>, medida: "frecuencia" | "promedio" = "frecuencia"): EntradaResuelta => {
      const o = bloqueDePrueba(tipo, { medida, variables: CLAVES }, aspecto);
      return { ...entradaDe(tipo), original: o, vista: bloqueComparado(o, "g"), vistaSinComparar: o };
    };
    it("batería por dos grupos con pocas preguntas: barras apiladas por pregunta con la fila del Total primero", () => {
      pintar(entradaVarias("escala", { codigo: "1" }), listo(conPartes(cruceDe(SEXO, OPCIONES.slice(0, 3)), () => cruceDe(SEXO, OPCIONES.slice(0, 3)))), listo(conPartes(totalDe(OPCIONES.slice(0, 3)), () => totalDe(OPCIONES.slice(0, 3)))));
      expect(slot()?.dataset.formaComparada).toBe("apiladas");
      expect(host.querySelectorAll(".tb-bat-fila")).toHaveLength(3);
      // El Total es una fila más, del mismo alto que las de los grupos, con su rótulo y sus casos; no hay barra fina.
      expect(host.querySelectorAll(".tb-bat-fila:first-child .tb-bat-grupo")).toHaveLength(3);
      expect(texto(host.querySelector(".tb-bat-fila:first-child .tb-bat-grupo.is-total .tb-bat-grupo-rot"))).toBe("Total, 1,283 casos");
      expect(host.querySelector(".tb-bat-fina, .tb-bat-fina-rot")).toBeNull();
      // La leyenda va sola arriba; la escala lleva Top Two Box, así que cada fila (Total y grupos) tiene el suyo.
      expect([...(host.querySelector(".tb-bat-cab")?.children ?? [])].map((e) => e.className)).toEqual(["tb-escala-ley tb-comparado-ley", "tb-bat-cab-ttb"]);
      expect(host.querySelectorAll(".tb-bat-fila:first-child .tb-bat-ttb")).toHaveLength(3);
    });
    const CINCO: Grupo[] = ZONA.concat([["5", "Lima", 200]]);
    it("batería por cinco grupos (15 filas): puntos de la respuesta que se compara, una fila por pregunta", () => {
      pintar(entradaVarias("escala", { codigo: "1" }), listo(conPartes(cruceDe(CINCO), () => cruceDe(CINCO))), listo(conPartes(totalDe(), () => totalDe())));
      expect(slot()?.dataset.formaComparada).toBe("puntos");
      expect(host.querySelectorAll(".tb-puntos-fila")).toHaveLength(3);
      expect([...(host.querySelector(".tb-puntos-fila")?.querySelectorAll(".tb-puntos-cifra") ?? [])].map(texto)).toEqual(["30.0 %", "10.0 %", "10.0 %", "10.0 %", "10.0 %", "10.0 %"]);
    });
    it("batería sin la respuesta que se compara: no se adivina, queda sin comparar y lo dice", () => {
      pintar(entradaVarias("escala", {}), listo(conPartes(cruceDe(CINCO), () => cruceDe(CINCO))), listo(conPartes(totalDe(), () => totalDe())));
      expect(slot()?.dataset.formaComparada).toBeUndefined();
      expect(texto(host.querySelector(".tb-esc-nota"))).toBe("Falta elegir la respuesta que se compara.");
    });
    it("radar de promedios por dos grupos: un contorno por grupo y el del Total punteado, con su tabla", () => {
      const prom = (grupos: Grupo[]): Resultado => conPartes(promedioPorGrupos(grupos), () => promedioPorGrupos(grupos));
      pintar(entradaVarias("radar", {}, "promedio"), listo(prom(SEXO)), listo(conPartes(promedioTotal(), () => promedioTotal())));
      expect(slot()?.dataset.formaComparada).toBe("superpuestas");
      expect(host.querySelectorAll("[data-cmp-poligono]")).toHaveLength(3);
      expect(textos(".tb-rsup-fila.is-cab .tb-rsup-col-nombre")).toEqual(["Total", "Mujer", "Hombre"]);
      expect([...(host.querySelectorAll(".tb-rsup-fila:not(.is-cab)")[0]?.querySelectorAll(".tb-rsup-num") ?? [])].map(texto)).toEqual(["3.57", "3.60", "3.70"]);
    });
    it("tabla de varias preguntas por dos grupos: una fila por pregunta con la cifra de lo que se compara", () => {
      pintar(entradaVarias("tabla", { codigo: "2" }), listo(conPartes(cruceDe(SEXO), () => cruceDe(SEXO))), listo(conPartes(totalDe(), () => totalDe())));
      expect(slot()?.dataset.formaComparada).toBe("tabla");
      expect(host.querySelectorAll(".tb-tabla-cmp tbody tr")).toHaveLength(3);
      expect([...(host.querySelector(".tb-tabla-cmp tbody tr")?.querySelectorAll("td") ?? [])].map(texto)).toEqual(["25.0 %", "15.0 %", "15.0 %"]);
    });
  });
});
