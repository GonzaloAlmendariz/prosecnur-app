/**
 * Rondas de supervisión (T9): la línea de motivos de la selección dirigida, el
 * error en palabras y la lectura de los bloques y de la API.
 */
import { describe, expect, it } from "vitest";
import { ApiError } from "../../../../../api/core";
import {
  normalizarMarcadosDeSupervision,
  normalizarPreviaDeRonda,
  normalizarRondasDeSupervision,
} from "../../../../../api/monitoreoTelefonico";
import type { MonitoreoAcreditacionReports, MonitoreoSource } from "../../../../../api/client";
import {
  baseDeSupervision,
  casosDeRondaApi,
  avisosDeSupervision,
  claveDeCodigo,
  efectivasSinRonda,
  haySospechososPendientes,
  hojaDeSupervision,
  lineaDeMotivos,
  notaDeMarcadosConSospecha,
  mensajeDeError,
  repartoDeRondaApi,
  rondasDesdeApi,
  rondasDesdeBloques,
  textoHojaSinResultados,
} from "./rondasModel";

function reportes(bloques: Record<string, Array<Record<string, unknown>>>): MonitoreoAcreditacionReports {
  return {
    schema: "test", generated_at: "2026-10-24T10:00:00", reference_tabs: [],
    sheets: [{ id: "monitoreo_telefonico", title: "Telefónico", blocks: Object.entries(bloques).map(([id, rows]) => ({ id, title: id, columns: [], rows })) }],
  } as unknown as MonitoreoAcreditacionReports;
}

describe("lineaDeMotivos", () => {
  it("dice cuántos entran por sospecha, con los tres motivos, y cuántos al azar", () => {
    expect(lineaDeMotivos({ corta: 5, efectiva_sin_envio: 4, marcado: 3, sospecha: 0, aleatorio: 30 })).toBe(
      "12 por sospecha (5 cortas, 4 sin envío, 3 marcados) y 30 al azar",
    );
    expect(lineaDeMotivos({ corta: 1, efectiva_sin_envio: 0, marcado: 1, sospecha: 0, aleatorio: 1 })).toBe(
      "2 por sospecha (1 corta, 0 sin envío, 1 marcado) y 1 al azar",
    );
    expect(lineaDeMotivos({ corta: 0, efectiva_sin_envio: 0, marcado: 0, sospecha: 0, aleatorio: 12 })).toBe(
      "Ninguno por sospecha (0 cortas, 0 sin envío, 0 marcados) y 12 al azar",
    );
    // Un sospechoso que perdió su motivo cuenta como sospecha y se nombra aparte.
    expect(lineaDeMotivos({ corta: 1, efectiva_sin_envio: 0, marcado: 0, sospecha: 2, aleatorio: 3 })).toBe(
      "3 por sospecha (1 corta, 0 sin envío, 0 marcados, 2 sin motivo registrado) y 3 al azar",
    );
  });

  it("los marcados que ya eran sospechosos se anotan sin contarlos dos veces", () => {
    const conteo = { corta: 29, efectiva_sin_envio: 9, marcado: 0, sospecha: 0, aleatorio: 2 };
    expect(lineaDeMotivos(conteo, "dirigida", 2)).toBe(
      "38 por sospecha (29 cortas, 9 sin envío, 0 marcados sin otro motivo) y 2 al azar",
    );
    expect(notaDeMarcadosConSospecha(0, 3)).toBe("");
    expect(notaDeMarcadosConSospecha(1, 1)).toBe("El caso marcado ya está entre los sospechosos y se cuenta una sola vez.");
    expect(notaDeMarcadosConSospecha(1, 3)).toBe("1 de los 3 marcados ya está entre los sospechosos y se cuenta una sola vez.");
    expect(notaDeMarcadosConSospecha(2, 2)).toBe("Los 2 marcados ya están entre los sospechosos y se cuentan una sola vez.");
    expect(notaDeMarcadosConSospecha(2, 5)).toBe("2 de los 5 marcados ya están entre los sospechosos y se cuentan una sola vez.");
  });

  it("una ronda anterior a la selección dirigida no dice que buscó sospechosos", () => {
    expect(lineaDeMotivos({ corta: 0, efectiva_sin_envio: 0, marcado: 0, sospecha: 0, aleatorio: 23 }, "sorteo")).toBe("23 al azar");
    expect(lineaDeMotivos({ corta: 0, efectiva_sin_envio: 0, marcado: 2, sospecha: 0, aleatorio: 4 }, "sorteo")).toBe("4 al azar y 2 agregados por el analista");
  });
});

