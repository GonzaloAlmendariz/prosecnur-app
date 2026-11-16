/**
 * N1 (séptima ronda, 16/11): los 35 casos de reemplazo de ACNURCG ("R66", "R42", "R108"…) abrían la ficha sin mapa.
 * La ficha pedía `casos-ump?ump=R66`; el motor agrupa por la UMP de la manzana de la hoja de ruta, "66" (medido en R
 * sobre ACNURCG: `ump=R66` da 0 casos y `ump=66` da 9, entre ellos 26509bbc).
 */
import { describe, expect, it } from "vitest";
import type { CasoDeUmpConGps, CasosDeUmp } from "../../../../../api/monitoreoCasosUmp";
import type { EstadoDeCasosDeUmp } from "../avance/useCasosDeUmp";
import { anotarManzana, type ManzanaDeLaMuestra } from "./gpsJornadaModel";
import { busquedaDelCaso, casoPorRespuesta, causaDeCasoAusente, pideLaSegunda, rotuloDeUmpDelCaso, umpsDelCaso } from "./umpDelCaso";

const REEMPLAZO_66 = "150117028000180";
const indice = new Map<string, ManzanaDeLaMuestra>();
anotarManzana(indice, REEMPLAZO_66, { ump: "66", tipo: "reemplazo", orden: 1, manzana: "0180" });
anotarManzana(indice, "150117028000170", { ump: "66", tipo: "titular", manzana: "0170" });

const caso = (id: string): CasoDeUmpConGps => ({
  id, orden: 1, fechaIso: "2026-06-23", hora: "10:14", momento: "", duracionSegundos: null, lat: -12, lon: -77, gpsEstado: "",
  distanciaM: null, idManzana: REEMPLAZO_66, manzana: "0180", tipoManzana: "reemplazo", aplicador: "", codigoPulso: "", sexo: "",
  edad: null, consentimiento: true, motivos: [], anulado: false, estado: "cuenta",
});
const listo = (ump: string, ids: string[]): EstadoDeCasosDeUmp => {
  const datos: CasosDeUmp = { ump, fase: "field", casos: ids.map(caso), resumen: { total: ids.length, anulados: 0, conGps: ids.length } };
  return { tipo: "listo", ump, datos };
};
const SIN: EstadoDeCasosDeUmp = { tipo: "sin-ump" };
const ID = "26509bbc-ecf3-4694-b8ad-d59a21c9206e";

describe("la UMP con que la ficha pide los casos (N1)", () => {
  it("un reemplazo se pide por la UMP de su manzana, 66, y la escrita R66 queda de respaldo", () => {
    expect(umpsDelCaso({ ump: "R66", idManzana: REEMPLAZO_66 }, indice)).toEqual({ umps: ["66", "R66"], manzanaEnLaMuestra: true });
  });

  it("una titular no repite la UMP", () => {
    expect(umpsDelCaso({ ump: "66", idManzana: "150117028000170" }, indice).umps).toEqual(["66"]);
  });

  it("sin la manzana en la muestra, solo la escrita", () => {
    // Reemplazo que no está en uso (no figura en el avance): la UMP escrita "R66" o "R66.1" da la titular, 66.
    expect(umpsDelCaso({ ump: "R66", idManzana: "999999999999999" }, indice)).toEqual({ umps: ["66", "R66"], manzanaEnLaMuestra: false });
    expect(umpsDelCaso({ ump: "R66.1", idManzana: "" }, indice).umps).toEqual(["66", "R66.1"]);
    expect(umpsDelCaso({ ump: "P66", idManzana: "999999999999999" }, indice).umps).toEqual(["P66"]);
    // Con la UMP que publica el motor (`advance_block_ump`) manda esa, aunque la manzana no esté en el avance.
    expect(umpsDelCaso({ ump: "R42", idManzana: "999999999999999", umpDeLaManzana: "UMP 42" }, indice)).toEqual({ umps: ["42", "R42"], manzanaEnLaMuestra: true });
    expect(umpsDelCaso({ ump: "", idManzana: "" }, indice).umps).toEqual([]);
  });
});

