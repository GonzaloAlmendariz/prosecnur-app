/**
 * Ficha de un estudio con muchas bases (el cierre de un recorrido multiactor de nueve públicos): con más de tres, cada
 * dato de base va en líneas, los casos abren con el total y el campo es un solo periodo. Con dos o tres, la tabla de una
 * columna por base sigue igual.
 */
import { describe, expect, it } from "vitest";
import { normalizarResultado } from "../modelo/normalizar";
import type { FichaDelEstudio } from "../modelo/tipos";
import { fichaPorBase, filasConBasesEnLineas, textoDeLinea } from "./filasDeLaFicha";

const base = (codigo: string, rotulo: string, casos: number, campo: { inicio: string; fin: string } | null = null) => ({
  casos, base: codigo, base_datos: codigo, rotulo_base: rotulo, ponderado: false,
  ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null },
  tipo: "acreditacion", campo, universo: null, n_programado: null, margen_diseno: null, margen_logrado: null, confianza: null,
  minimo_casos: { suprimir: 5, insuficiente: 30 }, faltan: [], deducidos: [],
});

const ficha = (bases: ReturnType<typeof base>[]): FichaDelEstudio => {
  const r = normalizarResultado({ medida: "ficha", variables: [], cruce: null, corte: [], ponderado: false, escala: "ficha", orden_filas: "consulta", proporciones_suman_uno: null, base: 1, avisos: [], celdas: [], ficha: { ...bases[0], bases } });
  if (!r?.ficha) throw new Error("sin ficha");
  return r.ficha;
};

const NUEVE = [
  base("Docentes", "Docentes", 836, { inicio: "2026-10-27", fin: "2026-12-01" }),
  base("Docentes_CENTRUM", "Docentes CENTRUM", 24, { inicio: "2026-11-02", fin: "2026-12-13" }),
  base("Estudiantes_de_pregrado", "Estudiantes de pregrado", 5435),
  base("Estudiantes_de_posgrado", "Estudiantes de posgrado", 561),
  base("Estudiantes_de_posgrado_CENTRUM", "Estudiantes de posgrado CENTRUM", 358),
  base("Administrativos", "Administrativos", 1016),
  base("Egresados_de_pregrado", "Egresados de pregrado", 1207),
  base("Egresados_de_posgrado", "Egresados de posgrado", 225),
  base("Egresados_de_posgrado_CENTRUM", "Egresados de posgrado CENTRUM", 72),
];

const sp = (t: string) => t.replace(/\s/g, " ");

describe("ficha con muchas bases", () => {
  it("con nueve bases: casos con el total y uno por público, un solo periodo, la ponderación una vez", () => {
    const f = ficha(NUEVE);
    expect(fichaPorBase(f)).toBeNull();
    const filas = filasConBasesEnLineas(f);
    expect(filas).not.toBeNull();
    const casos = filas?.find((x) => x.pieza === "casos");
    expect(casos?.lineas.map((l) => sp(textoDeLinea(l)))).toEqual([
      "9,734 casos",
      "836 (Docentes)",
      "24 (Docentes CENTRUM)",
      "5,435 (Estudiantes de pregrado)",
      "561 (Estudiantes de posgrado)",
      "358 (Estudiantes de posgrado CENTRUM)",
      "1,016 (Administrativos)",
      "1,207 (Egresados de pregrado)",
      "225 (Egresados de posgrado)",
      "72 (Egresados de posgrado CENTRUM)",
    ]);
    expect(filas?.find((x) => x.pieza === "campo")?.lineas.map(textoDeLinea)).toEqual(["Del 27 de octubre de 2026 al 13 de diciembre de 2026"]);
    expect(filas?.find((x) => x.pieza === "ponderacion")?.lineas.map(textoDeLinea)).toEqual(["Sin ponderar"]);
    expect(filas?.find((x) => x.pieza === "tipo")?.lineas.map(textoDeLinea)).toEqual(["Multiactor"]);
  });

  it("con bases del mismo tamaño los casos no se juntan en uno: total y una línea por base", () => {
    const f = ficha([base("A", "A", 100), base("B", "B", 100), base("C", "C", 100), base("D", "D", 100)]);
    const casos = filasConBasesEnLineas(f)?.find((x) => x.pieza === "casos");
    expect(casos?.lineas.map((l) => sp(textoDeLinea(l)))).toEqual(["400 casos", "100 (A)", "100 (B)", "100 (C)", "100 (D)"]);
  });

  it("con dos o tres bases sigue la tabla de una columna por base", () => {
    const dos = ficha(NUEVE.slice(0, 2));
    expect(filasConBasesEnLineas(dos)).toBeNull();
    expect(fichaPorBase(dos)?.bases.map((b) => b.rotulo)).toEqual(["Docentes", "Docentes CENTRUM"]);
    expect(fichaPorBase(ficha(NUEVE.slice(0, 3)))?.bases).toHaveLength(3);
    expect(fichaPorBase(ficha(NUEVE.slice(0, 4)))).toBeNull();
  });
});
