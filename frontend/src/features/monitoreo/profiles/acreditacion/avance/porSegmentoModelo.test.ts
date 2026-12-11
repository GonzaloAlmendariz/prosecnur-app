import { describe, expect, it } from "vitest";
import { normalizarSegmentosEstado, type SegmentoCorte, type SegmentoFila } from "../../../../../api/monitoreoSegmentos";
import { avanceDeFila, columnasLibres, corteElegido, cortesPorPublico, ordenarFilas, segmentoMasBajo } from "./porSegmentoModelo";

function fila(segmento: string, marco: number, completas: number, agrupa = 1): SegmentoFila {
  return { segmento, marco, completas, parciales: 0, sinRespuesta: marco - completas, pctCompletas: completas / marco, agrupa, meta: null, faltan: null, pctMeta: null };
}

function conMeta(f: SegmentoFila, meta: number): SegmentoFila {
  const completas = f.completas ?? 0;
  return { ...f, meta, faltan: Math.max(meta - completas, 0), pctMeta: completas / meta };
}

const unidad: SegmentoCorte = {
  id: "seg-u",
  actor: "Administrativos",
  variable: "Unidad",
  rotulo: "Unidad",
  filas: [fila("DTI", 60, 22), fila("DECANATO", 16, 11), fila("Sin dato", 7, 1), fila("Otras unidades", 558, 227, 241)],
  total: { marco: 641, completas: 261, parciales: 0, sinRespuesta: 380, pctCompletas: 261 / 641, meta: null, faltan: null, pctMeta: null },
  agrupadas: 241,
  chicas: 241,
  aviso: null,
  conMeta: false,
};

describe("Avance por segmento: modelo de la vista", () => {
  it("la fila agrupada y Sin dato quedan al final con cualquier orden", () => {
    for (const orden of ["marco", "avance", "nombre"] as const) {
      const filas = ordenarFilas(unidad.filas, orden);
      expect(filas.slice(-2).map((f) => f.segmento)).toEqual(["Sin dato", "Otras unidades"]);
    }
    expect(ordenarFilas(unidad.filas, "avance")[0].segmento).toBe("DTI");
    expect(ordenarFilas(unidad.filas, "marco")[0].segmento).toBe("DTI");
    expect(ordenarFilas(unidad.filas, "motor").map((f) => f.segmento)).toEqual(unidad.filas.map((f) => f.segmento));
  });

  it("el más bajo no es la fila agrupada ni Sin dato", () => {
    expect(segmentoMasBajo(unidad)?.segmento).toBe("DTI");
    expect(segmentoMasBajo({ ...unidad, filas: [fila("Otras unidades", 9, 0, 3)] })).toBeNull();
  });

  it("con cuota, el avance y el más atrasado se leen contra la meta", () => {
    // DTI va 22 de 60 en el marco (36.7 %) pero 22 de 20 en la meta; DECANATO, 11 de 16 (68.8 %) y 11 de 15.
    const conCuota: SegmentoCorte = {
      ...unidad,
      conMeta: true,
      filas: [conMeta(fila("DTI", 60, 22), 20), conMeta(fila("DECANATO", 16, 11), 15), fila("Sin dato", 7, 1), conMeta(fila("Otras unidades", 558, 227, 241), 200)],
    };
    expect(segmentoMasBajo(unidad)?.segmento).toBe("DTI");
    expect(segmentoMasBajo(conCuota)?.segmento).toBe("DECANATO");
    expect(avanceDeFila(conCuota.filas[0], true)).toBeCloseTo(1.1);
    expect(avanceDeFila(conCuota.filas[0], false)).toBeCloseTo(22 / 60);
    expect(ordenarFilas(conCuota.filas, "avance", true).map((f) => f.segmento)).toEqual(["DECANATO", "DTI", "Sin dato", "Otras unidades"]);
  });

  it("agrupa los cortes por público en el orden del marco y elige el del foco", () => {
    const otro: SegmentoCorte = { ...unidad, id: "seg-f", variable: "Familia" };
    const docentes: SegmentoCorte = { ...unidad, id: "seg-d", actor: "Docentes Campus", variable: "Departamento académico" };
    const publicos = [
      { actor: "Docentes Campus", marco: 2599, completas: 643, parciales: 57, sinRespuesta: 1899, pctCompletas: 0.247, columnas: [] },
      { actor: "Administrativos", marco: 2194, completas: 852, parciales: 126, sinRespuesta: 1216, pctCompletas: 0.388, columnas: [{ variable: "Unidad", categorias: 412 }, { variable: "Familia", categorias: 7 }, { variable: "Sexo", categorias: 2 }] },
    ];
    const grupos = cortesPorPublico({ publicos, cortes: [unidad, otro, docentes] });
    expect(grupos.map((g) => g.actor)).toEqual(["Docentes Campus", "Administrativos"]);
    expect(grupos[1].cortes.map((c) => c.variable)).toEqual(["Unidad", "Familia"]);
    expect(columnasLibres(publicos[1], [unidad, otro]).map((c) => c.variable)).toEqual(["Sexo"]);
    expect(corteElegido([unidad, otro], "seg-f")?.variable).toBe("Familia");
    expect(corteElegido([unidad, otro], "no-existe")?.variable).toBe("Unidad");
  });
});

