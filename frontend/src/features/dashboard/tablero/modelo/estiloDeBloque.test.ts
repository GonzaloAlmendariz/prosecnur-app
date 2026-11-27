/** El estilo del bloque (`aspecto.estilo`): qué se lee, qué se guarda y qué tipos admiten cada uno. */
import { describe, expect, it } from "vitest";

import { parteDeBloque } from "../estado/claveDeCifras";
import { normalizarTablero, tableroVacio } from "./normalizar";
import { colorDelBloque, conColor, conEstilo, esTituloDeSeccion, estiloDelBloque, estilosDelTipo, NOMBRE_DE_COLOR, NOMBRE_DE_ESTILO } from "./estiloDeBloque";
import { nombreDelTipoDeBloque } from "./catalogo";
import type { Bloque, Pagina, Tablero } from "./tipos";

const bloque = (tipo: Bloque["tipo"], aspecto: Bloque["aspecto"] = {}): Bloque => ({
  id: "b1",
  tipo,
  posicion: { col: 0, fila: 0, ancho: 4, alto: 4 },
  consulta: tipo === "texto" ? null : { medida: "frecuencia", variables: ["p1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto,
  interaccion: {},
  animacion: {},
});

describe("estilo del bloque", () => {
  it("sin nada guardado es la tarjeta; un valor que no existe también", () => {
    expect(estiloDelBloque(bloque("barras"))).toBe("tarjeta");
    expect(estiloDelBloque(bloque("barras", { estilo: "neon" }))).toBe("tarjeta");
    expect(estiloDelBloque(bloque("barras", { estilo: 3 }))).toBe("tarjeta");
  });

  it("lee destacado en cualquier tipo; el sin marco, que se retiró, se lee como tarjeta", () => {
    expect(estiloDelBloque(bloque("cifra", { estilo: "destacado" }))).toBe("destacado");
    expect(estiloDelBloque(bloque("dona", { estilo: "sin_marco" }))).toBe("tarjeta");
  });

  it("el título de sección es solo del texto: en otro tipo se lee como tarjeta", () => {
    expect(estiloDelBloque(bloque("texto", { estilo: "seccion" }))).toBe("seccion");
    expect(esTituloDeSeccion(bloque("texto", { estilo: "seccion" }))).toBe(true);
    expect(estiloDelBloque(bloque("barras", { estilo: "seccion" }))).toBe("tarjeta");
    expect(estilosDelTipo("texto")).toContain("seccion");
    expect(estilosDelTipo("barras")).toEqual(["tarjeta", "destacado"]);
  });

  it("guardar la tarjeta quita la clave; los demás la escriben sin tocar el resto del aspecto", () => {
    expect(conEstilo({ titulo: "Sexo", estilo: "destacado" }, "tarjeta")).toEqual({ titulo: "Sexo" });
    expect(conEstilo({ titulo: "Sexo" }, "destacado")).toEqual({ titulo: "Sexo", estilo: "destacado" });
  });

  it("cada estilo tiene nombre, y un texto con estilo de sección se llama Título de sección", () => {
    expect(NOMBRE_DE_ESTILO).toEqual({ tarjeta: "Tarjeta", destacado: "Destacado", seccion: "Título de sección" });
    expect(nombreDelTipoDeBloque(bloque("texto", { estilo: "seccion" }))).toBe("Título de sección");
    expect(nombreDelTipoDeBloque(bloque("texto"))).toBe("Texto");
  });

  it("sobrevive a la lectura del documento, que es como viaja al paquete publicado", () => {
    const pagina: Pagina = { id: "p1", nombre: "Perfil", icono: "", base_datos: null, filtro: null, bloques: [bloque("cifra", { estilo: "destacado" })] };
    const leido = normalizarTablero(JSON.parse(JSON.stringify({ ...tableroVacio(), paginas: [pagina] })));
    expect(estiloDelBloque(leido.paginas[0].bloques[0])).toBe("destacado");
  });

  it("el color es uno de los seis tonos del tablero; sin elección o con otro valor, el 1, que no se guarda", () => {
    expect(colorDelBloque(bloque("barras"))).toBe(1);
    expect(colorDelBloque(bloque("barras", { color: 4 }))).toBe(4);
    expect(colorDelBloque(bloque("barras", { color: 7 }))).toBe(1);
    expect(colorDelBloque(bloque("barras", { color: "#ff0000" }))).toBe(1);
    expect(colorDelBloque(bloque("dona", { color: 4 }))).toBe(1);
    expect(conColor({ titulo: "Sexo" }, 2)).toEqual({ titulo: "Sexo", color: 2 });
    expect(conColor({ titulo: "Sexo", color: 2 }, 1)).toEqual({ titulo: "Sexo" });
    expect(Object.values(NOMBRE_DE_COLOR)).toEqual(["Azul", "Ocre", "Verde azulado", "Violeta", "Mostaza", "Coral"]);
  });

  it("no entra en la clave de cifras: cambiar de estilo no vuelve a pedir nada", () => {
    const con = (aspecto: Bloque["aspecto"]) => {
      const b = bloque("barras", aspecto);
      const p: Pagina = { id: "p1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [b] };
      const t: Tablero = { ...tableroVacio(), paginas: [p] };
      return parteDeBloque(t, p, b, null);
    };
    expect(con({ estilo: "destacado" })).toBe(con({}));
    expect(con({ color: 5 })).toBe(con({}));
  });
});
