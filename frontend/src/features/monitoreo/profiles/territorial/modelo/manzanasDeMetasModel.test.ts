import { describe, expect, it } from "vitest";
import type { MonitoreoState, MonitoreoTerritorialDashboard, TerritorialBlockProgress } from "../../../../../api/client";
import {
  anchoDeBarra,
  bloquesDeLaRuta,
  conteo,
  fichaDeManzana,
  filasDeUmp,
  filtrarFilas,
  fuenteVisible,
  opcionesDeDistrito,
  titularDe,
} from "./manzanasDeMetasModel";

function bloque(parcial: Partial<TerritorialBlockProgress>): TerritorialBlockProgress {
  return {
    id_manzana: "",
    ubigeo: "150135",
    distrito: "SAN MARTIN DE PORRES",
    zona: "063",
    manzana: "0590",
    tipo_manzana: "titular",
    meta: 8,
    validas: 0,
    revision: 0,
    no_defendibles: 0,
    avance_pct: 0,
    brecha: 8,
    ...parcial,
  };
}

const BLOQUES: TerritorialBlockProgress[] = [
  bloque({ id_manzana: "t2", hoja_num: 2, rango_inicio: 9, rango_fin: 16, manzana: "0700", validas: 4, avance_pct: 50, brecha: 4, responsable: "P132 · Ana Pérez" }),
  bloque({ id_manzana: "t1", hoja_num: 1, rango_inicio: 1, rango_fin: 8, validas: 8, avance_pct: 100, brecha: 0, territorio_muestral: "Lima Norte" }),
  bloque({ id_manzana: "r1a", tipo_manzana: "reemplazo", manzana: "0601", titular_id_manzana: "t1", titular_hoja_num: 1, replacement_order: 1, meta: null, avance_pct: null }),
  bloque({ id_manzana: "r1b", tipo_manzana: "reemplazo", manzana: "0602", titular_id_manzana: "t1", titular_hoja_num: 1, replacement_order: 2 }),
  bloque({ id_manzana: "t3", hoja_num: 3, rango_inicio: 17, rango_fin: 24, ubigeo: "150103", distrito: "ATE", zona: "011", manzana: "0101" }),
];

describe("filas del acordeón de UMP", () => {
  const filas = filasDeUmp(BLOQUES);

  it("una fila por titular, en el orden de la ruta, con sus reemplazos", () => {
    expect(filas.map((fila) => fila.rotulo)).toEqual(["UMP 1", "UMP 2", "UMP 3"]);
    expect(filas[0].reemplazos.map((item) => item.insignia)).toEqual(["R 1", "R 1.2"]);
    expect(filas[0].reemplazos.map((item) => item.rotulo)).toEqual(["UMP 1, R 1", "UMP 1, R 1.2"]);
    expect(filas[1].reemplazos).toEqual([]);
  });

  it("rotula distrito, manzana y responsable sin claves del motor", () => {
    expect(filas[0].distrito).toBe("San Martín de Porres");
    expect(filas[0].lugar).toBe("Mz 0590, zona 063");
    expect(filas[1].responsable).toBe("P132, Ana Pérez");
    expect(filas[0].responsable).toBeNull();
    expect(filas[0].rango).toBe("1 a 8");
  });

  it("filtra por distrito y por texto (también por la manzana de un reemplazo)", () => {
    expect(opcionesDeDistrito(filas)).toEqual([{ valor: "150103", rotulo: "Ate" }, { valor: "150135", rotulo: "San Martín de Porres" }]);
    expect(filtrarFilas(filas, "150103", "").map((fila) => fila.rotulo)).toEqual(["UMP 3"]);
    expect(filtrarFilas(filas, "", "ana").map((fila) => fila.rotulo)).toEqual(["UMP 2"]);
    expect(filtrarFilas(filas, "", "0602").map((fila) => fila.rotulo)).toEqual(["UMP 1"]);
    expect(filtrarFilas(filas, "", "ump 3").map((fila) => fila.rotulo)).toEqual(["UMP 3"]);
  });

  it("la titular de un reemplazo es su UMP", () => {
    expect(titularDe(filas, "r1b")?.rotulo).toBe("UMP 1");
    expect(titularDe(filas, "t2")?.rotulo).toBe("UMP 2");
    expect(titularDe(filas, "no-existe")).toBeNull();
  });

  it("concuerda en número y la barra no pasa de 100 %", () => {
    expect(conteo(1, "reemplazo", "reemplazos")).toBe("1 reemplazo");
    expect(conteo(2, "reemplazo", "reemplazos")).toBe("2 reemplazos");
    expect(anchoDeBarra(141)).toBe("100%");
    expect(anchoDeBarra(null)).toBe("0%");
  });
});