describe("Avance por segmento: normalizador", () => {
  it("lee la forma de Plumber (lista de uno suelta, NA como null) sin inventar ceros", () => {
    const estado = normalizarSegmentosEstado({
      preparando: [false],
      corte: ["2026-11-24T14:08:00Z"],
      min_celda: [5],
      publicos: { actor: "Administrativos", marco: 2194, completas: 852, parciales: 126, sin_respuesta: 1216, pct_completas: 0.388, columnas: { variable: "Unidad", categorias: 412 } },
      cortes: [
        { id: "seg-u", actor: "Administrativos", variable: "Unidad", rotulo: "Unidad", filas: { segmento: "DTI", marco: 60, completas: 22, parciales: 2, sin_respuesta: 36, pct_completas: null, agrupa: 1 }, total: { marco: 2194, completas: 852, parciales: 126, sin_respuesta: 1216, pct_completas: 0.388 }, agrupadas: 241, chicas: 241 },
        { id: "seg-x", actor: "Administrativos", variable: "Puesto", aviso: "La columna Puesto ya no está en el marco de Administrativos." },
      ],
      avisos: {},
    });
    expect(estado.preparando).toBe(false);
    expect(estado.publicos[0].columnas).toEqual([{ variable: "Unidad", categorias: 412 }]);
    expect(estado.cortes[0].filas[0].pctCompletas).toBeNull();
    expect(estado.cortes[0].agrupadas).toBe(241);
    expect(estado.cortes[1].aviso).toMatch(/ya no está/);
    expect(estado.cortes[0].rotulo).toBe("Unidad");
    expect(estado.cortes[1].total).toBeNull();
    expect(estado.avisos).toEqual([]);
    expect(estado.cortes[0].conMeta).toBe(false);
    expect(estado.cortes[0].filas[0].meta).toBeNull();
  });

  it("lee la meta, lo que falta y el % de la meta del corte con cuota", () => {
    const estado = normalizarSegmentosEstado({
      preparando: false,
      publicos: [],
      cortes: {
        id: "seg-d", actor: "Docentes", variable: "Departamento académico",
        filas: [{ segmento: "Derecho", marco: 497, completas: 36, parciales: 0, sin_respuesta: 461, pct_completas: 0.0724, agrupa: 1, meta: 67, faltan: 31, pct_meta: 0.5373 }],
        total: { marco: 2599, completas: 355, parciales: 0, sin_respuesta: 2244, pct_completas: 0.1366, meta: 358, faltan: 61, pct_meta: 0.9916 },
      },
    });
    const corte = estado.cortes[0];
    expect(corte.conMeta).toBe(true);
    expect(corte.filas[0]).toMatchObject({ meta: 67, faltan: 31, pctMeta: 0.5373 });
    expect(corte.total).toMatchObject({ meta: 358, faltan: 61, pctMeta: 0.9916 });
  });
});
