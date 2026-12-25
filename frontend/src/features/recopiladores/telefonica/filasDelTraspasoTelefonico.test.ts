import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { normalizarSupervisionTelefonica } from "../../../api/materialTelefonicaSupervision";
import { rotuloDelEstado } from "../campanas/filasDelTraspaso";
import { CAUSA_OTRO_DOCUMENTO, filasDelTraspasoTelefonico, lecturaDelBarrido, rotuloDeCortesSubidos } from "./filasDelTraspasoTelefonico";

const URL_LIBRO = "https://docs.google.com/spreadsheets/d/lib-1/edit";
const config = (barrido: Record<string, unknown> = {}) => normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", barrido });

const corte = (nombre: string, desde: string, hasta: string, extra: Record<string, unknown> = {}) =>
  ({ id: `corte-${desde}`, nombre, desde, hasta, estado: "lista", casos: 3, generada: null, ...extra });
const supervision = (cortes: unknown[]) => normalizarSupervisionTelefonica({ cortes, libro: "aparte", hoy: "2026-12-01", revision: 1 });
const enSheets = (id: string) => ({ tipo: "sheets", spreadsheet_id: id, pestana: "Corte", en: "2026-11-29" });

const resumen = (filas: ReturnType<typeof filasDelTraspasoTelefonico>) => filas.map((f) => [f.que, f.como, f.donde, rotuloDelEstado(f)]);

