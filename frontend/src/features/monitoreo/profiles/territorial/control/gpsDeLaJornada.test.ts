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
  flechaEnZonaLibre,
  avisosDeUmpReportada,
  focoDeJornada,
  leerFocoDeJornada,
  rotuloDeUmpYManzana,
  FRANJAS_DEL_CASO,
  zonaLibre,
  ALCANCE_DE_LA_FLECHA,
  aplicadorPedido,
  avisoDelFocoDeJornada,
  flechaSobreLaLinea,
  mapaDelCasoLejano,
  tramoDentroDeLaZona,
  zonaDeFlechas,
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
    expect(avisoDeDistancia(formulario)).toBe("Manzana más cercana de la muestra: la manzana M68, a 20 m");
    expect(rotuloCortoDeManzana(formulario)).toBe("R 66");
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
    expect(fraseDeLaJornada("23 jun", resumen)).toBe("23 jun, de 10:14 a 17:50, en las UMP 66 y 75");
    expect(fraseDeLaJornada("23 jun", { desde: "09:00", hasta: "09:00", umps: ["75"] })).toBe("23 jun, a las 09:00, en la UMP 75");
  });

  it("agrupa por la manzana que trabajó, con su rótulo corto", () => {
    expect(gruposPorManzana(jornada.formularios).map((grupo) => [grupo.rotulo, grupo.formularios.map((f) => f.id)])).toEqual([
      ["R 66", ["1", "2", "4"]],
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

  it("la franja de abajo del caso cubre la escala, el zoom y la fuente de las vías", () => {
    // La fuente de las vías se escribe a 66 px del borde; la cápsula se coloca en `capsulaDelCaso.test.ts`.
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
    expect([lectura.metros, lectura.tramo, lectura.manzana, lectura.texto, lectura.umpYManzana]).toEqual([8130, "lejos", "R 66", "8.1 km", "R 66, manzana 021"]);
    expect(lectura.aviso).toBe("Manzana más cercana de la muestra: la manzana M68, a 20 m");
  });

  it("la cifra del inspector es la de la fila de la Bandeja cuando la trae", () => {
    const fila = construirBandeja({ internal_queries: { review_cases: [{ id: "c1", type: "gps", motivo: "gps_lejos", response_id: "r1", ump: "66", distance_m: 9000, own_block_distance_m: 11100 }] } } as unknown as MonitoreoTerritorialDashboard).casos[0];
    const lectura = lecturaDelCaso(caso({ distanciaPropiaM: 11100 }), "66", fila.distanciaM);
    expect(lectura.texto).toBe(fila.distancia);
    expect(lectura.texto).toBe("11.1 km");
  });

  it("sin la distancia propia dice Sin medir y nunca usa la más cercana; sin GPS no hay cifra", () => {
    const sinMedir = lecturaDelCaso(caso({ distanciaPropiaM: null }), "66", null);
    expect(sinMedir).toMatchObject({ metros: null, texto: "Sin medir", tramo: "sin-medir" });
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
    expect(sinPropia.casos.map((fila) => [fila.dia, fila.hora, fila.distanciaM, fila.distancia])).toEqual([["15 jun", "15:01", null, "Sin medir"]]);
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

  // QA 16/11 (D1): foco=P316%3A2026-06-23 abría P884 en silencio, y elegir en el selector escribía el nombre entero.
  const modelo = construirRecorrido({
    response_audit: [
      filaD2({ response_id: "a1", responsible_display: "P884 · Rodríguez Zárate Marco", pulso_code: "P884" }),
      filaD2({ response_id: "a2", responsible_display: "P884 · Rodríguez Zárate Marco", pulso_code: "P884", submission_time: "2026-06-23T11:00:00" }),
      filaD2({ response_id: "b1", responsible_display: "P316 · Puchuri Chamorro Sara Daniela" }),
    ],
  } as unknown as MonitoreoTerritorialDashboard);

  it("cada encuestador viaja con su código; el nombre solo se muestra", () => {
    expect(modelo.aplicadores.map((item) => [item.codigo, item.aplicador])).toEqual([
      ["P884", "P884, Rodríguez Zárate Marco"],
      ["P316", "P316, Puchuri Chamorro Sara Daniela"],
    ]);
    const p316 = aplicadorPedido(modelo.aplicadores, "P316");
    expect(p316?.aplicador).toBe("P316, Puchuri Chamorro Sara Daniela");
    expect(focoDeJornada(p316?.codigo ?? "", "2026-06-23")).toBe("P316:2026-06-23");
  });

  it("el foco con el código abre ese encuestador, y el enlace viejo con el nombre también, sin conservar el nombre", () => {
    const foco = leerFocoDeJornada(decodeURIComponent("P316%3A2026-06-23"));
    expect(aplicadorPedido(modelo.aplicadores, foco?.aplicador)?.codigo).toBe("P316");
    const viejo = leerFocoDeJornada("P316, Puchuri Chamorro Sara Daniela:2026-06-23");
    expect(viejo).toEqual({ aplicador: "P316", dia: "2026-06-23" });
    expect(aplicadorPedido(modelo.aplicadores, viejo?.aplicador)?.codigo).toBe("P316");
    expect(avisoDelFocoDeJornada(modelo.aplicadores, viejo)).toBeNull();
  });

  it("un código que no está en el corte se dice; nada cambia en silencio", () => {
    const foco = leerFocoDeJornada("P999:2026-06-23");
    expect(aplicadorPedido(modelo.aplicadores, foco?.aplicador)).toBeNull();
    expect(avisoDelFocoDeJornada(modelo.aplicadores, foco)).toBe("El encuestador P999 no tiene formularios en este corte");
    expect(avisoDelFocoDeJornada(modelo.aplicadores, leerFocoDeJornada("P316:2026-06-30"))).toBe("P316 no tiene formularios el 30 jun");
    expect(avisoDelFocoDeJornada(modelo.aplicadores, null)).toBeNull();
  });

  it("dos rótulos con el mismo código no se confunden en la dirección ni llevan el nombre", () => {
    const repetido = construirRecorrido({
      response_audit: [
        filaD2({ response_id: "x1", responsible_display: "P100 · Ana Pérez", pulso_code: "P100" }),
        filaD2({ response_id: "x2", responsible_display: "P100 · Ana Pérez", pulso_code: "P100", submission_time: "2026-06-23T11:00:00" }),
        filaD2({ response_id: "y1", responsible_display: "P100 · Otra Persona", pulso_code: "P100" }),
      ],
    } as unknown as MonitoreoTerritorialDashboard);
    expect(repetido.aplicadores.map((item) => item.codigo)).toEqual(["P100", "P100-2"]);
  });
});

describe("flecha de un punto fuera de la vista", () => {
  // QA 16/11 (D6): la flecha del formulario 1 (8.3 km) salía en x≈1085 y la línea punteada dejaba el mapa en x≈770.
  const zona = zonaLibre(1200, 700, 640);

  it("con línea al borde de su manzana, la flecha va donde la línea sale de la zona y con su dirección", () => {
    // La manzana a la izquierda del mapa y el punto lejos, arriba: como el formulario 1 de P316 el 23/06.
    const ancla: readonly [number, number] = [300, 350];
    const flecha = flechaSobreLaLinea(ancla, 500, -2000, zona);
    expect(flecha).not.toBeNull();
    // Sobre la recta ancla→punto, en el borde de arriba de la zona.
    expect(flecha?.y).toBeCloseTo(zona.y0);
    const t = (350 - (flecha?.y ?? 0)) / (350 + 2000);
    expect(flecha?.x).toBeCloseTo(300 + 200 * t);
    expect(flecha?.angulo).toBeCloseTo(Math.atan2(-2350, 200));
    // La recta desde el centro del mapa lo ponía en otro lugar del borde.
    const desdeElCentro = flechaEnZonaLibre(500, -2000, zona);
    expect(Math.abs((desdeElCentro?.x ?? 0) - (flecha?.x ?? 0))).toBeGreaterThan(40);
  });

  it("un punto a la vista no tiene flecha, y una línea que no toca la zona deja la de siempre", () => {
    expect(flechaSobreLaLinea([600, 300], 620, 320, zona)).toBeNull();
    expect(flechaSobreLaLinea([-50, -50], -400, -900, zona)).toBeNull();
  });

  it("la flecha se apoya adentro: ni la punta ni el marcador quedan cortados contra el borde", () => {
    const apoyo = zonaDeFlechas(zona);
    const arriba = flechaEnZonaLibre(600, -500, apoyo);
    expect(arriba?.y).toBeCloseTo(zona.y0 + ALCANCE_DE_LA_FLECHA);
    // La punta (22 px desde el centro) no pasa del borde de la zona libre.
    expect((arriba?.y ?? 0) - ALCANCE_DE_LA_FLECHA).toBeGreaterThanOrEqual(zona.y0);
    // En un mapa diminuto no se achica más allá de lo posible.
    expect(zonaDeFlechas({ x0: 0, y0: 0, x1: 30, y1: 30 })).toEqual({ x0: 0, y0: 0, x1: 30, y1: 30 });
  });

  it("el tramo de un segmento dentro de la zona", () => {
    expect(tramoDentroDeLaZona(0, 0, 100, 0, { x0: 25, y0: -5, x1: 75, y1: 5 })).toEqual({ t0: 0.25, t1: 0.75 });
    expect(tramoDentroDeLaZona(0, 10, 100, 10, { x0: 25, y0: -5, x1: 75, y1: 5 })).toBeNull();
  });
});

describe("mapa del caso: cerca o lejos según la escala", () => {
  const mapa = { w: 338, h: 258 };
  const manzana: readonly [number, number, number, number] = [0, 0, 60, 30];

  it("un caso a 858 m en el inspector no cabe a escala de calles con su manzana: va al modo lejano", () => {
    // QA 16/11 (D2): 0303623c salía sin calles ni manzanas vecinas; acercando un nivel aparecían.
    const cajaCerca: readonly [number, number, number, number] = [0, 0, 300, 830];
    expect(mapaDelCasoLejano(858, cajaCerca, mapa)).toBe(true);
  });

  it("un caso a pocos metros se encuadra con su manzana", () => {
    expect(mapaDelCasoLejano(40, [0, 0, 90, 60], mapa)).toBe(false);
  });

  it("más de 1.2 km siempre es lejos; sin el tamaño del mapa decide la distancia", () => {
    expect(mapaDelCasoLejano(1300, manzana, mapa)).toBe(true);
    expect(mapaDelCasoLejano(858, [0, 0, 300, 830], null)).toBe(false);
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
    expect(rotuloDeUmpYManzana({ ump: "66", manzana: "0520", tipoManzana: "Reemplazo" })).toBe("R 66, manzana 0520");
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

// ---------------------------------------------------------------------------
// Cuarta ronda de pulido (QA visual del 16/11): la manzana más cercana por su UMP, la duración en un solo formato
// y la cápsula sobre la fuente de las vías.
// ---------------------------------------------------------------------------

import {
  ARRIBA_DE_LA_ATRIBUCION,
  indiceDeManzanas,
  libreSobreLaAtribucion,
  fraseDeLaManzanaCercana,
  nombreDeManzanaDeLaMuestra,
  textoDeDuracion,
} from "./gpsJornadaModel";
import { useGpsDeJornada } from "./storeGpsJornada";
import { rectoDeLaCapsula } from "./capsulaDelCaso";
import { ubicarMarcadoresDeLaJornada } from "./dibujoJornada";
import { vecinosDelCamino } from "./gpsJornadaModel";
import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";

describe("la manzana más cercana se nombra por su UMP (N9)", () => {
  const corte = {
    advance: {
      block_progress: [
        { id_manzana: "150103011000260", ump: "68", tipo_manzana: "Titular", manzana: "0260" },
        { id_manzana: "150103011000270", ump: "UMP 68", tipo_manzana: "Reemplazo", replacement_order: 2, manzana: "0270" },
      ],
    },
    response_audit: [filaD2({ advance_block_id: "150103011000300", advance_block_ump: "70", advance_block_type: "Titular" })],
  } as unknown as MonitoreoTerritorialDashboard;
  const indice = indiceDeManzanas(corte);

  it("titular por su UMP, reemplazo por su rótulo con su orden, y nunca el código INEI entero", () => {
    expect(nombreDeManzanaDeLaMuestra("150103011000260", indice)).toBe("la de la UMP 68");
    expect(nombreDeManzanaDeLaMuestra("150103011000270", indice)).toBe("la del reemplazo R68.2");
    // Una manzana que solo figura en las filas de formularios también entra.
    expect(nombreDeManzanaDeLaMuestra("150103011000300", indice)).toBe("la de la UMP 70");
    // Sin UMP conocida: su número de manzana.
    expect(nombreDeManzanaDeLaMuestra("150103011000999", indice)).toBe("la manzana 0999");
  });

  it("el aviso del formulario usa ese nombre", () => {
    const modelo = construirRecorrido(corteD2([
      filaD2({ own_block_id: "M66R", own_block_distance_m: 8130, own_block_distance_source: "own_block", nearest_block_id: "150103011000260", distance_m: 202 }),
    ]));
    const formulario = modelo.aplicadores[0].jornadas[0].formularios[0];
    expect(avisoDeDistancia(formulario, indice)).toBe("Manzana más cercana de la muestra: la de la UMP 68, a 202 m");
    expect(avisoDeDistancia(formulario)).toBe("Manzana más cercana de la muestra: la manzana 0260, a 202 m");
  });

  it("las tres formas comparten la gramática: artículo, nombre y distancia (G7-6)", () => {
    const frases = [
      fraseDeLaManzanaCercana("150103011000260", 2400, indice),
      fraseDeLaManzanaCercana("150103011000270", 91, indice),
      fraseDeLaManzanaCercana("150103011000999", 2400, indice),
    ];
    expect(frases).toEqual([
      "Manzana más cercana de la muestra: la de la UMP 68, a 2.4 km",
      "Manzana más cercana de la muestra: la del reemplazo R68.2, a 91 m",
      "Manzana más cercana de la muestra: la manzana 0999, a 2.4 km",
    ]);
    for (const frase of frases) expect(frase).toMatch(/^Manzana más cercana de la muestra: la (de la UMP \d+|del reemplazo R\d+\.\d+|manzana \d{4}), a [\d.]+ (m|km)$/);
  });
});

describe("duración en un solo formato (D9)", () => {
  it("el panel y las marcas del horario dicen 1 h 2 min, no 62 min", () => {
    expect(textoDeDuracion(62 * 60)).toBe("1 h 2 min");
    expect(textoDeDuracion(25 * 60)).toBe("25 min");
    expect(textoDeDuracion(null)).toBe("Sin dato");
  });
});

describe("la cápsula del punto al sur no tapa la fuente de las vías (N2)", () => {
  it("baja hasta la franja de la fuente y no más, aunque la escala deje más espacio", () => {
    const alto = 260;
    const libre = libreSobreLaAtribucion(alto, alto - 52);
    expect(libre).toBe(alto - ARRIBA_DE_LA_ATRIBUCION);
    const recto = rectoDeLaCapsula(676, libre, 480);
    // "Vías: INEI 2017" se escribe centrado a 66 px del borde: su texto empieza hacia los 71 px.
    expect(recto.y1 + 23).toBeLessThan(alto - 71);
    // Con la escala y el zoom más arriba que la fuente, manda la escala.
    expect(libreSobreLaAtribucion(alto, 150)).toBe(150);
  });
});

describe("foco inexistente en GPS de la jornada (N6)", () => {
  it("el aviso queda hasta elegir otro encuestador o día", () => {
    const { setAvisoDelFoco, elegirAplicador, elegirDia } = useGpsDeJornada.getState();
    setAvisoDelFoco({ texto: "El encuestador P999 no tiene formularios en este corte", foco: "P884:2026-06-23" });
    expect(useGpsDeJornada.getState().avisoDelFoco?.foco).toBe("P884:2026-06-23");
    elegirDia("2026-06-24");
    expect(useGpsDeJornada.getState().avisoDelFoco).toBeNull();
    setAvisoDelFoco({ texto: "x", foco: "y" });
    elegirAplicador("P316");
    expect(useGpsDeJornada.getState().avisoDelFoco).toBeNull();
  });

  it("P999 no está en el corte: el aviso lo dice con su código", () => {
    const aplicadores = [{ codigo: "P884", jornadas: [{ fechaIso: "2026-06-23" }] }];
    expect(avisoDelFocoDeJornada(aplicadores, leerFocoDeJornada("P999:2026-06-23"))).toBe("El encuestador P999 no tiene formularios en este corte");
    expect(focoDeJornada("P884", "2026-06-23")).toBe("P884:2026-06-23");
  });

  it("el foco sin día se lee igual: P999 avisa y P884 abre su día por defecto (Q3)", () => {
    const aplicadores = [{ codigo: "P884", jornadas: [{ fechaIso: "2026-06-23" }] }];
    expect(leerFocoDeJornada("P999")).toEqual({ aplicador: "P999", dia: null });
    expect(avisoDelFocoDeJornada(aplicadores, leerFocoDeJornada("P999"))).toBe("El encuestador P999 no tiene formularios en este corte");
    // Un encuestador del corte, sin día: sin aviso.
    expect(leerFocoDeJornada("P884")).toEqual({ aplicador: "P884", dia: null });
    expect(avisoDelFocoDeJornada(aplicadores, leerFocoDeJornada("P884"))).toBeNull();
    // Un código sin la forma de letras y cifras vale si el corte lo conoce.
    expect(leerFocoDeJornada("ENC-07", new Set(["ENC-07"]))).toEqual({ aplicador: "ENC-07", dia: null });
    // Lo que llega de otra pestaña no se lee como encuestador: el motivo de la Bandeja, una UMP, un reemplazo.
    expect(leerFocoDeJornada("gps-lejos")).toBeNull();
    expect(leerFocoDeJornada("77")).toBeNull();
    expect(leerFocoDeJornada("R66.1")).toBeNull();
    expect(leerFocoDeJornada("decidir:66")).toBeNull();
  });
});

describe("la flecha de un formulario fuera de la vista va sobre su tramo (Q2)", () => {
  const util = (w: number, h: number) => ({
    tamano: { w, h },
    libreAbajo: h - 52,
    aPantalla: (x: number, y: number) => [x, y] as [number, number],
  }) as unknown as UtilLienzo;
  const marcador = (id: string, numero: number, x: number, y: number, vecinos?: string[]) => ({
    id, numero, x, y, color: "#000", forma: "circulo" as const, rotulo: id, elegir: () => {}, ir: () => {}, vecinos,
  });

  it("los vecinos son el anterior y el siguiente del mismo tramo", () => {
    const vecinos = vecinosDelCamino([[{ id: "a" }, { id: "b" }, { id: "c" }], [{ id: "d" }, { id: "e" }]]);
    expect(vecinos.get("a")).toEqual(["b"]);
    expect(vecinos.get("b")).toEqual(["a", "c"]);
    expect(vecinos.get("e")).toEqual(["d"]);
    expect(vecinos.has("z")).toBe(false);
  });

  it("el formulario 1 fuera de cuadro: la flecha sale donde el tramo 1→2 cruza el borde, no en la recta desde el centro", () => {
    // Mapa de 1000x600; el 2 se ve abajo a la izquierda y el 1 queda fuera, arriba a la izquierda.
    const sin = ubicarMarcadoresDeLaJornada(util(1000, 600), [marcador("1", 1, 100, -300), marcador("2", 2, 140, 400)]);
    const con = ubicarMarcadoresDeLaJornada(util(1000, 600), [marcador("1", 1, 100, -300, ["2"]), marcador("2", 2, 140, 400, ["1"])]);
    const flecha = con[0].fuera!;
    // Sobre la recta 1→2: x = 100 + 40 t, con t la fracción del tramo hasta el borde de arriba de la zona de flechas.
    const t = (flecha.y - -300) / 700;
    expect(Math.abs(flecha.x - (100 + 40 * t))).toBeLessThan(0.5);
    expect(flecha.angulo).toBeCloseTo(Math.atan2(-700, -40), 5);
    // Sin vecinos (lo de antes) la flecha quedaba lejos de su tramo.
    expect(Math.abs(sin[0].fuera!.x - flecha.x)).toBeGreaterThan(100);
  });

  it("un vecino que tampoco se ve no sirve: se prueba el siguiente y, sin ninguno, la recta desde el centro", () => {
    const ubicados = ubicarMarcadoresDeLaJornada(util(1000, 600), [
      marcador("1", 1, 100, -300, ["0", "2"]),
      marcador("0", 0, 900, -500, ["1"]),
      marcador("2", 2, 140, 400, ["1"]),
    ]);
    const t = (ubicados[0].fuera!.y - -300) / 700;
    expect(Math.abs(ubicados[0].fuera!.x - (100 + 40 * t))).toBeLessThan(0.5);
  });
});
