import { describe, expect, it } from "vitest";
import type { MonitoreoActorUnit, MonitoreoSource } from "../../../../../api/monitoreo";
import { esFuenteTelefonica, estudioConTelefono } from "./canalTelefonico";

const fuente = (canal: string, cambios: Partial<MonitoreoSource> = {}): MonitoreoSource =>
  ({ id: "f", kind: "google_sheets", label: "Hoja", enabled: true, dimensions: { actor: "Docentes", canal }, ...cambios }) as MonitoreoSource;
const publico = (canales: string[]) =>
  ({ id: "u", actor: "Docentes", canales: canales.map((canal, i) => ({ ronda: i + 1, canal })) }) as unknown as MonitoreoActorUnit;

describe("canal telefónico del estudio multiactor", () => {
  it("reconoce el canal con cualquiera de sus formas", () => {
    for (const canal of ["telefonico", "Telefónico", "Teléfono", "TELÉFONO", "Llamadas"]) expect(esFuenteTelefonica(fuente(canal))).toBe(true);
    for (const canal of ["Correo", "Enlace", "Ficha QR", ""]) expect(esFuenteTelefonica(fuente(canal))).toBe(false);
    expect(esFuenteTelefonica(fuente("", { role: "barrido" }))).toBe(true);
  });
  it("ofrece las vistas de llamadas si un público declara el canal aunque falte la hoja", () => {
    expect(estudioConTelefono([fuente("Teléfono", { enabled: false })], [publico(["correo"])])).toBe(false);
    expect(estudioConTelefono([fuente("Correo")], [publico(["correo", "telefonico"])])).toBe(true);
  });
});
