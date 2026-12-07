// Restricción armada en la ficha (flujos 2026-12-07). Mata: ofrecer un armador a un tipo que no lo tiene, leer mal la
// fecha "hasta hoy, no más de N días" o abrir en la ficha una regla que el armador no entiende (y la reescribiría).
import { describe, expect, test } from "vitest";
import { escribirFechaReciente, leerFechaHastaHoy, mensajeFechaReciente, mensajeMultiple, modosEnFicha, seArmaEnFicha } from "./modeloRestriccionFicha";
import { escribirCuantas } from "../../pestanas/armador/cuantasOpcionesModelo";
import { escribirSolas } from "../../pestanas/armador/opcionesSolasModelo";

describe("modosEnFicha", () => {
  test("un armador por tipo, ninguno donde no aplica", () => {
    expect(modosEnFicha("integer")).toEqual(["rango"]);
    expect(modosEnFicha("text")).toEqual(["formato"]);
    expect(modosEnFicha("date")).toEqual(["dias"]);
    // En fecha y hora, `. <= today()` rechazaría la hora de hoy: esa regla no se arma en la ficha.
    expect(modosEnFicha("datetime")).toEqual([]);
    expect(modosEnFicha("select_multiple")).toEqual(["cuantas"]);
    expect(modosEnFicha("select_one")).toEqual([]);
    expect(modosEnFicha("geopoint")).toEqual([]);
  });
});

describe("fecha hasta hoy", () => {
  test("se escribe y se lee de ida y vuelta", () => {
    expect(escribirFechaReciente(null)).toBe(". <= today()");
    expect(escribirFechaReciente(30)).toBe(". <= today() and . >= today() - 30");
    expect(leerFechaHastaHoy(". <= today()")).toEqual({ dias: null });
    expect(leerFechaHastaHoy(". <= today() and . >= today() - 30")).toEqual({ dias: 30 });
    expect(leerFechaHastaHoy(". >= today() - 7 and . <= today()")).toEqual({ dias: 7 });
    expect(leerFechaHastaHoy(". < today()")).toBeNull();
  });
  test("el mensaje concuerda con el número", () => {
    expect(mensajeFechaReciente(1)).toBe("La fecha debe ser de hoy o de ayer.");
    expect(mensajeFechaReciente(30)).toBe("La fecha debe ser de hoy o de los últimos 30 días.");
  });
});

describe("seArmaEnFicha", () => {
  test("sin regla siempre; con regla solo si el armador la entiende entera", () => {
    expect(seArmaEnFicha("integer", "")).toBe(true);
    expect(seArmaEnFicha("integer", ". >= 18 and . <= 99")).toBe(true);
    expect(seArmaEnFicha("integer", ". >= ${edad_min}")).toBe(false);
    expect(seArmaEnFicha("text", "regex(., '^[0-9]{8}$')")).toBe(true);
    expect(seArmaEnFicha("text", "string-length(.) > ${x}")).toBe(false);
    expect(seArmaEnFicha("date", ". <= today()")).toBe(true);
    expect(seArmaEnFicha("date", ". > ${inicio}")).toBe(false);
    // Una fecha y hora con la regla de días se edita en Restricciones; la ficha no puede quedar sin armador ni lectura.
    expect(seArmaEnFicha("datetime", ". <= today()")).toBe(false);
    expect(seArmaEnFicha("datetime", ". <= today() and . >= today() - 7")).toBe(false);
    expect(seArmaEnFicha("datetime", "")).toBe(true);
    expect(seArmaEnFicha("select_one", ". != ${otra}")).toBe(false);
  });
});

describe("mensajeMultiple", () => {
  // Mata: aplicar una parte de la regla de selección múltiple y quedarse con el mensaje de esa sola parte.
  const opciones = [{ name: "1", label: "Agua" }, { name: "99", label: "Ninguno" }];
  test("con cuántas y solas, el mensaje dice las dos", () => {
    const regla = escribirSolas(escribirCuantas("", { modo: "maximo", min: null, max: 3 }), ["99"]);
    expect(mensajeMultiple(regla, opciones)).toBe('Marca máximo 3 opciones. "Ninguno" no se puede marcar junto con otras opciones.');
  });
  test("al quitar una parte, queda solo el mensaje de la otra", () => {
    const regla = escribirSolas(escribirCuantas("", { modo: "maximo", min: null, max: 3 }), ["99"]);
    const sinCuantas = escribirCuantas(regla, { modo: "libre", min: null, max: null });
    expect(mensajeMultiple(sinCuantas, opciones)).toBe('"Ninguno" no se puede marcar junto con otras opciones.');
  });
});