describe("normalizadores de la supervisión dirigida", () => {
  it("la vista previa tolera escalares en vector, faltantes y basura", () => {
    const previa = normalizarPreviaDeRonda({
      numero: [2], porcentaje: 30, universo: 40, tamano: 12, casos: 14,
      por_motivo: { corta: 3, efectiva_sin_envio: [2], marcado: "1" }, marcados_con_sospecha: [2],
      reparto: [{ Enumerador: "Ana", Efectivas: 20, Casos: 4, "Mínimo": "TRUE" }, "basura"],
      avisos: ["Tope de filas", null],
    });
    expect(previa).toEqual({
      numero: 2, porcentaje: 30, universo: 40, tamano: 12, casos: 14,
      porMotivo: { corta: 3, efectiva_sin_envio: 2, marcado: 1, sospecha: 0, aleatorio: 0 },
      marcadosConSospecha: 2,
      reparto: [{ enumerador: "Ana", efectivas: 20, casos: 4, minimo: true }],
      avisos: ["Tope de filas"],
    });
    expect(normalizarPreviaDeRonda({})).toBeNull();
    expect(normalizarPreviaDeRonda(null)).toBeNull();
  });

  it("los marcados descartan entradas sin código", () => {
    expect(normalizarMarcadosDeSupervision([
      { codigo: ["TEL-1"], nota: "Duración rara", marcado_en: "2026-11-17T10:00:00Z" },
      { codigo: "", nota: "x" },
      "basura",
    ])).toEqual([{ codigo: "TEL-1", nota: "Duración rara", marcadoEn: "2026-11-17T10:00:00Z" }]);
    expect(normalizarMarcadosDeSupervision({})).toEqual([]);
  });

  it("el código se compara en clave, como el motor", () => {
    expect(claveDeCodigo("DSC-001")).toBe(claveDeCodigo("dsc 001"));
    expect(claveDeCodigo("Peña-1")).toBe("pena1");
  });
});

describe("mensajeDeError", () => {
  it("devuelve la frase del motor sin la clave del final", () => {
    const error = new ApiError("E_MONITOREO_SUPERVISION_PUBLICADA", 'La Ronda 2 ya se publicó en "Ronda 2".');
    expect(mensajeDeError(error)).toBe('La Ronda 2 ya se publicó en "Ronda 2".');
  });

  it("si sólo llegó la clave, la traduce; nunca la muestra cruda", () => {
    expect(mensajeDeError(new ApiError("E_MONITOREO_SUPERVISION_SIN_NUEVAS", ""))).toBe("No hay efectivas nuevas desde la última ronda.");
    expect(mensajeDeError(new Error("E_MONITOREO_SUPERVISION_HOJA"))).toMatch(/hoja de supervisión/);
    expect(mensajeDeError(new Error("E_ALGO_DESCONOCIDO"))).toBe("No se pudo completar la acción.");
  });
});

