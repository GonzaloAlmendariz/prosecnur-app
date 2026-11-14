import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico, type CalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import type { CalcMuestraReferenciaAsistencia } from "../../../../../api/calcMuestra";
import {
  ROTULO_MODO,
  advertenciasVisibles,
  anioDeReferencia,
  eleccionCon,
  estudiosPorAnio,
  fuenteDelRendimiento,
  rangoAnios,
  rendimientoDelPromedio,
  rendimientoVigentePorFacultad,
  textoAjuste,
  textoQuitarBloqueado,
  textoRendimientoVigente,
} from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";

function historico(mutar?: (c: Record<string, unknown>) => void): CalcMuestraHistorico {
  const c = historicoCrudo();
  mutar?.(c);
  const h = normalizeCalcMuestraHistorico(c);
  if (!h) throw new Error("fixture inválida");
  return h;
}

const conModo = (modo: string) => historico((c) => { c.efectividad_modo = modo; });
const refConPeriodo = (periodo: string) =>
  ({ estudio: { id: "x", label: "x", periodo, fuente: "" } }) as unknown as CalcMuestraReferenciaAsistencia;

describe("rótulos del ADR 0146", () => {
  it("el control nombra el rendimiento, no la efectividad", () => {
    expect(Object.values(ROTULO_MODO)).toEqual([
      "La del estudio de referencia",
      "Promedio de los estudios",
      "Elegir por facultad",
    ]);
  });

  it("el rendimiento vigente se rotula según el modo", () => {
    expect(textoRendimientoVigente(conModo("referencia"))).toBe("La del estudio de referencia: Opinión estudiantil (2025)");
    expect(textoRendimientoVigente(conModo("promedio"))).toBe("Promedio de los estudios (1 estudio)");
    expect(textoRendimientoVigente(conModo("por_facultad"))).toContain("Elegido por facultad");
    expect(textoRendimientoVigente(null)).toBeNull();
  });

  it("el ajuste por facultad va sin %, y sin ajuste dice por qué queda en 1", () => {
    const h = historico();
    expect(textoAjuste(h.efectividad_por_facultad!.facultades[0]!.usa, 12)).toBe("1.04");
    expect(textoAjuste({ ...h.efectividad_por_facultad!.facultades[0]!.usa, aplicado: false, motivo: "k_insuficiente", k: 8 }, 12))
      .toBe("1, con 8 aulas de 12");
    expect(textoAjuste({ ...h.efectividad_por_facultad!.facultades[0]!.usa, aplicado: false, motivo: "fuera_de_rango" }, 12))
      .toBe("1, fuera de rango");
  });
});

describe("cifras del panel", () => {
  it("el promedio es razón de sumas de los estudios con el mismo denominador", () => {
    expect(rendimientoDelPromedio(historico())).toMatchObject({ tasa: 0.5, efectivas: 1000, elegibles: 2000, estudios: 2 });
    const otroDen = historico((c) => {
      (c.estudios as Array<Record<string, unknown>>)[1]!.denominador = "matriculados";
    });
    expect(rendimientoDelPromedio(otroDen)).toMatchObject({ tasa: 0.6, estudios: 1 });
  });

  it("años: rango, uno solo o ninguno", () => {
    expect(rangoAnios([{ anio: 2025 }, { anio: 2023 }, { anio: 2024 }])).toBe("2023 a 2025");
    expect(rangoAnios([{ anio: 2025 }, { anio: null }])).toBe("2025");
    expect(rangoAnios([{ anio: null }])).toBeNull();
  });

  it("las columnas van del más reciente al más antiguo y los sin año al final", () => {
    const h = historico((c) => {
      (c.estudios as Array<Record<string, unknown>>)[0]!.anio = null;
    });
    expect(estudiosPorAnio(h).map((e) => e.id)).toEqual(["estudio-b", "estudio-a"]);
  });
});

describe("año del estudio de referencia (defecto 4)", () => {
  it("sale del histórico, o del periodo de la copia, y nunca se inventa", () => {
    expect(anioDeReferencia(historico(), null)).toBe(2025);
    expect(anioDeReferencia(null, refConPeriodo("Semestre 2024-II"))).toBe(2024);
    expect(anioDeReferencia(null, refConPeriodo(""))).toBeNull();
    expect(anioDeReferencia(null, null)).toBeNull();
    const sinAnio = historico((c) => { (c.estudios as Array<Record<string, unknown>>)[0]!.anio = null; });
    expect(anioDeReferencia(sinAnio, null)).toBeNull();
  });

  it("la frase de la fuente sigue el modo", () => {
    expect(fuenteDelRendimiento(historico(), null)).toBe("en 2025");
    expect(fuenteDelRendimiento(null, null)).toBe("en el estudio de referencia");
    expect(fuenteDelRendimiento(conModo("promedio"), null)).toBe("en el promedio de los estudios anteriores");
  });
});

describe("quitar un estudio en uso (409)", () => {
  it("explica la causa cuando es la referencia", () => {
    expect(textoQuitarBloqueado({ motivo: "referencia" }, historico()))
      .toBe("No se puede quitar: es el estudio de referencia. Marca otro estudio como referencia y vuelve a intentarlo.");
  });

  it("nombra las facultades que lo usan, con su rótulo y concordancia", () => {
    expect(textoQuitarBloqueado({ motivo: "elegido_por_facultad", facultades: ["derecho"] }, historico()))
      .toBe("No se puede quitar: el cálculo usa este estudio en Derecho. Elige otro estudio para esa facultad y vuelve a intentarlo.");
    expect(textoQuitarBloqueado({ motivo: ["elegido_por_facultad"], facultades: ["derecho", "ciencias_e_ingenieria"] }, historico()))
      .toBe("No se puede quitar: el cálculo usa este estudio en Derecho y Ciencias e Ingeniería. Elige otro estudio para esas facultades y vuelve a intentarlo.");
  });
});

describe("tasa vigente por facultad", () => {
  it("solo publica las facultades con ajuste aplicado, con la cifra del motor", () => {
    const h = historico((c) => {
      const ef = c.efectividad_por_facultad as Record<string, unknown>;
      const usa = ((ef.facultades as Array<Record<string, unknown>>)[1]!.usa as Record<string, unknown>);
      usa.aplicado = false;
      usa.motivo = "k_insuficiente";
    });
    const m = rendimientoVigentePorFacultad(h);
    expect(m.get("ciencias_e_ingenieria")).toEqual({ tasa: 0.62, k: 18 });
    expect(m.has("derecho")).toBe(false);
  });

  it("elegir por facultad conserva las demás elecciones", () => {
    const h = historico((c) => {
      c.efectividad_modo = "por_facultad";
      c.eleccion_por_facultad = [{ facultad_clave: "derecho", facultad: "Derecho", estudio_id: "estudio-b" }];
    });
    expect(eleccionCon(h, "ciencias_e_ingenieria", "estudio-b")).toEqual([
      { facultad_clave: "derecho", estudio_id: "estudio-b" },
      { facultad_clave: "ciencias_e_ingenieria", estudio_id: "estudio-b" },
    ]);
    expect(eleccionCon(h, "derecho", "estudio-a")).toEqual([{ facultad_clave: "derecho", estudio_id: "estudio-a" }]);
  });

  it("los avisos listados son los que cambian una cifra", () => {
    const avisos = advertenciasVisibles(historico());
    expect(avisos.map((a) => a.texto)).toEqual([
      "Derecho: Con 8 aulas aplicadas el ajuste por facultad queda en 1 (hacen falta 12).",
    ]);
  });
});
