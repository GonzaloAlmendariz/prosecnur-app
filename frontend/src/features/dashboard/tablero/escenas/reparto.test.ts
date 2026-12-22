/**
 * Reparto de la zona de evidencia por composición: cada composición coloca su número de bloques,
 * dentro de la zona y sin que se pisen, con o sin franja, con la división guardada y con la reserva
 * de una anotación. La vista general de la página conserva la rejilla del tablero a escala.
 */
import { describe, expect, it } from "vitest";

import { ENTRADAS_POR_COMPOSICION, type Composicion } from "../modelo/composiciones";
import { ALTO_DE_FRANJA, dentroDe, repartir, repartirPagina, sePisan, ZONA, zonaDeLaEscena, type Caja } from "./reparto";

const DE_BLOQUES = (Object.entries(ENTRADAS_POR_COMPOSICION) as [Composicion, number | null][]).filter(
  (x): x is [Exclude<Composicion, "pagina">, number] => x[1] !== null,
);
const claves = (n: number) => Array.from({ length: n }, (_, i) => `u~b${i}`);
const sinPisarse = (cajas: readonly Caja[]) => cajas.every((a, i) => cajas.every((b, j) => i === j || !sePisan(a, b)));

describe("reparto por composición", () => {
  it.each(DE_BLOQUES)("%s coloca sus %i bloques dentro de la zona y sin pisarse", (composicion, n) => {
    for (const conFranja of [false, true]) {
      const r = repartir({ composicion, claves: claves(n), division: null, conFranja });
      expect(r.bloques).toHaveLength(n);
      expect(r.bloques.map((b) => b.clave)).toEqual(claves(n));
      for (const b of r.bloques) {
        expect(dentroDe(b, ZONA), `${composicion} ${b.clave}`).toBe(true);
        expect(b.w).toBeGreaterThan(150);
        expect(b.h).toBeGreaterThan(80);
      }
      expect(sinPisarse(r.bloques)).toBe(true);
      expect(r.bloques.filter((b) => b.principal)).toHaveLength(1);
      if (conFranja && r.franja) {
        expect(dentroDe(r.franja, ZONA)).toBe(true);
        expect(r.franja.h).toBe(ALTO_DE_FRANJA);
        for (const b of r.bloques) expect(sePisan(b, r.franja)).toBe(false);
      }
    }
  });

  it("la columna de texto va junto al gráfico, dentro de la zona y sin pisarlo; la división la mueve", () => {
    const partida = repartir({ composicion: "uno-texto", claves: claves(1), division: null, conFranja: false });
    expect(partida.texto).not.toBeNull();
    const texto = partida.texto as Caja;
    expect(dentroDe(texto, ZONA)).toBe(true);
    expect(sePisan(partida.bloques[0], texto)).toBe(false);
    const ancha = repartir({ composicion: "uno-texto", claves: claves(1), division: 0.72, conFranja: false });
    expect(ancha.bloques[0].w).toBeGreaterThan(partida.bloques[0].w);
    // Fuera de 0.3 a 0.75 se acota: nunca deja la columna sin ancho.
    const extrema = repartir({ composicion: "dos-principal", claves: claves(2), division: 0.99, conFranja: false });
    expect(sinPisarse(extrema.bloques)).toBe(true);
    expect(extrema.bloques[1].w).toBeGreaterThan(200);
  });

  it("un bloque anotado deja a su derecha el ancho de la anotación", () => {
    const sin = repartir({ composicion: "uno-ancho", claves: claves(1), division: null, conFranja: false });
    const con = repartir({ composicion: "uno-ancho", claves: claves(1), division: null, conFranja: false, anotadas: new Set(["u~b0"]) });
    expect(con.bloques[0].w).toBeLessThan(sin.bloques[0].w);
    expect(con.bloques[0].x).toBe(sin.bloques[0].x);
  });

  it("el mismo pedido da el mismo reparto, con cualquier cifra (C2: el marco sale de la composición)", () => {
    const a = repartir({ composicion: "cuatro-rejilla", claves: claves(4), division: null, conFranja: false });
    const b = repartir({ composicion: "cuatro-rejilla", claves: claves(4), division: null, conFranja: false });
    expect(a).toEqual(b);
    // En la rejilla los cuatro miden lo mismo.
    expect(new Set(a.bloques.map((x) => `${x.w.toFixed(1)}x${x.h.toFixed(1)}`)).size).toBe(1);
  });

  it("con menos claves que celdas coloca las que hay; con más, solo las de sus celdas", () => {
    expect(repartir({ composicion: "tres-fila", claves: claves(2), division: null, conFranja: false }).bloques).toHaveLength(2);
    expect(repartir({ composicion: "dos-lado", claves: claves(4), division: null, conFranja: false }).bloques).toHaveLength(2);
  });
});