describe("lecturas", () => {
  const R = reportes({
    supervision_rondas: [
      { Ronda: 2, Guardada: "Sí", "Generada el": "2026-10-23T09:00:00", Semilla: 7, Porcentaje: 20, Universo: 10, Corte: "c2", Sorteados: 2, Agregados: 1, Casos: 3, "Publicada en": "Ronda 2", "Publicada el": "2026-10-23", Lectura: "pestana_borrada", "Leída el": "2026-10-24T08:00:00" },
      { Ronda: 1, Guardada: "No", Porcentaje: "", Universo: 24, Casos: 5 },
    ],
    supervision_base: [
      { CodPulso: "P1", proGres: "CGU1", Enumerador: "Ana", Ronda: 1, Disponible: false },
      { CodPulso: "P2", proGres: "", Enumerador: "", Ronda: "", Disponible: true },
      { CodPulso: "", Enumerador: "Beto" },
    ],
    supervision_resumen: [{ Indicador: "Efectivas sin ronda", Valor: 4 }, { Indicador: "Cortas sin ronda", Valor: 0 }],
    supervision_avisos: [{ Ronda: 2, Aviso: 'La Ronda 2 se publicó en "Ronda 2", pero esa pestaña ya no está.' }],
  });

  it("las rondas salen ordenadas, con estado y sin porcentaje la heredada", () => {
    const rondas = rondasDesdeBloques(R);
    expect(rondas.map((r) => [r.numero, r.guardada, r.porcentaje, r.publicadaEn])).toEqual([[1, false, null, ""], [2, true, 20, "Ronda 2"]]);
    expect(rondas[1].semilla).toBe(7);
    // Un corte anterior a las columnas de motivo: lo sorteado es el azar y lo agregado, lo marcado.
    expect(rondas[1].seleccion).toBe("sorteo");
    expect(rondas[1].porMotivo).toEqual({ corta: 0, efectiva_sin_envio: 0, marcado: 1, sospecha: 0, aleatorio: 2 });
    expect([rondas[1].lectura, rondas[0].lectura]).toEqual(["pestana_borrada", ""]);
    expect(avisosDeSupervision(R)).toEqual([{ ronda: 2, aviso: 'La Ronda 2 se publicó en "Ronda 2", pero esa pestaña ya no está.' }]);
    expect(avisosDeSupervision(reportes({}))).toEqual([]);
  });

  it("la base marca qué ronda eligió cada caso y descarta filas sin código", () => {
    expect(baseDeSupervision(R)).toEqual([
      { codigo: "P1", progres: "CGU1", enumerador: "Ana", categoria: "", fechaKobo: "", responseId: "", ronda: 1 },
      { codigo: "P2", progres: "", enumerador: "Sin enumerador", categoria: "", fechaKobo: "", responseId: "", ronda: null },
    ]);
    expect(efectivasSinRonda(R)).toBe(4);
    expect(efectivasSinRonda(reportes({}))).toBeNull();
  });

  it("hay sospechosos pendientes si quedan cortas o sin envío sin ronda, o marcados", () => {
    expect(haySospechososPendientes(R, 0)).toBe(false);
    expect(haySospechososPendientes(R, 1)).toBe(true);
    expect(haySospechososPendientes(reportes({ supervision_resumen: [{ Indicador: "Cortas sin ronda", Valor: "3" }] }), 0)).toBe(true);
    const sinEnvio = (ronda: unknown) => reportes({
      discrepancias_telefonicas: [{ Sentido: "hoja_sin_kobo", CodPulso: "DSC-001" }, { Sentido: "kobo_sin_hoja", CodPulso: "DSC-002" }],
      supervision_casos: [{ CodPulso: "DSC001", Ronda: ronda }],
    });
    expect(haySospechososPendientes(sinEnvio(""), 0)).toBe(true);
    // Ya salió en una ronda (cruzado en clave): no está pendiente.
    expect(haySospechososPendientes(sinEnvio(1), 0)).toBe(false);
  });

  it("la API se normaliza y se lee con la forma de los bloques", () => {
    const api = normalizarRondasDeSupervision([
      { numero: 3, generada_el: "2026-10-24", semilla: "11", porcentaje: 10, universo: 8, corte: "c3",
        seleccion: ["dirigida"], por_motivo: { corta: 0, efectiva_sin_envio: 0, marcado: 1, aleatorio: 1 },
        casos: [
          { N: 1, CodPulso: "P8", Enumerador: "Beto", Origen: "analista", motivo_seleccion: "marcado", motivos: ["marcado"] },
          { N: 2, CodPulso: "P9", Enumerador: "Ana", Origen: "sorteo", motivo_seleccion: "aleatorio", motivos: "aleatorio" },
        ],
        reparto: [{ Enumerador: "Ana", Efectivas: 5, Casos: 1, "Mínimo": false }, { Enumerador: "Beto", Efectivas: 3, Casos: 1, "Mínimo": true }],
        publicada: {}, resultados: { estado: ["leida"], leido_el: "2026-10-24T09:00:00", pestana: "Ronda 3", filas: [] } },
      { numero: "NA" },
      "basura",
    ]);
    expect(api).toHaveLength(1);
    expect(api[0].publicada).toBeNull();
    expect(rondasDesdeApi(api)[0]).toMatchObject({ numero: 3, guardada: true, semilla: 11, sorteados: 1, agregados: 1, casos: 2, lectura: "leida", seleccion: "dirigida" });
    expect(rondasDesdeApi(api)[0].porMotivo).toEqual({ corta: 0, efectiva_sin_envio: 0, marcado: 1, sospecha: 0, aleatorio: 1 });
    expect(casosDeRondaApi(api[0]).map((c) => [c.codigo, c.origen, c.ronda, c.motivo, c.motivos])).toEqual([
      ["P8", "analista", 3, "marcado", ["marcado"]],
      ["P9", "sorteo", 3, "aleatorio", ["aleatorio"]],
    ]);
    expect(repartoDeRondaApi(api[0]).map((f) => f.minimo)).toEqual([false, true]);
  });

  it("la hoja de supervisión es la fuente activa con ese rol", () => {
    const fuentes = [
      { id: "a", enabled: true, role: "barrido" },
      { id: "b", enabled: false, role: "supervision" },
      { id: "c", enabled: true, role: "supervision" },
    ] as unknown as MonitoreoSource[];
    expect(hojaDeSupervision(fuentes)?.id).toBe("c");
    expect(hojaDeSupervision([])).toBeNull();
  });
});

describe("textoHojaSinResultados", () => {
  it("con la hoja conectada y vacía dice qué falta según la ronda, nunca que no hay hoja", () => {
    expect(textoHojaSinResultados(null)).toContain("Guarda la ronda y publícala");
    expect(textoHojaSinResultados({ guardada: false, publicadaEn: "" })).toContain("Guarda la ronda y publícala");
    expect(textoHojaSinResultados({ guardada: true, publicadaEn: "" })).toContain("Publica la ronda");
    expect(textoHojaSinResultados({ guardada: true, publicadaEn: "2026-11-19T17:00:00Z" })).toContain("Ronda publicada");
    for (const ronda of [null, { guardada: true, publicadaEn: "" }]) expect(textoHojaSinResultados(ronda)).not.toContain("Sin hoja");
  });
});
