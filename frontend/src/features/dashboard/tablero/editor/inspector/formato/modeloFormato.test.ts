import { describe, expect, it } from "vitest";
import { tamanoMinimo } from "../../../modelo/capacidadDeTipos";
import { coincideAjuste, conFormatoDeCifras, conFormatoPegado, copiaDeFormato, pegarCambia, posicionPedida, sinFormatoDeCifras, sinTextosPropios } from "./modeloFormato";

describe("copiar y pegar formato", () => {
  const origen = { titulo: "Sexo", orden: "mayor", primeras: 5, formato: { decimales: 0, etiquetas: "ambos" }, modo_cruce: "agrupadas", codigo: "1" };

  it("copia solo el formato: ni el título ni la cifra elegida", () => {
    expect(copiaDeFormato(origen)).toEqual({ orden: "mayor", primeras: 5, formato: { decimales: 0, etiquetas: "ambos" }, modo_cruce: "agrupadas" });
  });

  it("pegar reemplaza el formato del destino y conserva sus textos; lo que no tiene efecto en el tipo no se pega", () => {
    const destino = { titulo: "Edad", orden: "alfabetico", formato: { referencia: { valor: 0.5, rotulo: "" } } };
    const pegado = conFormatoPegado(destino, "barras", copiaDeFormato(origen));
    expect(pegado).toEqual({ titulo: "Edad", orden: "mayor", primeras: 5, formato: { decimales: 0, etiquetas: "ambos" } });
    expect(pegado.modo_cruce, "la forma del cruce no va a unas barras").toBeUndefined();
    expect(conFormatoPegado({}, "cruce", copiaDeFormato(origen)).modo_cruce).toBe("agrupadas");
  });

  it("pegar no cambia nada si el destino ya tiene ese formato", () => {
    expect(pegarCambia(origen, "cruce", copiaDeFormato(origen))).toBe(false);
    expect(pegarCambia({}, "barras", copiaDeFormato(origen))).toBe(true);
  });
});

describe("restablecer por parte", () => {
  it("textos: quita título y subtítulo propios", () => {
    expect(sinTextosPropios({ titulo: "a", subtitulo: "b", orden: "mayor" })).toEqual({ orden: "mayor" });
  });

  it("cifras: vuelve a los de partida y conserva el color por valor", () => {
    const a = { orden: "mayor", primeras: 3, formato: { decimales: 2, condicional: { bajo_hasta: 0.2, alto_desde: 0.8 } } };
    const b = sinFormatoDeCifras(a);
    expect(b.orden).toBeUndefined();
    expect(b.primeras).toBeUndefined();
    expect(b.formato).toEqual({ condicional: { bajo_hasta: 0.2, alto_desde: 0.8 } });
    expect(conFormatoDeCifras(a)).toBe(true);
    expect(conFormatoDeCifras(b)).toBe(false);
  });
});

describe("buscar ajuste", () => {
  it("encuentra sin tildes ni mayúsculas y exige cada palabra", () => {
    expect(coincideAjuste("titulo", ["Textos", "Título"])).toBe(true);
    expect(coincideAjuste("linea ref", ["Línea de referencia"])).toBe(true);
    expect(coincideAjuste("linea color", ["Línea de referencia"])).toBe(false);
    expect(coincideAjuste("  ", ["Lo que sea"])).toBe(true);
  });
});

describe("posición y tamaño escritos", () => {
  const actual = { col: 2, fila: 3, ancho: 4, alto: 6 };

  it("cuenta columna y fila desde 1 y se queda dentro de las 12 columnas", () => {
    expect(posicionPedida("barras", actual, { columna: 1, fila: 1 })).toMatchObject({ col: 0, fila: 0 });
    expect(posicionPedida("barras", actual, { columna: 12 })).toMatchObject({ col: 8, ancho: 4 });
    expect(posicionPedida("barras", actual, { ancho: 40 })).toMatchObject({ ancho: 12, col: 0 });
  });

  it("no baja del tamaño mínimo del tipo de la tabla de capacidad", () => {
    const min = tamanoMinimo("mapa_cobertura");
    expect(posicionPedida("mapa_cobertura", { col: 0, fila: 0, ancho: 7, alto: 10 }, { ancho: 1, alto: 1 })).toMatchObject({ ancho: min.ancho, alto: min.alto });
  });

  it("no baja del alto que pide la forma: columnas 4 filas, agrupadas y comparar bases 5", () => {
    const actual = { col: 0, fila: 0, ancho: 6, alto: 8 };
    expect(posicionPedida("barras", actual, { alto: 1 }, { variante: "columnas" }).alto).toBe(4);
    expect(posicionPedida("cruce", actual, { alto: 1 }, { modo_cruce: "agrupadas" }).alto).toBe(5);
    expect(posicionPedida("barras", actual, { alto: 1 }, {}, { comparar_bases: [{ base_datos: "b2", variable: "p1" }] }).alto).toBe(5);
  });
});
