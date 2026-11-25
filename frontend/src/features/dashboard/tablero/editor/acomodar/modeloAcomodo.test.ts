import { describe, expect, it } from "vitest";

import { tamanoMinimo } from "../../modelo/capacidadDeTipos";
import { ordenDeLectura } from "../../modelo/rejilla";
import type { Bloque, Posicion, TipoBloque } from "../../modelo/tipos";
import { acomodoDe, textoDelAcomodo } from "./modeloAcomodo";

const bloque = (id: string, tipo: TipoBloque, posicion: Posicion): Bloque => ({ id, tipo, posicion, consulta: null, aspecto: {}, interaccion: {}, animacion: {} });

describe("Acomodar", () => {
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
  });

  it("una página ya acomodada o vacía no propone nada", () => {
    expect(acomodoDe(acomodoDe(pagina)!.bloques)).toBeNull();
    expect(acomodoDe([])).toBeNull();
  });

  it("concuerda con el número y dice si la página sube o se queda", () => {
    expect(textoDelAcomodo({ filasAntes: 6, filasDespues: 6 })).toBe("La página sigue en 6 filas");
    expect(textoDelAcomodo({ filasAntes: 1, filasDespues: 1 })).toBe("La página sigue en 1 fila");
    expect(textoDelAcomodo({ filasAntes: 6, filasDespues: 8 })).toBe("La página sube de 6 a 8 filas");
  });
});
