import { describe, expect, it } from "vitest";

import { CAPACIDAD_DE_RESUMENES, tamanoMinimo, veredictoDeResumen, veredictoDeTamano } from "../../modelo/capacidadDeTipos";
import { resumenDe } from "../../modelo/catalogo";
import { ordenDeLectura } from "../../modelo/rejilla";
import type { Bloque, Consulta, Posicion, TipoBloque } from "../../modelo/tipos";
import { acomodoDe, minimoDelBloque, textoDelAcomodo } from "./modeloAcomodo";

const bloque = (id: string, tipo: TipoBloque, posicion: Posicion, consulta: Consulta | null = null): Bloque => ({ id, tipo, posicion, consulta, aspecto: {}, interaccion: {}, animacion: {} });

const consultaDeBrecha: Consulta = {
  medida: "cruce",
  variables: ["p1", "p2"],
  cruce: "sexo",
  cortes: true,
  filtro: null,
  items: [],
  comparar_total: false,
  base_datos: null,
  brecha: true,
};

/** Cada bloque de la página acomodada llega al tamaño mínimo de la tabla de capacidad. */
function todosCaben(bloques: readonly Bloque[]): boolean {
  return bloques.every((b) => {
    const celda = { ancho: b.posicion.ancho, alto: b.posicion.alto };
    const resumen = resumenDe(b);
    return (resumen ? veredictoDeResumen(resumen, celda) : veredictoDeTamano(b.tipo, celda)).cabe;
  });
}