describe("el caso se empareja por su respuesta", () => {
  it("por identificador, nunca por posición", () => {
    const casos = [caso("otro"), caso(ID)];
    expect(casoPorRespuesta(casos, ID)?.id).toBe(ID);
    expect(casoPorRespuesta(casos, "26509bbc")).toBeNull();
    expect(casoPorRespuesta(casos, "")).toBeNull();
  });

  it("encontrado en la UMP de su manzana: no se pide la segunda", () => {
    const busqueda = umpsDelCaso({ ump: "R66", idManzana: REEMPLAZO_66 }, indice);
    const primera = listo("66", ["otro", ID]);
    expect(pideLaSegunda(primera, busqueda, ID)).toBeNull();
    expect(busquedaDelCaso(primera, SIN, busqueda, ID)).toMatchObject({ tipo: "encontrado", ump: "66", caso: { id: ID } });
  });

  it("sin él en la primera, se busca en la escrita y mientras tanto se carga", () => {
    const busqueda = umpsDelCaso({ ump: "R66", idManzana: REEMPLAZO_66 }, indice);
    const primera = listo("66", ["otro"]);
    expect(pideLaSegunda(primera, busqueda, ID)).toBe("R66");
    expect(busquedaDelCaso(primera, SIN, busqueda, ID)).toEqual({ tipo: "cargando" });
    expect(busquedaDelCaso(primera, listo("R66", [ID]), busqueda, ID)).toMatchObject({ tipo: "encontrado", ump: "R66" });
    expect(busquedaDelCaso(primera, listo("R66", []), busqueda, ID)).toEqual({ tipo: "ausente" });
  });

  it("un estado que todavía es de otra UMP se lee como cargando, no como ausente", () => {
    const busqueda = umpsDelCaso({ ump: "R66", idManzana: REEMPLAZO_66 }, indice);
    expect(busquedaDelCaso(listo("67", []), SIN, busqueda, ID)).toEqual({ tipo: "cargando" });
    expect(pideLaSegunda(listo("67", []), busqueda, ID)).toBeNull();
  });
});

describe("la ficha dice la causa cuando no encuentra el formulario", () => {
  it("con la manzana en la muestra nombra las dos UMP buscadas", () => {
    expect(causaDeCasoAusente({ umps: ["66", "R66"], manzanaEnLaMuestra: true }, "R66")).toBe(
      "El motor no incluye el formulario entre los casos de la UMP 66, la de su manzana, ni de la UMP R66, la que escribió el encuestador.",
    );
    expect(causaDeCasoAusente({ umps: ["66"], manzanaEnLaMuestra: true }, "66")).toBe(
      "El motor no incluye el formulario entre los casos de la UMP 66, la de su manzana.",
    );
  });

  it("sin la manzana en la muestra, esa es la causa", () => {
    expect(causaDeCasoAusente({ umps: ["R66"], manzanaEnLaMuestra: false }, "R66")).toBe(
      "La manzana del formulario no está en la muestra del corte y la UMP R66, la que escribió el encuestador, no lo incluye.",
    );
  });
});

describe("la UMP del caso en la cabecera de la ficha (G7-6)", () => {
  it("un reemplazo se nombra por su rótulo, sin el prefijo UMP", () => {
    expect(rotuloDeUmpDelCaso({ ump: "R66", idManzana: REEMPLAZO_66 }, indice)).toBe("R66.1");
    // Sin cruce con la muestra queda lo escrito, también sin "UMP".
    expect(rotuloDeUmpDelCaso({ ump: "R66", idManzana: "" }, indice)).toBe("R66");
    expect(rotuloDeUmpDelCaso({ ump: "r66", idManzana: "999999999999999" }, indice)).toBe("R66");
  });

  it("una titular se nombra UMP con su número", () => {
    expect(rotuloDeUmpDelCaso({ ump: "66", idManzana: "150117028000170" }, indice)).toBe("UMP 66");
    expect(rotuloDeUmpDelCaso({ ump: "77", idManzana: "" }, indice)).toBe("UMP 77");
    expect(rotuloDeUmpDelCaso({ ump: "UMP 77", idManzana: "" }, indice)).toBe("UMP 77");
  });

  it("sin UMP lo dice", () => {
    expect(rotuloDeUmpDelCaso({ ump: "", idManzana: "" }, indice)).toBe("Sin UMP");
  });
});
