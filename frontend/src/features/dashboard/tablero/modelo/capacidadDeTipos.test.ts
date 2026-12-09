/**
 * La tabla de capacidad por tipo (`capacidadDeTipos.ts`): sus invariantes, los límites que dictó el dueño del producto
 * y lo que el editor le pregunta.
 */
import { describe, expect, it } from "vitest";
import { alAchicar, CAPACIDAD, DIMENSIONES, ofertaDeTipos, tamanoMinimo, tipoQueSeDibuja, veredicto, veredictoDeCantidad, veredictoDeTamano } from "./capacidadDeTipos";
import { CATALOGO } from "./catalogo";
import { TIPOS_BLOQUE } from "./tipos";

const GRANDE = { ancho: 12, alto: 14 };

describe("la tabla", () => {
  it("tiene una fila por tipo y ningún mínimo baja del que frena el tirador del editor (catálogo)", () => {
    for (const t of TIPOS_BLOQUE) {
      expect(CAPACIDAD[t], t).toBeDefined();
      expect(CAPACIDAD[t].minAncho, t).toBeGreaterThanOrEqual(CATALOGO[t].minAncho);
      expect(CAPACIDAD[t].minAlto, t).toBeGreaterThanOrEqual(CATALOGO[t].minAlto);
      expect(CAPACIDAD[t].minAncho, t).toBeLessThanOrEqual(12);
    }
  });

  it("el tamaño de partida de cada tipo cabe en su propio mínimo", () => {
    for (const t of TIPOS_BLOQUE) expect(veredictoDeTamano(t, { ancho: CATALOGO[t].ancho, alto: CATALOGO[t].alto }).cabe, t).toBe(true);
  });

  it("cada alternativa es un tipo al que el editor ya deja cambiar conservando la consulta", () => {
    for (const t of TIPOS_BLOQUE) {
      for (const otra of [CAPACIDAD[t].siExcede, CAPACIDAD[t].siNoCabe]) {
        if (otra) expect(CATALOGO[t].cambiaA, `${t} a ${otra}`).toContain(otra);
      }
    }
  });

  it("cada frase es una sola, corta, en llano y sin recomendar", () => {
    const frases = TIPOS_BLOQUE.flatMap((t) => [CAPACIDAD[t].causaDeTamano, ...DIMENSIONES.flatMap((d) => (CAPACIDAD[t].topes[d] ? [CAPACIDAD[t].topes[d]?.causa ?? ""] : []))]);
    for (const f of frases) {
      expect(f, f).toMatch(/^[A-ZÁÉÍÓÚ][^.]*\.$/);
      expect(f.length, f).toBeLessThanOrEqual(48);
      // Ni consejo ni los signos vetados por la casa: punto medio, raya, comillas angulares y puntos suspensivos.
      expect(f, f).not.toMatch(/recomiend|deber[íi]a|por favor|no es posible|[\u00b7\u2014\u00ab\u00bb\u2026]/i);
    }
  });
});

describe("la dona", () => {
  it("dibuja hasta 5 opciones; con 6 pasa a barras con su causa", () => {
    expect(veredictoDeCantidad("dona", { opciones: 5 })).toEqual({ cabe: true });
    expect(veredictoDeCantidad("dona", { opciones: 6 })).toEqual({ cabe: false, por: "opciones", causa: "Hasta 5 opciones en una dona.", alternativa: "barras" });
    expect(tipoQueSeDibuja("dona", GRANDE, { opciones: 12 })).toEqual({ tipo: "barras", causa: "Hasta 5 opciones en una dona.", por: "opciones" });
    // En una lámina no hay celda de rejilla: la cantidad manda igual.
    expect(tipoQueSeDibuja("dona", null, { opciones: 9 }).tipo).toBe("barras");
  });
  it("por debajo de su mínimo pasa a barras si las barras caben ahí", () => {
    const min = tamanoMinimo("dona");
    const chica = { ancho: min.ancho, alto: min.alto - 1 };
    const d = tipoQueSeDibuja("dona", chica, { opciones: 4 });
    expect(d.tipo).toBe(veredictoDeTamano("barras", chica).cabe ? "barras" : null);
    expect(d.causa).toBe("La dona necesita más espacio.");
  });
});