describe("zona de la escena", () => {
  const fondo = ZONA.y + ZONA.h;

  it("sube con el titular en una línea y termina siempre en el mismo borde", () => {
    const una = zonaDeLaEscena({ titular: "Turno", subtitulo: "" });
    const conSubtitulo = zonaDeLaEscena({ titular: "Turno", subtitulo: "Pregrado" });
    const dos = zonaDeLaEscena({ titular: "Seis de cada diez estudiantes consideran que las autoridades informan a tiempo", subtitulo: "" });
    expect([una.y, conSubtitulo.y, dos.y]).toEqual([148, 172, ZONA.y]);
    for (const z of [una, conSubtitulo, dos]) expect(z.y + z.h).toBe(fondo);
  });

  it("un gráfico solo toma todo el ancho de la zona que se le da", () => {
    const zona = zonaDeLaEscena({ titular: "Turno", subtitulo: "" });
    const [b] = repartir({ composicion: "uno-ancho", claves: ["a"], division: null, conFranja: false, zona }).bloques;
    expect([b.x, b.w]).toEqual([ZONA.x, ZONA.w]);
    expect(dentroDe(b, zona)).toBe(true);
  });
});

describe("vista general de la página", () => {
  const pagina = [
    { clave: "u~a", posicion: { col: 0, fila: 0, ancho: 12, alto: 2 }, encendido: true },
    { clave: "u~b", posicion: { col: 0, fila: 2, ancho: 4, alto: 4 }, encendido: false },
    { clave: "u~c", posicion: { col: 4, fila: 2, ancho: 8, alto: 4 }, encendido: true },
    { clave: "u~d", posicion: { col: 0, fila: 6, ancho: 6, alto: 5 }, encendido: false },
    { clave: "u~e", posicion: { col: 6, fila: 6, ancho: 6, alto: 5 }, encendido: false },
  ];

  it("todos los bloques en su lugar, a escala, dentro de la zona; los no listados atenuados", () => {
    const r = repartirPagina(pagina);
    expect(r.bloques).toHaveLength(5);
    for (const b of r.bloques) expect(dentroDe(b, ZONA)).toBe(true);
    expect(sinPisarse(r.bloques)).toBe(true);
    expect(r.bloques.filter((b) => b.tenue).map((b) => b.clave)).toEqual(["u~b", "u~d", "u~e"]);
    // La rejilla se conserva: el de 8 columnas va a la derecha del de 4, en la misma fila.
    const [, b, c] = r.bloques;
    expect(c.x).toBeGreaterThan(b.x + b.w);
    expect(Math.abs(c.y - b.y)).toBeLessThan(0.01);
  });

  it("las filas con un bloque encendido valen más: los encendidos se leen y la página llena la zona entera", () => {
    const r = repartirPagina(pagina);
    const alto = (k: string) => r.bloques.find((b) => b.clave === k)?.h ?? 0;
    // u~a (encendido, 2 filas) es más alto que u~d (atenuado, 5 filas) por fila de página.
    expect(alto("u~a") / 2).toBeGreaterThan(alto("u~d") / 5);
    const abajo = Math.max(...r.bloques.map((b) => b.y + b.h));
    expect(abajo).toBeGreaterThan(ZONA.y + ZONA.h - 10);
    expect(r.bloques.filter((b) => b.tenue).every((b) => b.zoomMin < r.bloques.find((x) => !x.tenue)!.zoomMin)).toBe(true);
  });

  it("con toda la página encendida, un bloque bajo recibe más alto que el que le tocaría por sus filas", () => {
    const r = repartirPagina(pagina.map((x) => ({ ...x, encendido: true })));
    const alto = (k: string) => r.bloques.find((b) => b.clave === k)?.h ?? 0;
    expect(alto("u~a")).toBeGreaterThan((ZONA.h * 2) / 11);
    expect(alto("u~d")).toBeGreaterThan(alto("u~a"));
    expect(sinPisarse(r.bloques)).toBe(true);
    expect(Math.max(...r.bloques.map((b) => b.y + b.h))).toBeGreaterThan(ZONA.y + ZONA.h - 10);
  });

  it("sin ninguno listado (o todos), nada se atenúa; sin bloques, nada que colocar", () => {
    expect(repartirPagina(pagina.map((x) => ({ ...x, encendido: false }))).bloques.some((b) => b.tenue)).toBe(false);
    expect(repartirPagina(pagina.map((x) => ({ ...x, encendido: true }))).bloques.some((b) => b.tenue)).toBe(false);
    expect(repartirPagina([]).bloques).toEqual([]);
  });
});
