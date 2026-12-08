import { describe, expect, it } from "vitest";
import type { MonitoreoAcreditacionReports } from "../../../../../api/client";
import { construirRespuestas, cortasPorOperador, duenoDeLasCortas, duracionLegible, filtrarEnvios, mermaDeRepetidos, rotuloDeRepetidas } from "./respuestasModel";
import { chipsDeCabecera } from "../navegacion/barraTelefonica";

function reportes(bloques: Record<string, Array<Record<string, unknown>>>): MonitoreoAcreditacionReports {
  return {
    schema: "test",
    generated_at: "",
    reference_tabs: [],
    sheets: [{
      id: "monitoreo_telefonico",
      title: "Telefónico",
      blocks: Object.entries(bloques).map(([id, rows]) => ({ id, title: id, columns: [], rows })),
    }],
  } as unknown as MonitoreoAcreditacionReports;
}

const envio = (codigo: string, segundos: number, fecha = "2026-07-01") => ({
  CodPulso: codigo, "Fecha Kobo": fecha, "Duración segundos": segundos, Clasificación: "Normal (5+ min)", "Response ID": `${codigo}-${segundos}`,
});

describe("Control › Respuestas del telefónico", () => {
  const modelo = construirRespuestas({
    reports: reportes({
      control_tiempo_kobo: [
        envio("PDM1371", 365_100), // 101 h 25: hoy se rotula «Normal (5+ min)»
        envio("PDM1429", 960),
        envio("PDM1429", 1020),
        envio("1231", 1680),
        envio("PDM1640", 200),
      ],
      comparacion_codpulso: [
        { CodPulso: "PDM1371", Sede: "SJL", "Estado telefónico": "No barrido", Responsable: "Op-01" },
        { CodPulso: "PDM1429", Sede: "Pueblo Libre (PL)", "Estado telefónico": "Efectivo", Responsable: "Op-02" },
        { CodPulso: "PDM1640", Sede: "Cercado de Lima", "Estado telefónico": "Efectivo", Responsable: "Op-03" },
      ],
    }),
    segmento: "Sede",
  });

  it("marca menos de 5 min, repetidas y las que no cruzan; una larga no se marca", () => {
    const marcas = Object.fromEntries(modelo.envios.map((e) => [`${e.codigo}-${e.segundos}`, e.marcas]));
    // 101 h: larga, pero no es un problema (Gonzalo: el control revisa las cortas).
    expect(marcas["PDM1371-365100"]).toEqual([]);
    expect(modelo.largas).toBe(1);
    expect(marcas["PDM1429-960"]).toEqual(["repetida"]);
    expect(marcas["1231-1680"]).toEqual(["no-cruza"]);
    expect(modelo.envios.find((e) => e.codigo === "PDM1371")?.llave).toBe("exacta");
    expect(marcas["PDM1640-200"]).toEqual(["corta"]);
    expect(modelo.porRevisar).toBe(4);
    expect([modelo.unicas, modelo.repetidos]).toEqual([4, 1]);
  });

  it("el chip y la cadena nombran cada uno la unidad que cuentan", () => {
    // PDM1429 llega dos veces: el chip filtra los 2 envíos marcados, la cadena descuenta 1.
    expect(modelo.casosRepetidos).toBe(1);
    expect(modelo.conteos.repetida).toBe(2);
    expect(rotuloDeRepetidas(modelo)).toBe("Repetidas: 1 caso, 2 envíos");
    expect(mermaDeRepetidos(modelo)).toBe("1 envío repetido de 1 caso");
    expect(mermaDeRepetidos({ repetidos: 0, casosRepetidos: 0 })).toBeUndefined();
  });

  it("reparte la duración en tramos y resalta sólo el de menos de 5 min", () => {
    expect(modelo.tramos.map((t) => t.casos)).toEqual([1, 0, 0, 2, 1, 0, 0, 1]);
    expect(modelo.tramos[0].corto).toBe(true);
    expect(modelo.tramos.filter((t) => t.corto)).toHaveLength(1);
    expect(modelo.mediana).toBe(1020);
  });

  it("trae lo que dice la hoja de cada efectiva y filtra por marca", () => {
    expect(modelo.envios.find((e) => e.codigo === "PDM1640")).toMatchObject({ categoria: "Cercado de Lima", hojaDice: "Efectivo", cruza: true });
    expect(filtrarEnvios(modelo.envios, "repetida", "").map((e) => e.codigo)).toEqual(["PDM1429", "PDM1429"]);
    expect(filtrarEnvios(modelo.envios, "todas", "1371")).toHaveLength(1);
    // En «Todas» lo que no cruzó tal cual va primero.
    expect(filtrarEnvios(modelo.envios, "todas", "")[0].llave).not.toBe("exacta");
  });

  it("escribe la duración sin abreviaturas raras", () => {
    expect(duracionLegible(1770)).toBe("30 min");
    expect(duracionLegible(8520)).toBe("2 h 22");
  });

  it("cruza por los dígitos sólo cuando señalan un único caso", () => {
    const otro = construirRespuestas({
      reports: reportes({
        control_tiempo_kobo: [envio("1231", 900), envio("0019", 900)],
        comparacion_codpulso: [{ CodPulso: "PDM1231" }, { CodPulso: "MVH0019" }, { CodPulso: "MVV0019" }],
      }),
      segmento: "Sede",
    });
    expect(otro.envios.map((e) => e.llave)).toEqual(["normalizada", "no-cruza"]);
  });

  it("una fila que el motor agrega como fuera de base no es un caso de la hoja", () => {
    // El motor suma a `comparacion_codpulso` las efectivas sin caso, con Estado
    // «Fuera de base»: si contaran como hoja, cruzarían «exacta» consigo mismas.
    const fuera = construirRespuestas({
      reports: reportes({
        control_tiempo_kobo: [envio("TEL3001", 900), envio("TEL3006", 900), envio("3569", 900)],
        comparacion_codpulso: [
          { CodPulso: "TEL3001", "Estado telefónico": "Efectivo" },
          { CodPulso: "TEL3006", "Estado telefónico": "Fuera de base", "Avance telefónico": "Sin registro en barrido" },
          { CodPulso: "TEL3569", "Estado telefónico": "Fuera de base", "Avance telefónico": "Sin registro en barrido" },
        ],
      }),
      segmento: "Sede",
    });
    expect(fuera.envios.map((e) => e.llave)).toEqual(["exacta", "no-cruza", "no-cruza"]);
    expect(fuera.envios.map((e) => e.cruza)).toEqual([true, false, false]);
    expect(fuera.conteos["no-cruza"]).toBe(2);
  });

  it("no dibuja clases vacías al final del histograma; la de menos de 5 min queda siempre", () => {
    const sinLargas = construirRespuestas({
      reports: reportes({ control_tiempo_kobo: [envio("A1", 400), envio("A2", 1000), envio("A3", 1500)], comparacion_codpulso: [] }),
      segmento: "Sede",
    });
    // «< 5 min» es el tramo que se controla: su cero se ve. Las del medio vacías se conservan.
    expect(sinLargas.tramos.map((t) => t.etiqueta)).toEqual(["< 5 min", "5–10", "10–15", "15–20", "20–30"]);
    expect(sinLargas.tramos.map((t) => t.casos)).toEqual([0, 1, 0, 1, 1]);
  });
});

