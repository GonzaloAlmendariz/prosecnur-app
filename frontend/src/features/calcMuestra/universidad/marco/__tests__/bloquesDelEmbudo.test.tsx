import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { bloquesDelEmbudo, cifrasDeFacultad, cifrasPorFacultad } from "../embudoCursosHorarioModel";
import { PanoramaCursosHorario } from "../PanoramaCursosHorario";

/**
 * Ronda 3 (verificador, C5): las filas del Panorama y del selector salían de la
 * exploración (facultad del aula): 17 filas contra 18 en la matriz, sin
 * "CONSORCIO DE UNIVERSIDADES", y la suma daba 5,259 en vez de 5,263. Las filas,
 * su número y su orden salen de la cascada, por facultad del curso.
 */
const NOMBRES = Array.from({ length: 18 }, (_, i) => `Facultad ${String.fromCharCode(65 + i)}`);
const universo = (i: number) => (i === 17 ? 4 : 300 + i * 10);
const paso = (id: string, quedanDe: (u: number) => number) => ({
  order: 1, criterion_id: id, card_id: id, label: id, scope: "aula", gate: true,
  applies: true, status: "aplicado",
  faculties: NOMBRES.map((n, i) => ({
    faculty_key: n.toLowerCase().replace(/ /g, "_"), label: n,
    before_ch: universo(i), after_ch: quedanDe(universo(i)), excluded_ch: universo(i) - quedanDe(universo(i)),
  })),
  total: { before_ch: 0, after_ch: 0, excluded_ch: 0 },
});
const cascada = {
  steps: [paso("minEligible", (u) => Math.floor(u / 2)), paso("manual_excluded", (u) => Math.floor(u / 2))],
} as never;
// La exploración no trae la facultad 18 (es de curso, no tiene alumnos propios).
const exploracion = {
  por_facultad: NOMBRES.slice(0, 17).map((n) => ({
    facultad: n, ch_total: 999, ch_elegibles: 1, elegibles_total: 5, est_aula_mediana: 10, est_aula_media: 10,
    por_tipo_sesion: [], por_nivel: [], por_condicion: [], n_multi_facultad: 0, n_local_externo: 0,
    n_sin_condicion: 0, top_cursos: [],
  })),
} as never;

describe("filas del embudo desde la cascada", () => {
  const { bloques, orden } = bloquesDelEmbudo(cascada, exploracion, [], []);

  it("una fila por facultad del curso, también la que la exploración no trae", () => {
    expect(orden).toBe("cascada");
    expect(bloques).toHaveLength(18);
    expect(bloques.map((b) => b.facLabel)).toContain("Facultad R");
  });

  it("ordenadas por cursos-horario en la base, de mayor a menor", () => {
    const u = bloques.map((b) => cifrasDeFacultad(cifrasPorFacultad(cascada), b)?.universo ?? -1);
    expect(u).toEqual([...u].sort((a, b) => b - a));
  });

  it("el Panorama pinta las 18 y suma el universo de la matriz", () => {
    const cifras = cifrasPorFacultad(cascada);
    const filas = bloques.map((bloque) => ({
      bloque,
      resumen: { minPropio: false, minRegla: null, nivelRegla: null, detalles: [] },
      cifras: cifrasDeFacultad(cifras, bloque),
    })) as never;
    const html = renderToStaticMarkup(<PanoramaCursosHorario filas={filas} criterios={[]} />);
    expect((html.match(/<tr data-abierta/g) ?? []).length).toBe(18);
    const suma = [...html.matchAll(/<\/strong> de ([\d,]+)/g)].reduce((s, m) => s + Number(m[1].replace(/,/g, "")), 0);
    const esperado = NOMBRES.reduce((s, _n, i) => s + universo(i), 0);
    expect(suma).toBe(esperado);
  });
});

describe("una sola búsqueda por facultad", () => {
  const cifras = cifrasPorFacultad(cascada);
  it("encuentra por clave, por rótulo y sin importar mayúsculas ni acentos", () => {
    expect(cifrasDeFacultad(cifras, { excKey: "facultad_a", facLabel: "x" })?.universo).toBe(300);
    expect(cifrasDeFacultad(cifras, { excKey: "", facLabel: "FACULTAD Á" })?.universo).toBe(300);
    expect(cifrasDeFacultad(cifras, { excKey: "otra", facLabel: "otra" })).toBeNull();
  });
});