describe("ficha de la manzana", () => {
  it("lo que el corte no trae dice Sin dato y no se pinta lo que no hay", () => {
    const ficha = fichaDeManzana(BLOQUES[2], null);
    expect(ficha?.detalle).toBe("Reemplazo de UMP 1");
    expect(ficha?.meta).toBeNull();
    expect(ficha?.cifras.find((cifra) => cifra.clave === "rango")?.valor).toBe("Sin dato");
    expect(ficha?.asignaciones).toEqual([]);
    expect(ficha?.cuota).toBeNull();
  });

  it("cruza asignaciones y cuota por la manzana, con rótulos legibles", () => {
    const reports = {
      route_sheet: { assignments: [{ matched_block_id: "t1", encuestador: "P132 · Ana Pérez", estado: "En campo", validas: 5 }, { matched_block_id: "t9", encuestador: "Otro" }] },
      route_quota_marginals: { blocks: [{ id_manzana: "t1", total: 8, sex_totals: [{ label: "Mujer", value: 4 }], age_totals: [{ label: "18-29", value: 3 }, { label: "60+", value: 1 }] }] },
    } as unknown as MonitoreoTerritorialDashboard;
    const ficha = fichaDeManzana(BLOQUES[1], reports);
    // El territorio muestral es un código (ubigeo y zona): no se pinta.
    expect(ficha?.detalle).toBeNull();
    expect(ficha?.cifras.map((cifra) => cifra.rotulo)).not.toContain("En observación");
    expect(ficha?.asignaciones).toEqual([{ clave: "0-P132 · Ana Pérez", encuestador: "P132, Ana Pérez", estado: "En campo", validas: "5" }]);
    expect(ficha?.cuota?.edad.map((celda) => celda.rotulo)).toEqual(["18 a 29", "60 o más"]);
  });
});

describe("fuente de las válidas", () => {
  const state = {
    config: { territorial: { phase_sources: { field: { source_id: "kobo-campo", asset_uid: "aT5qpJ937NmUro9AzgBXaA" } } } },
    sources: [{ id: "kobo-campo", kind: "kobo", label: "Perú 2026 encuesta de hogares", enabled: true, asset_uid: "aT5qpJ937NmUro9AzgBXaA" }],
  } as unknown as MonitoreoState;

  it("se nombra por su nombre visible y la fase entre paréntesis, nunca por su id", () => {
    expect(fuenteVisible(state.sources, state.config, "field", null)).toBe("Perú 2026 encuesta de hogares (Campo)");
  });

  it("una fuente guardada con punto medio se nombra como en Historial, con la fase entre paréntesis", () => {
    const fuentes = [{ ...state.sources[0], label: "Encuesta 2026 - VF \u00b7 Campo" }];
    expect(fuenteVisible(fuentes as never, state.config, "field", null)).toBe("Encuesta 2026 - VF (Campo)");
  });

  it("un nombre que es el propio identificador no se muestra", () => {
    const reports = { source_coherence: { asset_name: "aT5qpJ937NmUro9AzgBXaA" } } as unknown as MonitoreoTerritorialDashboard;
    expect(fuenteVisible([], null, "pilot", reports)).toBe("formulario de piloto");
  });
});

