// @vitest-environment happy-dom
/**
 * Un bloque fuera de la capacidad de su tipo no hace malabares (decisión del dueño, 2026-11-25): se dibuja su
 * alternativa con las mismas cifras o dice la causa en una frase. La regla vive en `modelo/capacidadDeTipos.ts`; aquí
 * se prueba lo que queda dibujado al pasar por el registro (`componenteDe`), que es por donde montan la página, el
 * lienzo y las escenas.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { ModoDeVista } from "../modelo/contratoVista";
import { formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Resultado } from "../modelo/tipos";
import { cantidadesDe, dibujoPorCapacidad, tipoDibujado } from "./capacidadDelBloque";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { componenteDe } from "./registro";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  document.body.innerHTML = "";
});

const frecuencia = (valores: readonly number[]): Resultado =>
  resultadoDePrueba(
    "frecuencia",
    1000,
    valores.map((v, i) => [String(i + 1), `Opción ${i + 1}`, v, Math.round(v * 1000), "publicable"] as [string, string, number, number, "publicable"]),
  );
const SEIS = [0.3, 0.22, 0.18, 0.14, 0.1, 0.06];
const CUATRO = [0.4, 0.3, 0.2, 0.1];

function dibujar(bloque: Bloque, resultado: Resultado | null, modo: ModoDeVista = "lector"): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const C = componenteDe(bloque.tipo);
  act(() => createRoot(host).render(<C bloque={bloque} carga={{ estado: "listo", resultado }} contexto={{ ...contextoDePrueba(), modo }} resaltado={null} />));
  return host;
}
const en = (b: Bloque, ancho: number, alto: number): Bloque => ({ ...b, posicion: { col: 0, fila: 0, ancho, alto } });
const dona = () => en(bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Medio por el que se informa" }), 4, 6);

describe("dona con más de 5 opciones", () => {
  it("se dibuja en barras, con cada cifra publicada y sin ninguna de más", () => {
    const host = dibujar(dona(), frecuencia(SEIS));
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("barras");
    expect(host.querySelector(".tb-dona")).toBeNull();
    const texto = host.textContent ?? "";
    for (const v of SEIS) expect(texto).toContain(formatoPorcentaje(v));
    expect(host.querySelectorAll(".tb-barra")).toHaveLength(SEIS.length);
  });
  it.each(["editor", "lector", "lamina"] as const)("en %s el bloque dice en una sola frase que se ve en barras y por qué", (modo) => {
    const host = dibujar(dona(), frecuencia(SEIS), modo);
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("barras");
    expect(host.querySelector(".tb-bloque-sub")?.textContent).toBe("Se muestra en barras: hasta 5 opciones en una dona.");
  });
  it("si la dona ya tenía subtítulo, la frase va después de él", () => {
    const b = en(bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Medio por el que se informa", subtitulo: "Respuesta única" }), 4, 6);
    expect(dibujar(b, frecuencia(SEIS)).querySelector(".tb-bloque-sub")?.textContent).toBe("Respuesta única. Se muestra en barras: hasta 5 opciones en una dona.");
  });
  it("una dona que cabe no lleva la frase", () => {
    expect(dibujar(dona(), frecuencia(CUATRO)).querySelector(".tb-bloque-sub")).toBeNull();
  });
  it("con 5 o menos sigue siendo una dona, en la página y en una lámina", () => {
    expect(dibujar(dona(), frecuencia(CUATRO)).querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("dona");
    expect(dibujar(dona(), frecuencia(SEIS.slice(0, 5)), "lamina").querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("dona");
    expect(dibujar(dona(), frecuencia(SEIS), "lamina").querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("barras");
  });
});

describe("cuando la alternativa tampoco alcanza", () => {
  const cruceDe = (preguntas: number, grupos: number): Resultado => {
    const parte = (k: number): Resultado => ({
      ...resultadoDePrueba("cruce", 900, []),
      celdas: Array.from({ length: grupos }, (_, j) => ({ ...resultadoDePrueba("cruce", 900, [["1", "De acuerdo", 0.4, 40, "publicable"]]).celdas[0], segmento_codigo: String(j + 1), segmento_etiqueta: `Grupo ${j + 1}`, valor: 0.2 + ((j + k) % 6) / 10 })),
    });
    return { ...resultadoDePrueba("cruce", 900, []), partes: Array.from({ length: preguntas }, (_, k) => ({ clave: `A${k + 1}`, etiqueta: `Pregunta ${k + 1}`, resultado: parte(k) })) };
  };
  const lineas = () => en(bloqueDePrueba("lineas", { medida: "cruce", variables: ["A1", "A2"], cruce: "SEG" }, { titulo: "Confianza por zona", codigo: "1" }), 6, 7);
  it("las líneas con 13 puntos conservan su marco y su título y dicen la causa en una frase, sin más", () => {
    const host = dibujar(lineas(), cruceDe(2, 13));
    expect(host.querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("lineas");
    expect(host.querySelector(".tb-bloque-titulo")?.textContent).toBe("Confianza por zona");
    expect(host.querySelector(".tb-estado-titulo")?.textContent).toBe("Hasta 12 puntos por serie.");
    expect(host.querySelector(".tb-estado-causa")).toBeNull();
    expect(host.querySelector(".tb-lineas, .tb-calor")).toBeNull();
  });
  it("con 12 puntos se dibujan las líneas", () => {
    expect(dibujoPorCapacidad({ bloque: lineas(), carga: { estado: "listo", resultado: cruceDe(2, 12) } })).toBeNull();
    expect(dibujoPorCapacidad({ bloque: lineas(), carga: { estado: "listo", resultado: cruceDe(2, 13) } })).toEqual({ tipo: null, causa: "Hasta 12 puntos por serie." });
  });
});

describe("el tamaño de la celda no se juzga al dibujar", () => {
  // La posición que llega al bloque es la reacomodada: en un teléfono todo bloque mide 1 columna. Juzgarla contra el
  // mínimo de la tabla (12 columnas) apagaba todos los bloques. El mínimo lo aplica el tirador del editor.
  it.each([
    [1, 6],
    [3, 3],
    [2, 2],
  ])("una dona y un mapa en %i por %i se dibujan como lo que son", (ancho, alto) => {
    expect(dibujar(en(dona(), ancho, alto), frecuencia(CUATRO)).querySelector(".tb-bloque")?.getAttribute("data-tipo")).toBe("dona");
    const mapa = en(bloqueDePrueba("mapa_resultado", { variables: ["P1"] }, { titulo: "Satisfacción por distrito", codigo: "1" }), ancho, alto);
    expect(dibujoPorCapacidad({ bloque: mapa, carga: { estado: "listo", resultado: frecuencia(CUATRO) } })).toBeNull();
  });
});

describe("lo que no pasa por la puerta", () => {
  it("un bloque que cabe, uno sin pregunta y uno que todavía carga se dibujan como siempre", () => {
    expect(dibujoPorCapacidad({ bloque: dona(), carga: { estado: "listo", resultado: frecuencia(CUATRO) } })).toBeNull();
    expect(dibujoPorCapacidad({ bloque: dona(), carga: { estado: "cargando" } })).toBeNull();
    expect(dibujoPorCapacidad({ bloque: en(bloqueDePrueba("dona", { variables: [] }), 4, 6), carga: { estado: "listo", resultado: null } })).toBeNull();
  });
  it("las cantidades se cuentan en lo que publicó el motor", () => {
    expect(cantidadesDe(dona(), frecuencia(SEIS))).toEqual({ opciones: 6 });
    expect(cantidadesDe(dona(), null)).toEqual({});
    expect(cantidadesDe(bloqueDePrueba("barras", { variables: ["P1"] }), frecuencia(SEIS))).toEqual({});
  });
});

describe("el tipo que se ve", () => {
  // Con él sabe la escena que el tipo cambió por un límite y que el gráfico se transforma (`escenas/usePartida.ts`).
  it("es el del bloque si cabe o espera sus cifras, su alternativa si no cabe y nada si tampoco ella alcanza", () => {
    expect(tipoDibujado({ bloque: dona(), carga: { estado: "listo", resultado: frecuencia(CUATRO) } })).toBe("dona");
    expect(tipoDibujado({ bloque: dona(), carga: { estado: "cargando" } })).toBe("dona");
    expect(tipoDibujado({ bloque: dona(), carga: { estado: "listo", resultado: frecuencia(SEIS) } })).toBe("barras");
    const lineas = en(bloqueDePrueba("lineas", { medida: "cruce", variables: ["A1", "A2"], cruce: "SEG" }, { titulo: "Confianza por zona", codigo: "1" }), 6, 7);
    // 13 puntos por serie: las líneas no alcanzan y el mapa de calor tampoco (hasta 12 grupos).
    const celda = resultadoDePrueba("cruce", 900, [["1", "De acuerdo", 0.4, 40, "publicable"]]).celdas[0];
    const parte = (): Resultado => ({ ...resultadoDePrueba("cruce", 900, []), celdas: Array.from({ length: 13 }, (_, j) => ({ ...celda, segmento_codigo: String(j + 1), segmento_etiqueta: `Grupo ${j + 1}` })) });
    const sinCabida: Resultado = { ...resultadoDePrueba("cruce", 900, []), partes: [1, 2].map((k) => ({ clave: `A${k}`, etiqueta: `Pregunta ${k}`, resultado: parte() })) };
    expect(tipoDibujado({ bloque: lineas, carga: { estado: "listo", resultado: sinCabida } })).toBeNull();
  });
});
