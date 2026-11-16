/**
 * Z24 punto 7 (ADR 0149 §8) y decisión D2 (2026-11-16): Control › GPS de la jornada. El camino une solo formularios
 * seguidos de la misma UMP reportada; cada formulario se mide contra la manzana de SU UMP.
 */
import { describe, expect, it } from "vitest";
import { marcasDeGps } from "./recorridoModel";

describe("marcas de la capa GPS del motor", () => {
  it("lee el grupo y el motivo en llano; un punto sin grupo no deja marca", () => {
    const marcas = marcasDeGps([
      { response_id: "b", recorrido_grupo: "U2", ump_no_calza: true, ump_no_calza_motivo: "gps_en_otra_ump" },
      { response_id: "d", recorrido_grupo: "U2", ump_no_calza: true, ump_no_calza_motivo: "ump_reportada_fuera_de_muestra" },
      { response_id: "e" },
      null,
    ]);
    expect(marcas.get("b")).toEqual({ grupo: "U2", noCalza: true, motivo: "El GPS cae en otra UMP" });
    expect(marcas.get("d")?.motivo).toBe("La UMP reportada no está en la muestra");
    expect(marcas.has("e")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// GPS de la jornada con la distancia a la manzana de SU UMP (decisión D2, 2026-11-16) y el mapa de la Bandeja.
// ---------------------------------------------------------------------------

import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import { leerDistanciaPropia } from "../../../../../api/monitoreoDistanciaPropia";
import { construirRecorrido } from "./recorridoModel";
import {
  avisoDeDistancia,
  bordeMasCercano,
  cajaDeLaJornada,
  contornoDelPunto,
  fraseDeLaJornada,
  fraseDelDistrito,
  gruposPorManzana,
  lecturaDelCaso,
  resumenDeLaJornada,
  rotuloCortoDeManzana,
  textoDeDistancia,
  tramosSeguidos,
  diaPorDefecto,
  disposicionLejana,
  flechaEnZonaLibre,
  franjasDelMapaLejano,
  avisosDeUmpReportada,
  focoDeJornada,
  leerFocoDeJornada,
  rotuloDeUmpYManzana,
  FRANJAS_DEL_CASO,
  zonaLibre,
} from "./gpsJornadaModel";
import { envioEnLima } from "./horaDeEnvio";
import { RESERVA_DE_BORDES } from "../lienzo/separar";
import { construirBandeja } from "./bandejaModel";

function filaD2(parcial: Partial<TerritorialResponseAuditRow> & Record<string, unknown>): TerritorialResponseAuditRow {
  return {
    row_index: 1, response_id: "r1", district_code: "", distrito: "LOS OLIVOS", ubigeo: "150117",
    consent: "1", age: 30, status: "", submitted_by: "", submission_time: "2026-06-23T10:14:00",
    duration_seconds: 1500, lat: -12, lon: -77, gps_parseable: true, geo_estado: "geo_ok", distance_m: 20,
    nearest_block_id: "M66", nearest_block_type: "Titular", validation_status: "validada", issues: "",
    responsible_display: "P316 · Puchuri Chamorro Sara Daniela", submission_date_iso: "2026-06-23", submission_hour: "10:14",
    advance_block_id: "M66R", advance_block_manzana: "021", advance_block_type: "Reemplazo", advance_block_ump: "66",
    advance_block_ubigeo: "150117", declared_ump_normalized: "66", sex: "Mujer",
    ...parcial,
  } as TerritorialResponseAuditRow;
}

const corteD2 = (filas: TerritorialResponseAuditRow[]) => ({ response_audit: filas }) as unknown as MonitoreoTerritorialDashboard;

describe("distancia a la manzana de su UMP (un solo origen)", () => {
  it("la cifra es own_block_distance_m aunque la más cercana de la muestra esté a 20 m", () => {
    const lectura = leerDistanciaPropia(filaD2({ own_block_id: "M66R", own_block_distance_m: 8130, own_block_distance_source: "own_block", nearest_block_id: "M68" }));
    expect(lectura).toMatchObject({ metros: 8130, origen: "propia", motivo: "", idManzanaPropia: "M66R", manzanaCercanaId: "M68", distanciaCercanaM: 20 });
  });

  it("sin la manzana propia usa la más cercana y lo declara con su causa; un motor anterior también", () => {
    expect(leerDistanciaPropia(filaD2({ own_block_distance_m: null, own_block_distance_source: "nearest_fallback", own_block_fallback_reason: "sin_geometria" })))
      .toMatchObject({ metros: 20, origen: "cercana", motivo: "sin_geometria" });
    expect(leerDistanciaPropia(filaD2({}))).toMatchObject({ metros: 20, origen: "cercana", motivo: "motor-anterior" });
  });

  it("el formulario de la jornada lleva esa cifra, su tramo y el aviso de la manzana más cercana", () => {
    const modelo = construirRecorrido(corteD2([
      filaD2({ own_block_id: "M66R", own_block_distance_m: 8130, own_block_distance_source: "own_block", nearest_block_id: "M68", distance_m: 20 }),
    ]));
    const formulario = modelo.aplicadores[0].jornadas[0].formularios[0];
    expect([formulario.distanciaM, formulario.tramo, formulario.idManzana]).toEqual([8130, "lejos", "M66R"]);
    expect(textoDeDistancia(formulario.distanciaM)).toBe("8.1 km");
    expect(avisoDeDistancia(formulario)).toBe("Manzana más cercana de la muestra: M68, a 20 m");
    expect(rotuloCortoDeManzana(formulario)).toBe("R66.1");
    expect(modelo.aplicadores[0].aplicador).toBe("P316, Puchuri Chamorro Sara Daniela");
  });

  it("dentro de su manzana es 0 m, verde, y sin aviso si la más cercana es la propia", () => {
    const modelo = construirRecorrido(corteD2([filaD2({ own_block_id: "M66R", own_block_distance_m: 0, nearest_block_id: "M66R" })]));
    const formulario = modelo.aplicadores[0].jornadas[0].formularios[0];
    expect([formulario.distanciaM, formulario.tramo, avisoDeDistancia(formulario)]).toEqual([0, "cerca", null]);
  });
});

type F = Parameters<typeof tramosSeguidos>[0][number];
const g = (id: string, orden: number, ump: string, lat: number | null = -12): F => ({ id, orden, ump, umpReportada: ump, idManzana: `M${ump}`, lat });

describe("camino de la jornada", () => {
  it("une solo formularios SEGUIDOS de la misma UMP reportada: volver a una UMP empieza otro tramo", () => {
    const tramos = tramosSeguidos([g("a", 1, "66"), g("b", 2, "66"), g("c", 3, "75"), g("d", 4, "66"), g("e", 5, "66")], new Map());
    expect(tramos.map((tramo) => tramo.map((f) => f.id))).toEqual([["a", "b"], ["d", "e"]]);
  });

  it("un formulario sin GPS corta el tramo y la marca del motor manda sobre la UMP declarada", () => {
    expect(tramosSeguidos([g("a", 1, "66"), g("b", 2, "66", null), g("c", 3, "66")], new Map())).toEqual([]);
    const marcas = marcasDeGps([{ response_id: "a", recorrido_grupo: "U9" }, { response_id: "b", recorrido_grupo: "U9" }]);
    expect(tramosSeguidos([g("a", 1, "66"), g("b", 2, "75")], marcas).map((tramo) => tramo.map((f) => f.id))).toEqual([["a", "b"]]);
  });
});

describe("panel de la jornada", () => {
  const modelo = construirRecorrido(corteD2([
    filaD2({ response_id: "1", submission_hour: "10:14", submission_time: "2026-06-23T10:14:00", own_block_distance_m: 8130 }),
    filaD2({ response_id: "2", submission_hour: "11:02", submission_time: "2026-06-23T11:02:00", own_block_distance_m: 40 }),
    filaD2({ response_id: "3", submission_hour: "17:50", submission_time: "2026-06-23T17:50:00", own_block_distance_m: 210, advance_block_id: "M75", advance_block_type: "Titular", advance_block_ump: "75", declared_ump_normalized: "75" }),
    filaD2({ response_id: "4", submission_hour: "16:00", submission_time: "2026-06-23T16:00:00", lat: null, lon: null }),
  ]));
  const jornada = modelo.aplicadores[0].jornadas[0];

  it("frase, UMP, los que están a más de 150 m y la mediana, solo con GPS", () => {
    const resumen = resumenDeLaJornada(jornada);
    expect(resumen).toMatchObject({ formularios: 4, conGps: 3, umps: ["66", "75"], lejos: 2, medianaM: 210, desde: "10:14", hasta: "17:50" });
    expect(fraseDeLaJornada("23/06", resumen)).toBe("23/06, de 10:14 a 17:50, en las UMP 66 y 75");
    expect(fraseDeLaJornada("23/06", { desde: "09:00", hasta: "09:00", umps: ["75"] })).toBe("23/06, a las 09:00, en la UMP 75");
  });

  it("agrupa por la manzana que trabajó, con su rótulo corto", () => {
    expect(gruposPorManzana(jornada.formularios).map((grupo) => [grupo.rotulo, grupo.formularios.map((f) => f.id)])).toEqual([
      ["R66.1", ["1", "2", "4"]],
      ["UMP 75", ["3"]],
    ]);
  });

  it("el encuadre deja fuera lo que está a 400 m o más de su manzana", () => {
    expect(cajaDeLaJornada([[0, 0, 10, 10]], [{ punto: [500, 500], distanciaM: 8130 }, { punto: [20, -5], distanciaM: 40 }])).toEqual([0, -5, 20, 10]);
  });
});

describe("geometría del mapa", () => {
  const cuadrado = [[0, 0, 100, 0, 100, 100, 0, 100]];

  it("la línea va al borde más cercano; dentro de la manzana la distancia es 0", () => {
    expect(bordeMasCercano(cuadrado, 150, 50)).toEqual({ x: 100, y: 50, d: 50 });
    expect(bordeMasCercano(cuadrado, 50, 40)?.d).toBe(0);
  });

  it("el distrito donde cae el punto, o fuera de los distritos de Lima", () => {
    const contornos = [{ nombre: "COMAS", anillos: cuadrado, caja: [0, 0, 100, 100] as const }];
    expect(contornoDelPunto(contornos, 10, 10)?.nombre).toBe("COMAS");
    expect(contornoDelPunto(contornos, 200, 10)).toBeNull();
    expect(fraseDelDistrito("Comas")).toBe("Cae en Comas");
    expect(fraseDelDistrito(null)).toBe("Cae fuera de los distritos de Lima");
  });

  it("la cápsula va al borde de arriba o de abajo del lado del punto y el plano chico a la esquina opuesta", () => {
    // Al noreste en un mapa de 300 px: cápsula arriba a la derecha, plano arriba a la izquierda, sin tocarse.
    const ne = disposicionLejana({ ancho: 300, alto: 260, libreAbajo: 208, anchoCapsula: 150, angulo: -Math.PI / 4 });
    expect(ne.norte).toBe(true);
    expect(ne.capsula).toEqual({ x: 215, y: 33 });
    expect(ne.plano).toEqual({ x: 10, y: 10, w: 96, h: 72 });
    expect(ne.plano!.x + ne.plano!.w).toBeLessThan(ne.capsula.x - 75);
    // Al sur: la cápsula baja sobre la escala y el plano queda arriba.
    const sur = disposicionLejana({ ancho: 300, alto: 260, libreAbajo: 208, anchoCapsula: 150, angulo: Math.PI / 2 });
    expect(sur.capsula.y).toBe(208 - 6 - 23);
    expect(sur.plano).not.toBeNull();
    // Al norte en un mapa donde no caben los dos: se omite el plano.
    expect(disposicionLejana({ ancho: 280, alto: 260, anchoCapsula: 220, angulo: -Math.PI / 2 }).plano).toBeNull();
    // Las franjas del encuadre dejan la manzana fuera del plano y de la cápsula.
    expect(franjasDelMapaLejano(true)).toEqual({ arriba: 96, abajo: 78 });
    expect(franjasDelMapaLejano(false)).toEqual({ arriba: 96, abajo: 136 });
    // La franja de abajo cubre la escala, el zoom y la fuente de las vías (escrita a 66 px del borde).
    expect(FRANJAS_DEL_CASO.abajo).toBeGreaterThanOrEqual(RESERVA_DE_BORDES.abajo);
    expect(FRANJAS_DEL_CASO.abajo).toBeGreaterThan(66 + 6);
  });

  it("un marcador bajo la leyenda se vuelve flecha en el borde de la zona libre", () => {
    const zona = zonaLibre(800, 500, 430);
    expect(zona).toEqual({ x0: 16, y0: 16, x1: 784, y1: 430 });
    expect(flechaEnZonaLibre(400, 200, zona)).toBeNull();
    const tapado = flechaEnZonaLibre(400, 460, zona);
    expect(tapado?.y).toBeCloseTo(430);
    expect(tapado?.angulo).toBeCloseTo(Math.PI / 2);
  });
});

describe("mapa del caso en la Bandeja", () => {
  const caso = (parcial: Partial<CasoDeUmpConGps>): CasoDeUmpConGps => ({
    id: "r1", orden: 1, fechaIso: "2026-06-23", hora: "10:14", momento: "", duracionSegundos: 1500, lat: -11.95, lon: -77.07,
    gpsEstado: "", distanciaM: 20, idManzana: "M66R", manzana: "021", tipoManzana: "Reemplazo", aplicador: "P316", codigoPulso: "P316",
    sexo: "Mujer", edad: 30, consentimiento: true, motivos: [], anulado: false, estado: "observacion",
    distanciaPropiaM: 8130, manzanaCercanaId: "M68", distanciaCercanaM: 20, ...parcial,
  });

  it("la cifra del texto y la de la cápsula son la misma: la distancia a su manzana", () => {
    const lectura = lecturaDelCaso(caso({}), "66");
    expect([lectura.metros, lectura.tramo, lectura.manzana, lectura.texto, lectura.umpYManzana]).toEqual([8130, "lejos", "R66.1", "8.1 km", "R66.1, manzana 021"]);
    expect(lectura.aviso).toBe("Manzana más cercana de la muestra: M68, a 20 m");
  });

  it("la cifra del inspector es la de la fila de la Bandeja cuando la trae", () => {
    const fila = construirBandeja({ internal_queries: { review_cases: [{ id: "c1", type: "gps", motivo: "gps_lejos", response_id: "r1", ump: "66", distance_m: 9000, own_block_distance_m: 11100 }] } } as unknown as MonitoreoTerritorialDashboard).casos[0];
    const lectura = lecturaDelCaso(caso({ distanciaPropiaM: 11100 }), "66", fila.distanciaM);
    expect(lectura.texto).toBe(fila.distancia);
    expect(lectura.texto).toBe("11.1 km");
  });

  it("sin la distancia propia dice Sin medir y nunca usa la más cercana; sin GPS no hay cifra", () => {
    const sinMedir = lecturaDelCaso(caso({ distanciaPropiaM: null }), "66", null);
    expect(sinMedir).toMatchObject({ metros: null, texto: "Sin medir", tramo: "sin-gps" });
    expect(sinMedir.aviso).toBe("El corte no trae la distancia a la manzana de su UMP.");
    expect(lecturaDelCaso(caso({ lat: null, lon: null }), "66")).toMatchObject({ metros: null, tramo: "sin-gps", aviso: null });
  });
});

describe("hora de envío en Lima", () => {
  it("un 04:21pm con instante 21:21Z es 16:21 y va después de un 10:14am", () => {
    expect(envioEnLima({ submission_time: "2026-06-23T21:21:04Z", submission_hour: "04:21pm", submission_date_iso: "2026-06-23" }))
      .toEqual({ fechaIso: "2026-06-23", hora: "16:21", clave: "16:21:04" });
    expect(envioEnLima({ submission_hour: "04:21pm", submission_date_iso: "2026-06-23" }).hora).toBe("16:21");
    const modelo = construirRecorrido(corteD2([
      filaD2({ response_id: "tarde", submission_time: "2026-06-23T21:21:04Z", submission_hour: "04:21pm", advance_block_id: "M75", advance_block_ump: "75", advance_block_type: "Titular" }),
      filaD2({ response_id: "manana", submission_time: "2026-06-23T15:14:00Z", submission_hour: "10:14am" }),
    ]));
    const jornada = modelo.aplicadores[0].jornadas[0];
    expect(jornada.formularios.map((f) => [f.orden, f.id, f.hora])).toEqual([[1, "manana", "10:14"], [2, "tarde", "16:21"]]);
    expect(resumenDeLaJornada(jornada)).toMatchObject({ desde: "10:14", hasta: "16:21" });
  });

  it("pasada la medianoche de UTC el día también es el de Lima", () => {
    expect(envioEnLima({ submission_time: "2026-06-24T02:30:00Z", submission_date_iso: "2026-06-24" })).toMatchObject({ fechaIso: "2026-06-23", hora: "21:30" });
  });

  it("la Bandeja muestra la tarde y solo la distancia a la manzana de su UMP", () => {
    const caso = { id: "c1", type: "gps", reason: "", action: "map", district: "LOS OLIVOS", responsible: "P316", response_id: "55d44a44", ump: "12", motivo: "gps_lejos", submission_date_iso: "2026-06-15", submission_hour: "03:01pm", submission_datetime: "2026-06-15T20:01:00Z", distance_m: 20 };
    const sinPropia = construirBandeja({ internal_queries: { review_cases: [caso] } } as unknown as MonitoreoTerritorialDashboard);
    expect(sinPropia.distanciaPropia).toBe(false);
    expect(sinPropia.casos.map((fila) => [fila.dia, fila.hora, fila.distanciaM, fila.distancia])).toEqual([["15/06", "15:01", null, "Sin medir"]]);
    const conPropia = construirBandeja({ internal_queries: { review_cases: [{ ...caso, own_block_distance_m: [8130] }] } } as unknown as MonitoreoTerritorialDashboard);
    expect(conPropia.distanciaPropia).toBe(true);
    expect(conPropia.casos.map((fila) => fila.distanciaM)).toEqual([8130]);
  });
});

describe("encuestador y día en la dirección", () => {
  it("foco=P316:2026-06-23 se escribe y se lee; otro foco no es una jornada", () => {
    expect(focoDeJornada("P316", "2026-06-23")).toBe("P316:2026-06-23");
    expect(leerFocoDeJornada("P316:2026-06-23")).toEqual({ aplicador: "P316", dia: "2026-06-23" });
    expect(leerFocoDeJornada("gps-lejos")).toBeNull();
    expect(leerFocoDeJornada("66:55d44a44")).toBeNull();
    expect(leerFocoDeJornada(null)).toBeNull();
  });
});

describe("UMP reportada y manzana", () => {
  it("el pie nombra cada motivo con que el motor marca la UMP reportada", () => {
    const marcas = new Map([
      ["a", { grupo: "ump:1", noCalza: true, motivo: "El GPS cae en otra UMP" }],
      ["b", { grupo: "ump:1", noCalza: true, motivo: "El GPS cae en otra UMP" }],
      ["c", { grupo: "ump:9", noCalza: true, motivo: "La UMP reportada no está en la muestra" }],
      ["d", { grupo: "ump:1", noCalza: false, motivo: "" }],
    ]);
    expect(avisosDeUmpReportada([{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }], marcas)).toEqual([
      "2 formularios con GPS en otra UMP",
      "1 formulario con la UMP reportada fuera de la muestra",
    ]);
  });

  it("el campo UMP y manzana dice las dos", () => {
    expect(rotuloDeUmpYManzana({ ump: "58", manzana: "0570", tipoManzana: "Titular" })).toBe("UMP 58, manzana 0570");
    expect(rotuloDeUmpYManzana({ ump: "66", manzana: "0520", tipoManzana: "Reemplazo" })).toBe("R66.1, manzana 0520");
    expect(rotuloDeUmpYManzana({ ump: "", manzana: "0520", tipoManzana: "" })).toBe("Manzana 0520");
  });
});

describe("día con que abre un encuestador", () => {
  const j = (fechaIso: string, distancias: Array<number | null>) => ({ fechaIso, formularios: distancias.map((d) => ({ distanciaM: d, lat: d == null ? null : -12 })) as never });
  it("el de más formularios a más de 150 m; a igualdad o sin ninguno, el último", () => {
    expect(diaPorDefecto([j("2026-06-24", [10]), j("2026-06-23", [400, 200]), j("2026-06-14", [500])])).toBe("2026-06-23");
    expect(diaPorDefecto([j("2026-06-24", [10]), j("2026-06-23", [20])])).toBe("2026-06-24");
    expect(diaPorDefecto([j("2026-06-14", [400]), j("2026-06-23", [500])])).toBe("2026-06-23");
  });
});