describe("el mapa", () => {
  it("no baja de 5 columnas, ni de 10 filas el de resultado y 9 el de cobertura: es donde dejan de crecer sobre su celda", () => {
    expect(tamanoMinimo("mapa_resultado")).toEqual({ ancho: 5, alto: 10 });
    expect(tamanoMinimo("mapa_cobertura")).toEqual({ ancho: 5, alto: 9 });
    expect(veredictoDeTamano("mapa_resultado", { ancho: 2, alto: 2 })).toEqual({ cabe: false, por: "tamano", causa: "El mapa necesita más espacio.", alternativa: "areas" });
    expect(tipoQueSeDibuja("mapa_resultado", tamanoMinimo("mapa_resultado"), {})).toEqual({ tipo: "mapa_resultado", causa: null, por: null });
  });
  it("por debajo de su mínimo pasa a áreas ordenadas si ellas caben; en 2 por 2 no cabe nada y dice la causa", () => {
    expect(tipoQueSeDibuja("mapa_resultado", { ancho: 4, alto: 6 }, {})).toEqual({ tipo: "areas", causa: "El mapa necesita más espacio.", por: "tamano" });
    expect(tipoQueSeDibuja("mapa_cobertura", { ancho: 2, alto: 2 }, {})).toEqual({ tipo: null, causa: "El mapa necesita más espacio.", por: "tamano" });
  });
});

describe("los demás topes medidos", () => {
  it("el radar lleva de 3 a 8 preguntas; fuera de eso pasa a escala", () => {
    expect(veredictoDeCantidad("radar", { preguntas: 8 }).cabe).toBe(true);
    expect(veredictoDeCantidad("radar", { preguntas: 3 }).cabe).toBe(true);
    expect(veredictoDeCantidad("radar", { preguntas: 9 })).toEqual({ cabe: false, por: "preguntas", causa: "De 3 a 8 preguntas en un radar.", alternativa: "escala" });
    expect(veredictoDeCantidad("radar", { preguntas: 2 })).toEqual({ cabe: false, por: "preguntas", causa: "De 3 a 8 preguntas en un radar.", alternativa: "escala" });
  });
  it("las líneas llevan hasta 6 series de 12 puntos y no bajan de 5 columnas", () => {
    expect(veredictoDeCantidad("lineas", { series: 6, grupos: 12 }).cabe).toBe(true);
    expect(veredictoDeCantidad("lineas", { series: 3, grupos: 13 })).toEqual({ cabe: false, por: "grupos", causa: "Hasta 12 puntos por serie.", alternativa: "mapa_calor" });
    expect(veredictoDeCantidad("lineas", { series: 7, grupos: 5 })).toEqual({ cabe: false, por: "series", causa: "Hasta 6 series en un gráfico de líneas.", alternativa: "mapa_calor" });
    expect(tamanoMinimo("lineas").ancho).toBe(5);
    // Con 13 puntos el mapa de calor tampoco alcanza (12 grupos): no se dibuja y queda la causa.
    expect(tipoQueSeDibuja("lineas", null, { series: 3, grupos: 13 })).toEqual({ tipo: null, causa: "Hasta 12 puntos por serie.", por: "grupos" });
  });
  it("la escala y el cruce apilados llevan hasta 7 respuestas y pasan a tabla; la dispersión no tiene tope", () => {
    expect(tipoQueSeDibuja("escala", null, { opciones: 8 })).toEqual({ tipo: "tabla", causa: "Hasta 7 respuestas en una escala apilada.", por: "opciones" });
    expect(tipoQueSeDibuja("cruce", null, { opciones: 8 })).toEqual({ tipo: "tabla", causa: "Hasta 7 respuestas en un cruce apilado.", por: "opciones" });
    expect(tipoQueSeDibuja("mapa_calor", null, { grupos: 13 })).toEqual({ tipo: "tabla", causa: "Hasta 12 grupos en un mapa de calor.", por: "grupos" });
    expect(CAPACIDAD.dispersion.topes).toEqual({});
  });
  it("los mínimos que la medición no subió son los del catálogo", () => {
    const subidos = TIPOS_BLOQUE.filter((t) => CAPACIDAD[t].minAncho !== CATALOGO[t].minAncho || CAPACIDAD[t].minAlto !== CATALOGO[t].minAlto);
    expect(subidos).toEqual(["cifra", "escala", "ranking", "radar", "hallazgo", "dona", "lineas", "mapa_cobertura", "mapa_resultado"]);
    expect(tamanoMinimo("dona")).toEqual({ ancho: 3, alto: 6 });
    // Revisión de la guía del Dashboard (2026-12-08): en el mínimo anterior el contenido quedaba cortado o desvanecido.
    expect([tamanoMinimo("cifra"), tamanoMinimo("hallazgo"), tamanoMinimo("ranking"), tamanoMinimo("escala"), tamanoMinimo("radar"), tamanoMinimo("lineas")]).toEqual([
      { ancho: 2, alto: 3 },
      { ancho: 3, alto: 4 },
      { ancho: 3, alto: 4 },
      { ancho: 4, alto: 4 },
      { ancho: 4, alto: 7 },
      { ancho: 5, alto: 6 },
    ]);
  });
});

