import { describe, expect, it } from "vitest";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import { normalizarRevisionTelefonica } from "../../../api/materialTelefonicaCasos";
import { normalizarGuion } from "../../../api/materialTelefonicaGuion";
import { comprobacionDelGuion, comprobacionesDeCasos, comprobacionesTelefonicas } from "./modeloComprobaciones";

function config(parcial: Partial<ConfigTelefonica>): ConfigTelefonica {
  return {
    muestra: 1001, backup: 400, responsables: ["Ana", "Luis"], fecha_campo: "2026-12-12", enlace_encuesta: "https://x",
    status: [{ codigo: "1", status: "Contesta", clase: "efectiva", definicion: "Atiende la llamada" }],
    barrido: { construido: true, url: null, pestana: null, actualizado_en: null, conectado_en_monitoreo: false, monitoreo_lo_toma: null, del_cliente: false, de_monitoreo: null, diferencia: null },
    ...parcial,
  } as ConfigTelefonica;
}

describe("Revisión de la campaña telefónica (ADR 0161)", () => {
  it("con todo en orden, cada punto dice lo que hay", () => {
    const filas = comprobacionesTelefonicas(config({}));
    expect(filas.every((f) => f.ok)).toBe(true);
    expect(filas.find((f) => f.id === "casos")?.detalle).toBe("1,001 casos de muestra y 400 de respaldo");
    expect(filas.find((f) => f.id === "operadores")?.detalle).toBe("2 operadores");
  });

  it("cada falta dice su causa y lleva a la pestaña de Preparación que la resuelve", () => {
    const filas = comprobacionesTelefonicas(config({
      muestra: 0, backup: 0, responsables: [], fecha_campo: "", enlace_encuesta: " ",
      status: [{ codigo: "1", status: "Contesta", clase: "efectiva", definicion: "" }],
      barrido: { construido: false, url: null, pestana: null, actualizado_en: null, conectado_en_monitoreo: false, monitoreo_lo_toma: null, del_cliente: false, de_monitoreo: null, diferencia: null },
    }));
    expect(filas.filter((f) => !f.ok).map((f) => [f.id, f.pestana])).toEqual([
      ["casos", "casos"], ["operadores", "operadores"], ["status", "estados"], ["informacion", "plantilla"],
    ]);
    expect(filas.find((f) => f.id === "informacion")?.detalle).toBe("Falta la fecha de campo y el enlace de la encuesta");
    expect(filas.every((f) => f.seccion === "preparacion")).toBe(true);
  });

  it("un Sheets que se quedó atrás de la base nueva pide revisarlo, con lo que le falta", () => {
    const { barrido } = config({});
    const fila = (d: NonNullable<typeof barrido.diferencia>) => comprobacionesTelefonicas(config({ barrido: { ...barrido, diferencia: d } })).find((f) => f.id === "sheets");
    expect(comprobacionesTelefonicas(config({})).some((f) => f.id === "sheets")).toBe(false);
    expect(fila({ columnas: ["Sede", "Teléfono 2"], filas: 60, casos: 200, otra_base: false, ronda: 0 })).toMatchObject({
      ok: false, seccion: "salida", pestana: "entrega", detalle: 'No tiene las columnas "Sede" y "Teléfono 2" y tiene 60 filas para 200 casos',
    });
    expect(fila({ columnas: [], filas: 0, casos: 0, otra_base: true, ronda: 0 })?.detalle).toBe("Sus casos son de un Excel anterior");
    // En una ronda nueva, que el Excel sea otro es lo esperado: basta con decir de qué ronda es la pestaña.
    expect(fila({ columnas: [], filas: 0, casos: 0, otra_base: true, ronda: 1 })?.detalle).toBe("Es de la ronda 1");
  });

  it("un catálogo de estados vacío no pasa por bueno", () => {
    expect(comprobacionesTelefonicas(config({ status: [] })).find((f) => f.id === "status")?.ok).toBe(false);
    expect(comprobacionesTelefonicas(config({})).find((f) => f.id === "status")?.detalle).toBe("1 estado con su definición");
  });
});

