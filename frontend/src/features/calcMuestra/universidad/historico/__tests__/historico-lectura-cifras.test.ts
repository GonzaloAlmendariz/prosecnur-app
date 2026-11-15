/**
 * Campos de la lectura del estudio y de la meta por facultad (rondas 5 a 7 del
 * motor): opcionales, sin cerrar en falso, NA o null como vacío y nunca cero.
 * La pantalla todavía no los muestra.
 */
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { historicoCrudo } from "./historicoFixture";

function crudo() {
  const c = historicoCrudo();
  const [a, b] = c.estudios as Array<Record<string, unknown>>;
  Object.assign(a!, {
    meta: 2050, meta_origen: "cuotas_parcial", logrado: 1431, logrado_origen: "cadena_efectividad",
    diferencia_meta: -619, cumplimiento: 1431 / 2050, aulas_sin_observar: 3,
    lectura_bases: { nivel: "estudio", meta: "Suma de cuotas de la hoja cuotas", logrado: "Encuestas efectivas del estudio" },
  });
  Object.assign(b!, { meta: "NA", meta_origen: "sin_dato", logrado: null, sobremuestra: 12, cumplimiento: "NA" });
  const ef = c.efectividad_por_facultad as Record<string, unknown>;
  const celdas = (ef.facultades as Array<Record<string, unknown>>)[0]!.por_estudio as Array<Record<string, unknown>>;
  Object.assign(celdas[0]!, { meta: 400, meta_logradas: 372, meta_k: 18, meta_motivo: null });
  Object.assign(celdas[1]!, { meta: "NA", meta_motivo: "sin_cuota" });
  return c;
}

describe("lectura del estudio", () => {
  it("lee los campos nuevos", () => {
    const h = normalizeCalcMuestraHistorico(crudo())!;
    expect(h.estudios[0]!.lectura).toEqual({
      meta: 2050, meta_origen: "cuotas_parcial", logrado: 1431, logrado_origen: "cadena_efectividad",
      diferencia_meta: -619, cumplimiento: 1431 / 2050, sobremuestra_planificada: null,
      aulas_sin_observar: 3, lectura_incompleta: null,
      bases: { nivel: "estudio", meta: "Suma de cuotas de la hoja cuotas", logrado: "Encuestas efectivas del estudio" },
    });
  });

  it("NA y null quedan vacíos; el alias sobremuestra ya no se lee como diferencia", () => {
    const l = normalizeCalcMuestraHistorico(crudo())!.estudios[1]!.lectura;
    expect(l).toMatchObject({ meta: null, meta_origen: "sin_dato", logrado: null, cumplimiento: null, diferencia_meta: null, bases: null });
  });

  it("lectura_incompleta es tri-estado y la sobremuestra planificada se lee aparte", () => {
    const c = crudo();
    const [a, b] = c.estudios as Array<Record<string, unknown>>;
    Object.assign(a!, { lectura_incompleta: true, sobremuestra_planificada: 2358 });
    Object.assign(b!, { lectura_incompleta: null });
    const h = normalizeCalcMuestraHistorico(c)!;
    expect(h.estudios[0]!.lectura).toMatchObject({ lectura_incompleta: true, sobremuestra_planificada: 2358 });
    expect(h.estudios[1]!.lectura.lectura_incompleta).toBeNull();
  });

  it("un origen desconocido no invalida el estudio", () => {
    const c = crudo();
    Object.assign((c.estudios as Array<Record<string, unknown>>)[0]!, { meta_origen: "otro" });
    const h = normalizeCalcMuestraHistorico(c);
    expect(h).not.toBeNull();
    expect(h!.estudios[0]!.lectura.meta_origen).toBeNull();
  });

  it("sin ninguno de los campos todo es null", () => {
    expect(normalizeCalcMuestraHistorico(historicoCrudo())!.estudios[0]!.lectura).toEqual({
      meta: null, meta_origen: null, logrado: null, logrado_origen: null,
      diferencia_meta: null, cumplimiento: null, sobremuestra_planificada: null,
      aulas_sin_observar: null, lectura_incompleta: null, bases: null,
    });
  });
});

describe("meta por facultad", () => {
  it("lee meta, logradas, k y motivo; NA es vacío", () => {
    const celdas = normalizeCalcMuestraHistorico(crudo())!.efectividad_por_facultad!.facultades[0]!.por_estudio;
    expect(celdas[0]).toMatchObject({ meta: 400, meta_logradas: 372, meta_k: 18, meta_motivo: null });
    expect(celdas[1]).toMatchObject({ meta: null, meta_logradas: null, meta_k: null, meta_motivo: "sin_cuota" });
  });
});