describe("Acomodar", () => {
  it("no alarga la página al partir lo apilado junto a un bloque alto (práctica de la Sesión 5, 18 a 23 filas)", () => {
    const resumen = [
      bloque("cifras", "fila_cifras", { col: 0, fila: 0, ancho: 12, alto: 3 }),
      bloque("mapa", "mapa_cobertura", { col: 0, fila: 3, ancho: 7, alto: 11 }),
      bloque("dona", "dona", { col: 7, fila: 3, ancho: 5, alto: 6 }),
      bloque("barras", "barras", { col: 7, fila: 9, ancho: 5, alto: 5 }),
      bloque("cifra", "hallazgo", { col: 0, fila: 15, ancho: 4, alto: 4 }),
      bloque("edad", "histograma", { col: 4, fila: 15, ancho: 8, alto: 4 }),
    ];
    const a = acomodoDe(resumen)!;
    expect(a.filasDespues).toBeLessThanOrEqual(a.filasAntes);
    expect(a.filasDespues).toBe(18);
    const dona = a.bloques.find((b) => b.id === "dona")!.posicion;
    expect(dona.alto).toBe(6);
    expect(ordenDeLectura(a.bloques).map((b) => b.id)).toEqual(ordenDeLectura(resumen).map((b) => b.id));
  });

  const pagina = [
    bloque("tabla", "tabla", { col: 0, fila: 0, ancho: 6, alto: 6 }),
    bloque("cifra", "cifra", { col: 0, fila: 6, ancho: 3, alto: 3 }),
    bloque("dona", "dona", { col: 4, fila: 6, ancho: 4, alto: 6 }),
    bloque("barras", "barras", { col: 0, fila: 12, ancho: 4, alto: 6 }),
  ];

  it("cierra los huecos, conserva el orden de lectura y dice cuántas filas quedan", () => {
    const a = acomodoDe(pagina);
    expect(a).not.toBeNull();
    expect(ordenDeLectura(a!.bloques).map((b) => b.id)).toEqual(ordenDeLectura(pagina).map((b) => b.id));
    expect(a!.filasAntes).toBe(18);
    expect(a!.filasDespues).toBe(12);
    expect(textoDelAcomodo(a!)).toBe("La página baja de 18 a 12 filas");
  });

  it("ningún bloque queda por debajo del mínimo de ancho de su tipo", () => {
    const angosta = [bloque("m", "mapa_cobertura", { col: 0, fila: 0, ancho: 3, alto: 10 }), bloque("t", "texto", { col: 3, fila: 0, ancho: 9, alto: 3 })];
    const a = acomodoDe(angosta)!;
    expect(a.bloques.find((b) => b.id === "m")!.posicion.ancho).toBeGreaterThanOrEqual(tamanoMinimo("mapa_cobertura").ancho);
    // El mapa crece y el texto no: la vista previa cuenta solo el que sube a su mínimo.
    expect(a.agrandados).toBe(1);
  });

  it("el alto sube hasta el mínimo del tipo: ningún bloque queda bajo su límite después de aplicar", () => {
    const mapa = tamanoMinimo("mapa_cobertura");
    const dona = tamanoMinimo("dona");
    const bajos = [
      bloque("m", "mapa_cobertura", { col: 0, fila: 0, ancho: mapa.ancho, alto: mapa.alto - 2 }),
      bloque("d", "dona", { col: 6, fila: 0, ancho: dona.ancho, alto: 1 }),
    ];
    expect(todosCaben(bajos)).toBe(false);
    const a = acomodoDe(bajos)!;
    expect(a).not.toBeNull();
    expect(a.bloques.find((b) => b.id === "m")!.posicion.alto).toBeGreaterThanOrEqual(mapa.alto);
    expect(a.bloques.find((b) => b.id === "d")!.posicion.alto).toBeGreaterThanOrEqual(dona.alto);
    expect(todosCaben(a.bloques)).toBe(true);
  });

  it("un gráfico de resumen sube hasta el mínimo de su resumen, no el de su tipo", () => {
    const min = CAPACIDAD_DE_RESUMENES.brecha;
    const brecha = bloque("b", "mapa_calor", { col: 0, fila: 0, ancho: 3, alto: 2 }, consultaDeBrecha);
    expect(minimoDelBloque(brecha)).toEqual({ ancho: min.minAncho, alto: min.minAlto });
    const a = acomodoDe([brecha, bloque("t", "texto", { col: 3, fila: 0, ancho: 9, alto: 3 })])!;
    const p = a.bloques.find((b) => b.id === "b")!.posicion;
    expect(p.ancho).toBeGreaterThanOrEqual(min.minAncho);
    expect(p.alto).toBeGreaterThanOrEqual(min.minAlto);
    expect(todosCaben(a.bloques)).toBe(true);
  });

  it("un bloque que solo estaba bajo su alto mínimo también se propone", () => {
    const dona = tamanoMinimo("dona");
    const sola = [bloque("d", "dona", { col: 0, fila: 0, ancho: 12, alto: dona.alto - 1 })];
    expect(acomodoDe(sola)?.bloques[0].posicion.alto).toBe(dona.alto);
  });

  it("una página ya acomodada o vacía no propone nada", () => {
    expect(acomodoDe(acomodoDe(pagina)!.bloques)).toBeNull();
    expect(acomodoDe([])).toBeNull();
  });

  it("concuerda con el número y dice si la página sube o se queda", () => {
    expect(textoDelAcomodo({ filasAntes: 6, filasDespues: 6 })).toBe("La página sigue en 6 filas");
    expect(textoDelAcomodo({ filasAntes: 1, filasDespues: 1 })).toBe("La página sigue en 1 fila");
    expect(textoDelAcomodo({ filasAntes: 6, filasDespues: 8 })).toBe("La página sube de 6 a 8 filas");
    expect(textoDelAcomodo({ filasAntes: 6, filasDespues: 8, agrandados: 1 })).toBe("La página sube de 6 a 8 filas: 1 bloque sube a su tamaño mínimo");
    expect(textoDelAcomodo({ filasAntes: 18, filasDespues: 23, agrandados: 2 })).toBe("La página sube de 18 a 23 filas: 2 bloques suben a su tamaño mínimo");
  });
});