describe("revisión de los casos", () => {
  const caso = { caso: "U-003", nombre: "Persona 3", telefonos: "12", responsable: "Ana" };
  const bien = { disponible: true, causa: "", casos: 0, lista: [] };

  it("cada problema lleva su número y su lista; lo que no se pudo comprobar dice la causa", () => {
    const filas = comprobacionesDeCasos(normalizarRevisionTelefonica({
      disponible: true, total: 40, sin_telefono: { ...bien, casos: 1, lista: [caso] }, repetidos: bien,
      respondieron: { disponible: false, causa: "Monitoreo todavía no leyó las respuestas del estudio.", casos: 0, lista: [] },
    }));
    expect(filas.map((f) => f.detalle)).toEqual([
      "1 caso sin un número válido", "Ningún número está en más de un caso", "Monitoreo todavía no leyó las respuestas del estudio.",
    ]);
    expect(filas.map((f) => f.ok)).toEqual([false, true, false]);
    // R escribe un vector de largo uno como texto suelto.
    expect(filas[0].casos?.[0].telefonos).toEqual(["12"]);
  });

  it("sin otro canal no hay fila de respuestas, y sin casos no agrega nada", () => {
    expect(comprobacionesDeCasos(normalizarRevisionTelefonica({ disponible: true, total: 1, sin_telefono: bien, repetidos: bien, respondieron: {} }))).toHaveLength(2);
    expect(comprobacionesDeCasos(normalizarRevisionTelefonica({ disponible: false, causa: "Sin casos" }))).toEqual([]);
  });
});

describe("reparto y guion en la revisión", () => {
  const bien = { disponible: true, causa: "", casos: 0, lista: [] };
  const filas = (extra: object) => comprobacionesDeCasos(normalizarRevisionTelefonica({ disponible: true, total: 9, sin_telefono: bien, repetidos: bien, ...extra }));

  it("los casos sin operador y la diferencia con la hoja llevan a Asignación; una diferencia conservada no falta", () => {
    const reparto = { disponible: true, casos: 2, leidos: 9 };
    const f = filas({ sin_asignar: { ...bien, casos: 3 }, reparto_de_la_hoja: reparto });
    expect(f.slice(2).map((x) => [x.id, x.ok, x.seccion, x.pestana])).toEqual([
      ["sin-asignar", false, "salida", "asignacion"], ["reparto-hoja", false, "salida", "asignacion"],
    ]);
    expect(f[2].detalle).toBe("3 casos de una cuota sin operadores");
    expect(filas({ reparto_de_la_hoja: { ...reparto, conservado: true } }).at(-1)?.ok).toBe(true);
    // Sin operadores en la campaña, R escribe el NULL como {}.
    expect(filas({ sin_asignar: {} })).toHaveLength(2);
  });

  it("el guion falta si menciona al estudio y la Ficha no tiene su nombre", () => {
    const guion = (estudio: string, deLaFicha: string | undefined, texto = "Le llamo por {{Estudio}}.") => comprobacionDelGuion(normalizarGuion({
      campaign_id: "telefonica.principal", campos: ["Estudio"], estudio, pasos: [{ id: "a", titulo: "Saludo", texto }], objeciones: [],
    }), deLaFicha);
    expect(guion("", "")).toMatchObject({ ok: false, detalle: "Falta completar el nombre del estudio" });
    expect(guion("Satisfacción 2026", "").ok).toBe(true);
    expect(guion("", "Satisfacción 2026").ok).toBe(true);
    expect(guion("", "", "Buenos días.").ok).toBe(true);
    // La Ficha no se pudo leer: no se afirma que falte.
    expect(guion("", undefined).ok).toBe(true);
  });

  it("el guion falta mientras tenga datos entre corchetes o un campo que ya no existe", () => {
    const guion = (texto: string, campos = ["Nombre"]) => comprobacionDelGuion(normalizarGuion({
      campaign_id: "telefonica.principal", campos, pasos: [{ id: "a", titulo: "Saludo", texto }], objeciones: [],
    }));
    expect(guion("Toma [minutos] minutos.")).toMatchObject({ ok: false, detalle: "Falta completar [minutos]" });
    expect(guion("Hola {{Zona}}")).toMatchObject({ ok: false, detalle: "El paso 1 usa {{Zona}}, que no es un campo de esta campaña" });
    expect(guion("Hola {{Zona}}", ["Nombre", "Zona"])).toMatchObject({ ok: true, detalle: "1 paso y 0 objeciones preparadas" });
  });
});