// Forma real de ACNURCG (fase Campo, 2026-11-16). `route_blocks` del corte de ruta: el reemplazo
// repite el número de hoja de su titular y la nombra por `titular_id_manzana`. `block_progress`
// (cortes de avance y consultas, sin `route_blocks`): una fila por UMP con la manzana en uso; la
// UMP 7 llega SÓLO como su reemplazo, con `ump_id` = id de la titular.
describe("forma real de la ruta (ACNURCG)", () => {
  const titular = (id: string, hoja: number, zona: string, manzana: string) => bloque({ id_manzana: id, ubigeo: "150103", distrito: "ATE", zona, manzana, hoja_num: hoja, orden_seleccion: 1, ump: String(hoja), rango_inicio: hoja * 8 - 7, rango_fin: hoja * 8 });
  const RUTA = [
    titular("150103001000390", 1, "00100", "0390"),
    titular("150103014000020", 7, "01400", "0020"),
    bloque({ id_manzana: "150103033000650", ubigeo: "150103", distrito: "ATE", zona: "03300", manzana: "0650", tipo_manzana: "reemplazo", hoja_num: 1, orden_seleccion: 1, ump: "1", replacement_order: 1, titular_id_manzana: "150103001000390", titular_hoja_num: 1, titular_orden_seleccion: 1, titular_ubigeo: "150103", titular_zona: "00100", titular_rango_inicio: 1, titular_rango_fin: 8 }),
  ];

  it("route_blocks: cada reemplazo cuelga de su titular por identificador", () => {
    const filas = filasDeUmp(bloquesDeLaRuta({ route_blocks: RUTA } as unknown as MonitoreoTerritorialDashboard));
    expect(filas.map((fila) => [fila.rotulo, fila.reemplazos.map((item) => item.insignia)])).toEqual([["UMP 1", ["R 1"]], ["UMP 7", []]]);
  });

  it("block_progress: la UMP cuyo reemplazo está en uso no se pierde del conteo", () => {
    const enUso = bloque({ id_manzana: "150103056000270", ubigeo: "150103", distrito: "ATE", zona: "05600", manzana: "0270", tipo_manzana: "reemplazo", hoja_num: 7, ump: "7", replacement_order: 1, titular_id_manzana: "150103014000020", titular_hoja_num: 7, titular_zona: "01400", titular_rango_inicio: 49, titular_rango_fin: 56, ump_id: "150103014000020", en_uso_tipo: "reemplazo" });
    const reports = { route_blocks: [], map: { blocks: [] }, block_progress: [RUTA[0], enUso] } as unknown as MonitoreoTerritorialDashboard;
    const filas = filasDeUmp(bloquesDeLaRuta(reports));
    expect(filas.map((fila) => fila.rotulo)).toEqual(["UMP 1", "UMP 7"]);
    expect(filas[1].lugar).toBe("zona 01400");
    expect(filas[1].rango).toBe("49 a 56");
    expect(filas[1].reemplazos.map((item) => [item.insignia, item.lugar])).toEqual([["R 7", "Mz 0270, zona 05600"]]);
  });
});

describe("fase en el nombre de la fuente", () => {
  it("no se repite si el nombre ya termina en ella", () => {
    const sources = [{ id: "k", kind: "kobo", label: "Encuesta de Percepción de Comunidad de Acogida - Perú 2026 - VF - Campo", enabled: true }] as unknown as MonitoreoState["sources"];
    const config = { territorial: { phase_sources: { field: { source_id: "k" } } } } as unknown as MonitoreoState["config"];
    expect(fuenteVisible(sources, config, "field", null)).toBe("Encuesta de Percepción de Comunidad de Acogida - Perú 2026 - VF - Campo");
    const piloto = [{ id: "k", kind: "kobo", label: "Encuesta Campo", enabled: true }] as unknown as MonitoreoState["sources"];
    expect(fuenteVisible(piloto, { territorial: { phase_sources: { pilot: { source_id: "k" } } } } as unknown as MonitoreoState["config"], "pilot", null)).toBe("Encuesta Campo (Piloto)");
  });
});