describe("Control › Respuestas: las cortas tienen dueño (QA 2026-11-17)", () => {
  const corta = (codigo: string, operador: string, segundos = 200) => ({ CodPulso: codigo, "Responsable plataforma": operador, "Duración segundos": segundos });
  const equivalencias = [
    { "Enumerador Kobo": "t08", "Responsable hoja": "Hugo Quispe", Estado: "confirmada" },
    { "Enumerador Kobo": "t02", "Responsable hoja": "Bruno Salazar", Estado: "confirmada" },
    { "Enumerador Kobo": "t05", "Responsable hoja": "Elena Vargas", Estado: "sugerida" },
  ];

  it("las cuenta por quien hizo el envío, con su nombre de la hoja si la equivalencia está confirmada", () => {
    const cortas = cortasPorOperador(reportes({
      control_tiempo_kobo: [corta("A", "t08"), corta("B", "t08"), corta("C", "t02"), corta("D", "t05"), corta("E", "t08", 900)],
      equivalencias_nombres: equivalencias,
    }));
    expect(cortas?.total).toBe(4);
    expect(cortas?.porOperador.get("hugo quispe")).toEqual({ nombre: "Hugo Quispe", casos: 2 });
    // Sin equivalencia confirmada se nombra como en la plataforma.
    expect(cortas?.porOperador.get("t05")).toEqual({ nombre: "t05", casos: 1 });
    expect(cortasPorOperador(reportes({}))).toBeNull();
  });

  it("nombra al dueño sólo si hizo al menos la mitad", () => {
    const concentradas = cortasPorOperador(reportes({
      control_tiempo_kobo: [corta("A", "t08"), corta("B", "t08"), corta("C", "t08"), corta("D", "t02")],
      equivalencias_nombres: equivalencias,
    }));
    expect(duenoDeLasCortas(concentradas)).toEqual({ nombre: "Hugo Quispe", casos: 3 });
    const repartidas = cortasPorOperador(reportes({
      control_tiempo_kobo: [corta("A", "t08"), corta("B", "t02"), corta("C", "t05")],
      equivalencias_nombres: equivalencias,
    }));
    expect(duenoDeLasCortas(repartidas)).toBeNull();
  });

  it("el chip de la pestaña dice cuántas son del dueño", () => {
    const reports = reportes({
      control_tiempo_kobo: [corta("A", "t08"), corta("B", "t08"), { CodPulso: "C", "Responsable plataforma": "t02", "Duración segundos": 700 }],
      equivalencias_nombres: equivalencias,
    });
    expect(chipsDeCabecera({ seccion: "control", pestana: "respuestas" }, null, reports)).toEqual([
      "0 efectivas de 3 únicos por código",
      "2 duran menos de 5 min",
      "2 cortas de Hugo Quispe",
    ]);
  });
});
