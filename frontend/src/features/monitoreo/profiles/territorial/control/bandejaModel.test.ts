import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { casosEnBandeja } from "../navegacion/barraTerritorial";
import { textoDeDuracion } from "./gpsJornadaModel";
import { casoEnFoco, casosEnObservacion, claveDeCaso, construirBandeja, filtrarBandeja, focoDeBandeja, leerFocoDeBandeja, minutosYSegundos, partesDelAplicador, textoDeDistanciaDelCaso } from "./bandejaModel";

const caso = (extra: Record<string, unknown>) => ({
  id: "c", type: "gps", reason: "", district: "SAN MARTIN DE PORRES", ump: "UMP 145", manzana: "0200",
  responsible: "P222 · Aplicador", submission_date_iso: "2026-06-16", submission_hour: "11:30:00",
  geo_estado: "geo_no_defendible", distance_m: 628, duration_seconds: 895, response_id: "dcb2051a",
  ...extra,
});

const CONSULTAS = {
  internal_queries: {
    review_cases: [
      caso({ id: "d1", type: "duration", geo_estado: "geo_ok", distance_m: 20, duration_seconds: 100, response_id: "r1" }),
      caso({ id: "g1", own_block_distance_m: 640 }),
      caso({ id: "g2", geo_estado: "geo_revision", distance_m: 220, district: "ATE", submission_date_iso: "2026-06-15", response_id: "r2" }),
      caso({ id: "s1", geo_estado: "geo_sin_gps", distance_m: null, response_id: "r3" }),
      caso({ id: "d2", type: "duration", duration_seconds: 250, response_id: "r4" }),
    ],
  },
  production_annulments: {
    entries: [
      { id: "a1", status: "active", scope: "response", response_id: "zz1", response_label: "Caso zz1", reason: "GPS fuera", created_at: "2026-06-26" },
      { id: "a2", status: "reverted", scope: "response", response_id: "zz2" },
      { id: "a3", status: "active", scope: "all_production", responsible_key: "p702" },
    ],
  },
} as unknown as MonitoreoTerritorialDashboard;

