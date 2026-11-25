/** La pista del tirador y la frase de un bloque guardado fuera de su límite. */
import { afterEach, describe, expect, it, vi } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { CAPACIDAD, CAPACIDAD_DE_RESUMENES, tamanoMinimo } from "../../modelo/capacidadDeTipos";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import type { Bloque, Posicion, TipoBloque } from "../../modelo/tipos";
import { limiteGuardado, mostrarPista, mostrarPistaDelTeclado, PISTA_DEL_TECLADO_MS, pistaEscrita, usePistaDelTirador } from "./pistaDelTirador";

const bloque = (tipo: TipoBloque, posicion: Posicion): Bloque => ({ id: "b1", tipo, posicion, consulta: null, aspecto: {}, interaccion: {}, animacion: {} });
const cargando: CargaDeBloque = { estado: "cargando" };

afterEach(() => {
  vi.useRealTimers();
  usePistaDelTirador.setState({ vigente: null });
});

describe("pista del tirador", () => {
  it("el puntero la escribe mientras dura el gesto y la borra al terminar", () => {
    mostrarPista("b1", "La dona necesita más espacio.");
    expect(pistaEscrita("b1")).toBe("La dona necesita más espacio.");
    expect(pistaEscrita("otro")).toBeNull();
    mostrarPista("b1", null);
    expect(usePistaDelTirador.getState().vigente).toBeNull();
  });

  it("con el teclado la medida queda a la vista un momento y se va sola", () => {
    vi.useFakeTimers();
    mostrarPistaDelTeclado("b1", null);
    expect(usePistaDelTirador.getState().vigente).toEqual({ id: "b1", pista: null, origen: "teclado" });
    // Un gesto del puntero que termina no borra lo del teclado.
    mostrarPista("b1", null);
    expect(usePistaDelTirador.getState().vigente).not.toBeNull();
    vi.advanceTimersByTime(PISTA_DEL_TECLADO_MS + 1);
    expect(usePistaDelTirador.getState().vigente).toBeNull();
  });
});

describe("bloque guardado fuera de su límite", () => {
  it("dentro de sus límites no dice nada", () => {
    const m = tamanoMinimo("barras");
    expect(limiteGuardado(bloque("barras", { col: 0, fila: 0, ancho: m.ancho, alto: m.alto }), cargando)).toBeNull();
  });

  it("más chico que su mínimo: la frase de la tabla y, si cabe, su alternativa", () => {
    // Una dona de 4 por 4 (pide 6 filas) cabe como barras.
    expect(limiteGuardado(bloque("dona", { col: 0, fila: 0, ancho: 4, alto: 4 }), cargando)).toEqual({ texto: CAPACIDAD.dona.causaDeTamano, alternativa: "barras" });
    // Un mapa de 2 por 2: ni la lista de áreas cabe ahí; solo la frase.
    expect(limiteGuardado(bloque("mapa_cobertura", { col: 0, fila: 0, ancho: 2, alto: 2 }), cargando)).toEqual({ texto: CAPACIDAD.mapa_cobertura.causaDeTamano, alternativa: null });
    // Una tabla angosta no tiene a qué pasar.
    expect(limiteGuardado(bloque("tabla", { col: 0, fila: 0, ancho: 2, alto: 6 }), cargando)).toEqual({ texto: CAPACIDAD.tabla.causaDeTamano, alternativa: null });
  });

  it("un gráfico de resumen se mide con sus propios límites", () => {
    const c = CAPACIDAD_DE_RESUMENES.salto;
    const salto = (alto: number) => ({ ...bloqueDePrueba("barras", { variables: ["F1"], salto: { subpregunta: "F2", habilita: ["1"] } }), posicion: { col: 0, fila: 0, ancho: 8, alto } });
    // 4 filas alcanzan a unas barras, pero no a la pregunta filtro con su subpregunta.
    expect(limiteGuardado(salto(c.minAlto - 1), cargando)).toEqual({ texto: c.causaDeTamano, alternativa: null });
    expect(limiteGuardado(salto(c.minAlto), cargando)).toBeNull();
  });
});
