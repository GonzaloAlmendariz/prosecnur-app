import { describe, expect, it } from "vitest";
import type { CollectionStatePayload } from "../../../api/recopiladores";
import { estadoDelFormulario, filaDeFormulario, hechosDelCanal } from "./modeloFormularioDeCaptura";

const con = (extra: object, status = "handed_off") => ({
  formulario_de_captura: { proveedor: "kobo", id: "aX", nombre: "Aplicación en aulas", ultima_lectura: "2026-12-03T23:00:00Z", ...extra },
  state: { deployment: { status } },
}) as unknown as CollectionStatePayload;

describe("formulario de captura", () => {
  it("una fila con nombre, plataforma, enlaces listos y última lectura", () => {
    expect(filaDeFormulario(con({}), 30, 30)).toMatchObject({
      nombre: "Aplicación en aulas", plataforma: "Kobo", listos: "30 de 30 titulares", estado: { rotulo: "Listo", tono: "success" },
    });
  });
  it("sin fuente que lo lea, el identificador y la falta de lectura", () => {
    expect(filaDeFormulario(con({ nombre: "", ultima_lectura: "" }), 30, 29))
      .toMatchObject({ nombre: "aX", ultimaLectura: "Sin lectura en Monitoreo", estado: { rotulo: "Falta 1 enlace" } });
    expect(estadoDelFormulario(30, 0).rotulo).toBe("Sin enlaces");
  });
  it("con los enlaces listos y entregados no queda nada sin comprobar", () => {
    const h = hechosDelCanal(con({}), 30, 30);
    expect(h.plataforma).toMatch(/^Leído el /);
    expect(h).toMatchObject({ pulso: "30 de 30 titulares con enlace", version: "Entregado a Monitoreo" });
  });
  it("lo que no consta sigue sin comprobar", () => {
    expect(hechosDelCanal(con({ ultima_lectura: "" }, "draft"), 30, 12)).toEqual({});
  });
});