describe("Traspaso a Monitoreo de la campaña telefónica (etapa 7)", () => {
  it("la cabecera dice conectado cuando Monitoreo toma el libro de Material, aunque nadie lo haya conectado a mano", () => {
    const rotulo = (x: Record<string, unknown>) => lecturaDelBarrido(config({ construido: true, url: URL_LIBRO, pestana: "Barrido", ...x }).barrido).label;
    expect(rotulo({ monitoreo_lo_toma: "material", conectado_en_monitoreo: false })).toBe("Conectado en Monitoreo");
    expect(rotulo({ monitoreo_lo_toma: "otro_documento" })).toBe("Monitoreo lee otro documento");
    expect(rotulo({ monitoreo_lo_toma: "otro_papel", conectado_en_monitoreo: true })).toBe("Conectado como otra fuente");
    expect(rotulo({})).toBe("Sin conectar en Monitoreo");
    expect(lecturaDelBarrido(config().barrido).label).toBe("Sheets del barrido sin crear");
  });

  it("las tres filas del prototipo, en su orden, con Monitoreo tomando el libro de Material", () => {
    const filas = filasDelTraspasoTelefonico(
      config({ construido: true, url: URL_LIBRO, pestana: "Barrido", monitoreo_lo_toma: "material" }),
      supervision([corte("Corte I", "2026-11-23", "2026-11-25", { estado: "generada", generada: enSheets("s-1") }), corte("Corte II", "2026-11-26", "2026-11-28")]),
    );
    expect(resumen(filas)).toEqual([
      ["Libro de barrido", "toma", "Insumos › Fuentes", "En Drive"],
      ["Bases de supervisión", "toma", "Control › Supervisión", "Corte I subido"],
      ["Cortes de supervisión", "vuelve", "Control › Supervisión", "Al día"],
    ]);
    expect(filas.map((f) => f.detalle)).toEqual([
      "Status, intentos y responsable de cada caso; subido al Drive del estudio",
      "Una por corte de supervisión, con el Status final del supervisor",
      "Qué casos entran en cada corte lo decide Monitoreo y vuelve a Material",
    ]);
    expect(filas.map((f) => f.estado)).toEqual(["al-dia", "al-dia", "al-dia"]);
  });

  it("con el Sheets que ya leía Monitoreo, el libro está conectado y no dice que se subió a Drive", () => {
    const [libro] = filasDelTraspasoTelefonico(
      config({ construido: true, url: URL_LIBRO, pestana: "BBDD", monitoreo_lo_toma: "material", conectado_en_monitoreo: true, del_cliente: true }),
      supervision([]),
    );
    expect([libro.estado, rotuloDelEstado(libro), libro.detalle]).toEqual(["al-dia", "Conectado", "Status, intentos y responsable de cada caso; el Sheets que ya leía Monitoreo"]);
  });

  it("sin libro, Sin crear con dónde se crea", () => {
    const [libro] = filasDelTraspasoTelefonico(config(), supervision([]));
    expect([libro.estado, rotuloDelEstado(libro), libro.causa]).toEqual(["sin-entregar", "Sin crear", "Se crea en Material › Salida a campo › Entrega al equipo."]);
    expect(libro.detalle).toBe("Status, intentos y responsable de cada caso");
  });

  it("si Monitoreo lee otro documento como barrido, la fila lo dice con su causa", () => {
    const [libro] = filasDelTraspasoTelefonico(config({ construido: true, url: URL_LIBRO, monitoreo_lo_toma: "otro_documento" }), supervision([]));
    expect([libro.estado, rotuloDelEstado(libro), libro.causa]).toEqual(["desactualizado", "Otro documento", CAUSA_OTRO_DOCUMENTO]);
  });

  it("un backend anterior a la etapa 7 conserva la lectura de antes (conectado a mano o no)", () => {
    const [conectado] = filasDelTraspasoTelefonico(config({ construido: true, url: URL_LIBRO, conectado_en_monitoreo: true }), supervision([]));
    const [suelto] = filasDelTraspasoTelefonico(config({ construido: true, url: URL_LIBRO }), supervision([]));
    expect([conectado.estado, rotuloDelEstado(conectado)]).toEqual(["al-dia", "En Drive"]);
    expect([suelto.estado, rotuloDelEstado(suelto)]).toEqual(["sin-entregar", "Sin conectar"]);
  });

  it("dos cortes en un Sheets: Cortes I y II subidos; el Excel no cuenta porque no le llega a Monitoreo", () => {
    const [, bases] = filasDelTraspasoTelefonico(config(), supervision([
      corte("Corte I", "2026-11-20", "2026-11-22", { estado: "generada", generada: enSheets("s-1") }),
      corte("Corte II", "2026-11-23", "2026-11-25", { estado: "generada", generada: enSheets("s-1") }),
      corte("Corte III", "2026-11-26", "2026-11-28", { estado: "generada", generada: { tipo: "excel", file_id: "f", en: "2026-11-29" } }),
    ]));
    expect(rotuloDelEstado(bases)).toBe("Cortes I y II subidos");
    expect(rotuloDeCortesSubidos(["Corte I", "Corte II", "Corte III"])).toBe("Cortes I, II y III subidos");
  });

  it("sin cortes o sin bases en un Sheets, lo dice; un corte cerrado sin casos espera a Monitoreo", () => {
    const [, basesSin, cortesSin] = filasDelTraspasoTelefonico(config(), supervision([]));
    expect([rotuloDelEstado(basesSin), rotuloDelEstado(cortesSin)]).toEqual(["Sin cortes", "Sin cortes"]);
    const [, sinSubir, esperando] = filasDelTraspasoTelefonico(config(), supervision([
      corte("Corte I", "2026-11-20", "2026-11-22", { estado: "esperando_monitoreo", casos: null }),
    ]));
    expect([rotuloDelEstado(sinSubir), sinSubir.causa]).toEqual(["Sin subir", "La base de cada corte se sube en Material › Seguimiento › Cortes de supervisión."]);
    expect([rotuloDelEstado(esperando), esperando.causa]).toEqual(["Esperando a Monitoreo", "Sin selección de casos: Corte I."]);
  });

  it("mientras se lee la supervisión, Leyendo; si falla o falta la ruta, Sin dato con la causa", () => {
    const leyendo = filasDelTraspasoTelefonico(config(), null).slice(1);
    expect(leyendo.map(rotuloDelEstado)).toEqual(["Leyendo", "Leyendo"]);
    const error = filasDelTraspasoTelefonico(config(), "error").slice(1);
    expect(error.map((f) => [f.estado, f.causa])).toEqual([
      ["sin-dato", "No se pudo leer la supervisión de la campaña."],
      ["sin-dato", "No se pudo leer la supervisión de la campaña."],
    ]);
    const sinRuta = filasDelTraspasoTelefonico(config(), { ...supervision([]), causa: "Esta versión del backend todavía no guarda los cortes de supervisión." }).slice(1);
    expect(sinRuta.every((f) => f.estado === "sin-dato" && f.causa?.startsWith("Esta versión"))).toBe(true);
  });
});