describe("Control › Bandeja", () => {
  const modelo = construirBandeja(CONSULTAS);

  it("cada caso con su motivo, ordenados por gravedad y luego por fecha", () => {
    expect(modelo.casos.map((item) => [item.id, item.motivo])).toEqual([
      ["g1", "gps-lejos"], ["g2", "gps-revision"], ["s1", "sin-gps"], ["d1", "muy-corta"], ["d2", "corta"],
    ]);
    expect(modelo.casos[0]).toMatchObject({ dia: "16/06", hora: "11:30", distrito: "San Martín de Porres", ump: "145", distancia: "640 m", distanciaM: 640, duracion: "14:55\u00a0min" });
    expect(modelo.casos[2]).toMatchObject({ distancia: "Sin GPS", distanciaM: null });
  });

  it("la columna UMP de un reemplazo dice R66, sin el prefijo UMP (G7-6)", () => {
    const conReemplazo = construirBandeja({
      internal_queries: { review_cases: [caso({ id: "r66", ump: "UMP R66", response_id: "26509bbc" }), caso({ id: "t77", ump: "77", response_id: "77aa" })] },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(conReemplazo.casos.map((item) => item.ump)).toEqual(["R66", "77"]);
  });

  it("junto a un motivo de GPS la distancia es solo la de la manzana de su UMP: sin ella, Sin medir y nunca la más cercana", () => {
    const sinPropia = construirBandeja({
      internal_queries: { review_cases: [
        caso({ id: "x1", motivo: "gps_lejos", distance_m: 1, response_id: "0303623c" }),
        caso({ id: "x2", motivo: "gps_revision", geo_estado: "geo_revision", distance_m: 137, response_id: "6adca8f0" }),
      ] },
    } as unknown as MonitoreoTerritorialDashboard);
    const [lejos, revision] = sinPropia.casos;
    expect(lejos.rotuloDeMotivo).toBe("GPS a más de 300 m");
    expect(lejos.distancia).not.toBe("1 m");
    expect(lejos).toMatchObject({ distancia: "Sin medir", distanciaM: null, conGps: true });
    expect(revision).toMatchObject({ distancia: "Sin medir", distanciaM: null });
    expect(sinPropia.distanciaPropia).toBe(false);

    const conPropia = construirBandeja({
      internal_queries: { review_cases: [caso({ id: "x1", motivo: "gps_lejos", distance_m: 9000, own_block_distance_m: 11100, response_id: "55d44a44" })] },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(conPropia.casos[0]).toMatchObject({ distancia: "11.1 km", distanciaM: 11100 });
    expect(textoDeDistanciaDelCaso(conPropia.casos[0].distanciaM, true)).toBe(conPropia.casos[0].distancia);
    expect(textoDeDistanciaDelCaso(null, false)).toBe("Sin GPS");
  });

  it("una UMP entera de un motor anterior va al grupo de UMP, con su UMP y nunca con la clave del motor", () => {
    const conUmp = construirBandeja({
      internal_queries: { review_cases: [caso({ id: "ump:ump_iniciada_incompleta:150108016000580", type: "ump", response_id: "", ump: "UMP 38", validas: 3, meta: 8 })] },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(conUmp.casos).toEqual([]);
    expect(conUmp.casosEnObservacion).toBe(0);
    expect(conUmp.umpsIncompletas.map((item) => [item.ump, item.validas, item.meta])).toEqual([["38", 3, 8]]);
    expect(modelo?.casos.find((item) => item.id === "g1")?.etiqueta).toBe("dcb2051a");
  });

  it("los filtros dicen cuántos casos tiene cada motivo y cada distrito", () => {
    expect(modelo.filtros.map((filtro) => [filtro.clave, filtro.casos])).toEqual([
      ["gps-lejos", 1], ["gps-revision", 1], ["sin-gps", 1], ["muy-corta", 1], ["corta", 1],
    ]);
    expect(modelo.distritos).toEqual([{ distrito: "Ate", casos: 1 }, { distrito: "San Martín de Porres", casos: 4 }]);
    expect(filtrarBandeja(modelo.casos, "gps-revision", null).map((item) => item.id)).toEqual(["g2"]);
    expect(filtrarBandeja(modelo.casos, null, "Ate").map((item) => item.id)).toEqual(["g2"]);
  });

  it("los anulados son los casos anulados uno a uno que siguen activos", () => {
    expect(modelo.anulados).toEqual([{ id: "a1", responseId: "zz1", rotulo: "Caso zz1", motivo: "GPS fuera", dia: "26/06" }]);
  });

  it("una encuesta larga no es un problema: no entra a la bandeja ni a sus conteos", () => {
    const conLarga = construirBandeja({
      internal_queries: { review_cases: [caso({ id: "l1", type: "duration", geo_estado: "geo_ok", distance_m: 10, duration_seconds: 9000, duration_status: "extrema", duration_operational_status: "normal" })] },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(conLarga.casos).toEqual([]);
    expect(conLarga.filtros).toEqual([]);
  });

  it("sin el corte de Consultas la bandeja no está disponible; con cero casos, sí", () => {
    expect(construirBandeja(null).disponible).toBe(false);
    expect(construirBandeja({ internal_queries: { review_cases: [] } } as unknown as MonitoreoTerritorialDashboard).disponible).toBe(true);
  });

  it("duración en min:s por debajo de una hora; desde una hora, como GPS de la jornada (Q7)", () => {
    expect(minutosYSegundos(895)).toBe("14:55\u00a0min");
    expect(minutosYSegundos(428)).toBe("7:08\u00a0min");
    expect(minutosYSegundos(null)).toBe("—");
    expect(minutosYSegundos(3599)).toBe("59:59\u00a0min");
    // Formulario abierto de un día para otro (acnur_acg, 28/10): no "2759:15" ni "45:59 h".
    expect(minutosYSegundos(165555)).toBe("45\u00a0h\u00a059\u00a0min");
    expect(minutosYSegundos(4500)).toBe("1\u00a0h\u00a015\u00a0min");
    // Hora exacta: "2 h", no "2 h 0 min" (QA 16/11).
    expect(minutosYSegundos(7200)).toBe("2\u00a0h");
    expect(minutosYSegundos(7215)).toBe("2\u00a0h");
    expect(minutosYSegundos(7260)).toBe("2\u00a0h\u00a01\u00a0min");
    // El mismo texto que el panel de GPS de la jornada, salvo los espacios no separables.
    expect(minutosYSegundos(62 * 60).replace(/\u00a0/g, " ")).toBe(textoDeDuracion(62 * 60));
  });
});

// D5 del checklist de zonas (2026-11-15): la bandeja decía "En bandeja 265"
// sumando 255 casos y 10 UMP, y Avance decía "En observación 255".
describe("Control › Bandeja: una cifra, una base", () => {
  const corteNuevo = {
    report_scope: "queries_summary",
    advance: { observacion: 3 },
    internal_queries: {
      review_cases: [
        caso({ id: "gps:r1:1", response_id: "r1", motivo: "gps_lejos", motivos: ["gps_lejos", "duracion_corta"] }),
        caso({ id: "duration:r2:2", type: "duration", response_id: "r2", motivo: "duracion_muy_corta", motivos: "duracion_muy_corta", duration_seconds: 80 }),
        caso({ id: "gps:r3:3", response_id: "r3", motivo: "gps_sin_cruce", motivos: ["gps_sin_cruce"], geo_estado: "geo_sin_cruce" }),
      ],
      review_cases_total: 3,
      incomplete_blocks: [
        { id: "ump:ump_iniciada_incompleta:1501", type: "ump", id_manzana: "1501", ump: "UMP 12", distrito: "ATE", responsable: "P101 · Aplicadora", validas: 4, meta: 8 },
      ],
    },
  } as unknown as MonitoreoTerritorialDashboard;

  it("3 casos en observación y 1 UMP iniciada incompleta aparte", () => {
    const modelo = construirBandeja(corteNuevo);
    expect(modelo.casosEnObservacion).toBe(3);
    expect(modelo.casos).toHaveLength(3);
    expect(modelo.umpsIncompletas).toEqual([{ id: "ump:ump_iniciada_incompleta:1501", ump: "12", distrito: "Ate", aplicador: expect.any(String), validas: 4, meta: 8 }]);
  });

  it("la insignia de Control cuenta lo mismo que la bandeja, sin las UMP", () => {
    expect(casosEnBandeja(corteNuevo)).toBe(3);
    expect(casosEnObservacion(corteNuevo)).toBe(3);
  });

  it("cada caso entra una vez, por su motivo principal, incluido el GPS sin cruce", () => {
    const modelo = construirBandeja(corteNuevo);
    expect(modelo.casos.map((item) => [item.responseId, item.motivo])).toEqual([["r1", "gps-lejos"], ["r3", "gps-sin-cruce"], ["r2", "muy-corta"]]);
    expect(modelo.filtros.reduce((suma, filtro) => suma + filtro.casos, 0)).toBe(3);
    // El inspector enseña todos los motivos del caso, el principal primero.
    expect(modelo.casos[0].senales).toEqual(["GPS a más de 300 m", "Duración de 2 a 5 min"]);
    expect(modelo.casos[2].senales).toEqual(["Duración menor a 2 min"]);
  });

  it("con un motor anterior, una respuesta con dos señales cuenta una vez y la UMP no cuenta", () => {
    const antiguo = {
      report_scope: "full",
      internal_queries: {
        review_cases: [
          caso({ id: "g1", response_id: "r1" }),
          caso({ id: "d1", type: "duration", response_id: "r1", duration_seconds: 90 }),
          caso({ id: "g2", response_id: "r2", geo_estado: "geo_revision" }),
          caso({ id: "ump:1", type: "ump", response_id: "", ump: "UMP 4" }),
        ],
      },
    } as unknown as MonitoreoTerritorialDashboard;
    expect(casosEnBandeja(antiguo)).toBe(2);
    const modelo = construirBandeja(antiguo);
    expect(modelo.casos.map((item) => item.id)).toEqual(["g1", "g2"]);
    expect(modelo.umpsIncompletas).toHaveLength(1);
  });
});

// "Anulados 0" con 342 respuestas anuladas: solo contaba las anuladas una a una.
describe("Control › Bandeja: anulados por alcance", () => {
  it("una anulación de la producción entera con 5 respuestas dice Anulados 5", () => {
    const modelo = construirBandeja({
      internal_queries: { review_cases: [] },
      production_annulments: {
        summary: { annulled_responses: 5, annulled_by_scope: { response: 0, all_production: 5 } },
        responsibles: [{ key: "p702", label: "P702 · Aplicador", responses: 5, status: "anulado" }],
        entries: [{ id: "a3", status: "active", scope: "all_production", responsible_key: "p702", responsible_label: "P702 · Aplicador", reason: "Producción no defendible", created_at: "2026-06-20" }],
      },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(modelo.anulaciones).toMatchObject({ respuestas: 5, casosPorProduccion: 5, casosUnoAUno: 0 });
    expect(modelo.anulaciones.produccion).toEqual([{ id: "a3", aplicador: expect.any(String), casos: 5, motivo: "Producción no defendible", dia: "20/06" }]);
    expect(modelo.anulaciones.casos).toEqual([]);
  });

  it("sin el desglose del motor, el total manda y lo que no es uno a uno va a la producción", () => {
    const modelo = construirBandeja({
      ...CONSULTAS,
      production_annulments: { ...CONSULTAS.production_annulments, summary: { annulled_responses: 9 } },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(modelo.anulaciones).toMatchObject({ respuestas: 9, casosUnoAUno: 1, casosPorProduccion: 8 });
  });
});

describe("la ficha de la Bandeja sigue al foco (N7)", () => {
  const casos = [
    { id: "c1", responseId: "55d44a44-aaaa", etiqueta: "55d44a44" },
    { id: "c2", responseId: "c8aecddd-bbbb", etiqueta: "c8aecddd" },
    { id: "u3", responseId: "", etiqueta: "UMP 12" },
  ];

  it("lee el motivo, el caso o los dos; un foco de otra vista no nombra caso", () => {
    expect(leerFocoDeBandeja("gps-lejos")).toEqual({ motivo: "gps-lejos", caso: null });
    expect(leerFocoDeBandeja("55d44a44")).toEqual({ motivo: null, caso: "55d44a44" });
    expect(leerFocoDeBandeja("gps-lejos:55d44a44")).toEqual({ motivo: "gps-lejos", caso: "55d44a44" });
    expect(leerFocoDeBandeja(null)).toEqual({ motivo: null, caso: null });
    expect(casoEnFoco(casos, leerFocoDeBandeja("P316:2026-06-23").caso)).toBeNull();
  });

  it("abre el caso que nombra el foco y cambia con él", () => {
    expect(casoEnFoco(casos, "55d44a44")?.id).toBe("c1");
    expect(casoEnFoco(casos, "c8aecddd")?.id).toBe("c2");
    expect(casoEnFoco(casos, "c8aecddd-bbbb")?.id).toBe("c2");
    expect(casoEnFoco(casos, "deadbeef")).toBeNull();
  });

  it("escribe la clave del caso, con el motivo si hay filtro", () => {
    expect(focoDeBandeja("gps-lejos", claveDeCaso(casos[0]))).toBe("gps-lejos:55d44a44");
    expect(focoDeBandeja(null, claveDeCaso(casos[2]))).toBe("u3");
    expect(focoDeBandeja("sin-gps", null)).toBe("sin-gps");
    expect(focoDeBandeja(null, null)).toBeNull();
    // Ida y vuelta.
    expect(casoEnFoco(casos, leerFocoDeBandeja(focoDeBandeja("gps-lejos", "55d44a44")).caso)?.id).toBe("c1");
  });
});

describe("la Bandeja guarda el código de la manzana del caso (N1)", () => {
  it("block_id viaja como idManzana: la ficha pide los casos por la UMP de esa manzana, no por la escrita", () => {
    const modelo = construirBandeja({
      internal_queries: { review_cases: [caso({ id: "r", ump: "R66", block_id: "150117028000180", block_type: "reemplazo", own_block_distance_m: 8303.2, response_id: "26509bbc" })] },
    } as unknown as MonitoreoTerritorialDashboard);
    expect(modelo.casos[0]).toMatchObject({ ump: "R66", idManzana: "150117028000180" });
  });
});

describe("el encuestador en código y nombre (N6)", () => {
  it("separa el código del nombre completo", () => {
    expect(partesDelAplicador("P824, Revilla Ciriaco Marco")).toEqual({ codigo: "P824", nombre: "Revilla Ciriaco Marco" });
    expect(partesDelAplicador("P375")).toEqual({ codigo: "", nombre: "P375" });
  });

  it("sin código reconocible todo es nombre", () => {
    expect(partesDelAplicador("Sin asignar")).toEqual({ codigo: "", nombre: "Sin asignar" });
    expect(partesDelAplicador("Huanca, Daniel")).toEqual({ codigo: "", nombre: "Huanca, Daniel" });
  });
});
