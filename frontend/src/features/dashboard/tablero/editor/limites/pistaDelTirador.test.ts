/** La pista del tirador y la frase de un bloque guardado fuera de su límite. */
import { afterEach, describe, expect, it, vi } from "vitest";

import { bloqueDePrueba, resultadoDePrueba } from "../../bloques/pruebaDeBloques";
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

  it("ya dibujado como su alternativa por cantidad: no pide más espacio para su tipo ni ofrece pasar a lo que ya se ve (D2b)", () => {
    // Una dona de 6 por 5 (pide 6 filas) con una pregunta de 6 opciones: se dibuja en barras, que sí caben en 6 por 5.
    const seis = resultadoDePrueba("frecuencia", 1000, [0.3, 0.22, 0.18, 0.14, 0.1, 0.06].map((v, i) => [String(i + 1), `Opción ${i + 1}`, v, Math.round(v * 1000), "publicable"] as [string, string, number, number, "publicable"]));
    const tres = resultadoDePrueba("frecuencia", 1000, [0.5, 0.3, 0.2].map((v, i) => [String(i + 1), `Opción ${i + 1}`, v, Math.round(v * 1000), "publicable"] as [string, string, number, number, "publicable"]));
    const dona = { ...bloqueDePrueba("dona", { variables: ["P1"] }), posicion: { col: 0, fila: 0, ancho: 6, alto: 5 } };
    expect(limiteGuardado(dona, { estado: "listo", resultado: seis })).toBeNull();
    // Con 3 opciones se dibuja como dona, y a la dona sí le falta alto.
    expect(limiteGuardado(dona, { estado: "listo", resultado: tres })).toEqual({ texto: CAPACIDAD.dona.causaDeTamano, alternativa: "barras" });
  });

  it("un gráfico de resumen se mide con sus propios límites", () => {
    const c = CAPACIDAD_DE_RESUMENES.salto;
    const salto = (alto: number) => ({ ...bloqueDePrueba("barras", { variables: ["F1"], salto: { subpregunta: "F2", habilita: ["1"] } }), posicion: { col: 0, fila: 0, ancho: 8, alto } });
    // 4 filas alcanzan a unas barras, pero no a la pregunta filtro con su subpregunta.
    expect(limiteGuardado(salto(c.minAlto - 1), cargando)).toEqual({ texto: c.causaDeTamano, alternativa: null });
    expect(limiteGuardado(salto(c.minAlto), cargando)).toBeNull();
  });
});