describe("lo que se dibuja", () => {
  it("nunca es un tipo que tampoco cabe: la alternativa se comprueba en la misma celda y con las mismas cantidades", () => {
    const celdas = [null, ...[2, 3, 4, 6, 12].flatMap((ancho) => [2, 3, 4, 6, 12].map((alto) => ({ ancho, alto })))];
    const cantidades = [{}, ...DIMENSIONES.flatMap((d) => [1, 2, 3, 5, 6, 8, 9, 12, 30].map((n) => ({ [d]: n })))];
    for (const t of TIPOS_BLOQUE) {
      for (const celda of celdas) {
        for (const c of cantidades) {
          const d = tipoQueSeDibuja(t, celda, c);
          if (d.tipo) expect(veredicto(d.tipo, celda, c).cabe, `${t} en ${JSON.stringify(celda)} con ${JSON.stringify(c)}`).toBe(true);
          else expect(d.causa, t).toBeTruthy();
          // La causa acompaña a todo cambio: el bloque que se dibuja tal cual no dice nada.
          expect(d.causa === null, t).toBe(d.tipo === t);
        }
      }
    }
  });
});

describe("lo que el editor pregunta", () => {
  it("la galería apaga un tipo con su causa", () => {
    const oferta = ofertaDeTipos(["barras", "dona", "tabla"], GRANDE, { opciones: 9 });
    expect(oferta).toEqual([
      { tipo: "barras", causa: null },
      { tipo: "dona", causa: "Hasta 5 opciones en una dona." },
      { tipo: "tabla", causa: null },
    ]);
  });
  it("el tirador se detiene en el mínimo y dice a qué pasa el bloque si lo hay", () => {
    const min = tamanoMinimo("mapa_resultado");
    expect(alAchicar("mapa_resultado", min)).toEqual({ permitido: true });
    expect(alAchicar("mapa_resultado", { ancho: min.ancho - 1, alto: min.alto })).toEqual({ permitido: false, minimo: min, alternativa: "areas", causa: "El mapa necesita más espacio." });
    // La dispersión no tiene a qué pasar: el tirador se detiene y nada más.
    const dispersion = tamanoMinimo("dispersion");
    expect(alAchicar("dispersion", { ancho: dispersion.ancho - 1, alto: dispersion.alto })).toEqual({ permitido: false, minimo: dispersion, alternativa: null, causa: "La dispersión necesita más espacio." });
    const dona = tamanoMinimo("dona");
    const r = alAchicar("dona", { ancho: dona.ancho, alto: dona.alto - 1 }, { opciones: 4 });
    expect(r.permitido).toBe(false);
    if (!r.permitido) expect(r.minimo).toEqual(dona);
  });
});
