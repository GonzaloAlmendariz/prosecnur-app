// GI4 (19-12): grupos fijos del panel del gráfico, los tres a la vista: Datos, Forma y Detalle de la forma. Cada campo de
// la lista blanca tiene el suyo, declarado.
import { describe, expect, test } from "vitest";
import { camposDeLaListaBlanca } from "./argsDatosGrafico";
import {
  conSeccion, DETALLE_A_LA_VISTA, detalleALaVista, esSeccionTarjeta, grupoDeCampo, ROTULO_INDICE, SECCION_DE_CAMPO, SECCIONES_TARJETA, seccionAbierta, seccionDeClave, TITULO_GRUPO,
} from "./gruposTarjeta";
import { destinoDeSeccion } from "./tarjetaGrafico/irASeccion";

describe("secciones de la tarjeta", () => {
  test("los tres grupos arrancan abiertos (fijos, a la vista)", () => {
    expect(SECCIONES_TARJETA.filter((s) => seccionAbierta({}, s))).toEqual(["datos", "forma", "detalle"]);
  });
  test("conSeccion no crea un objeto nuevo si no cambia nada", () => {
    const vacio = {};
    expect(conSeccion(vacio, "datos", true)).toBe(vacio);
    expect(conSeccion(vacio, "forma", false)).toEqual({ forma: false });
    expect(seccionAbierta(conSeccion({}, "datos", false), "datos")).toBe(false);
  });
  test("cada sección tiene título y rótulo de una palabra en el índice", () => {
    for (const s of SECCIONES_TARJETA) {
      expect(TITULO_GRUPO[s]).toBeTruthy();
      expect(ROTULO_INDICE[s]).toMatch(/^\S+$/);
    }
    expect(esSeccionTarjeta("detalle")).toBe(true);
    expect(esSeccionTarjeta("aspecto")).toBe(false);
    expect(esSeccionTarjeta("diferencias")).toBe(false);
    expect(esSeccionTarjeta("composicion")).toBe(false);
  });
  test("son exactamente Datos, Forma y Detalle de la forma", () => {
    expect(SECCIONES_TARJETA.map((s) => TITULO_GRUPO[s])).toEqual(["Datos", "Forma", "Detalle de la forma"]);
  });
  test("cada campo de la lista blanca tiene su sección declarada", () => {
    const sinSeccion = camposDeLaListaBlanca().filter((c) => !Object.hasOwn(SECCION_DE_CAMPO, c));
    expect(sinSeccion).toEqual([]);
  });
  test("el mapa: orden, cifras y decimales al Detalle; estilo, corte, referencia y significancia a Forma; preguntas y cruce a Datos", () => {
    expect(["orden", "top_n", "mostrar_ceros", "pista_barras", "mostrar_brecha", "base_en", "decimales", "valores_decimales"].map(grupoDeCampo)).toEqual(Array(8).fill("detalle"));
    expect(["estilo", "forma", "corte", "corte_etiqueta", "referencia", "mostrar_significancia"].map(grupoDeCampo)).toEqual(Array(6).fill("forma"));
    expect(["var", "vars", "cruce", "cruces", "grupos", "excluir_opciones", "universos"].map(grupoDeCampo)).toEqual(Array(7).fill("datos"));
  });
  test("las claves de las secciones anteriores llevan a la nueva", () => {
    expect(["orden", "cifras", "colores", "word", "diferencias", "calculo", "aspecto", "datos", "x"].map(seccionDeClave)).toEqual([
      "detalle", "detalle", "detalle", "detalle", "forma", "forma", "detalle", "datos", null,
    ]);
  });
  test("a la vista en el Detalle sólo lo de uso frecuente; el resto queda en «Más ajustes»", () => {
    expect(["orden_barras", "max_categorias", "top_k", "mostrar_leyenda"].every(detalleALaVista)).toBe(true);
    expect(["filete_temas", "normalizar_etiquetas", "residuales_gris", "marcas_eje"].some(detalleALaVista)).toBe(false);
    for (const c of DETALLE_A_LA_VISTA) expect(grupoDeCampo(c)).toBe("detalle");
  });
  test("saltar deja la cabecera bajo el índice pegado", () => {
    // dueño en y=200 con 300 px ya recorridos; la sección está en y=900 en pantalla; índice de 40 px.
    expect(destinoDeSeccion(200, 300, 900, 40)).toBe(900 - 200 + 300 - 40 - 8);
    expect(destinoDeSeccion(200, 0, 210, 40)).toBe(0);
  });
});
