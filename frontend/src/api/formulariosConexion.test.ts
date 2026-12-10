import { describe, expect, test } from "vitest";
import {
  normalizarFormularioDelEstudio,
  normalizarRevisionDeControl,
  normalizarUso,
  normalizarVinculoKobo,
} from "./formulariosConexion";
import { estadoDelFormularioDeControl } from "../features/formulariosConexion/DialogoFormulariosDeControl";

describe("normalizadores de la conexión de un formulario", () => {
  test("un uso desconocido o vacío es la encuesta", () => {
    expect(normalizarUso("control")).toBe("control");
    expect(normalizarUso(["control"])).toBe("control");
    expect(normalizarUso("registro")).toBe("registro");
    expect(normalizarUso(undefined)).toBe("encuesta");
    expect(normalizarUso("otro")).toBe("encuesta");
  });

  test("sin código de Kobo no hay vínculo", () => {
    expect(normalizarVinculoKobo({ base_url: "https://kf.kobotoolbox.org" })).toBeNull();
    expect(normalizarVinculoKobo({ asset_uid: ["aXYZ"], base_url: ["https://kf.kobotoolbox.org"] })).toMatchObject({
      asset_uid: "aXYZ",
      base_url: "https://kf.kobotoolbox.org",
      origen: "vinculado",
    });
  });

  test("la revisión lee los escalares que jsonlite manda como arreglos", () => {
    const r = normalizarRevisionDeControl({
      cumple: [false],
      faltan: ["Supervisor", "Veredicto"],
      obligatorios: [{ nombre: ["supervisor"], rotulo: ["Supervisor"], estado: ["falta"], tipos: ["text"] }],
    });
    expect(r.cumple).toBe(false);
    expect(r.faltan).toEqual(["Supervisor", "Veredicto"]);
    expect(r.obligatorios[0]).toMatchObject({ nombre: "supervisor", estado: "falta", tipos: ["text"] });
    // Un solo tipo llega como escalar.
    expect(normalizarRevisionDeControl({ obligatorios: [{ nombre: "veredicto", tipos: "select_one" }] }).obligatorios[0].tipos)
      .toEqual(["select_one"]);
  });

  test("un formulario sin id se descarta y cumple_control ausente queda en null", () => {
    expect(normalizarFormularioDelEstudio({ nombre: "x" })).toBeNull();
    const f = normalizarFormularioDelEstudio({ id: ["f1"], nombre: ["Consolidado"], uso: ["control"], conectado: [false] });
    expect(f).toMatchObject({ id: "f1", uso: "control", conectado: false, cumple_control: null, kobo: null });
  });
});

describe("estado del formulario de control en Material de campo", () => {
  const base = normalizarFormularioDelEstudio({ id: "f1", nombre: "Consolidado", uso: "control" })!;

  test("dice primero lo que le falta", () => {
    expect(estadoDelFormularioDeControl({ ...base, cumple_control: false, faltan: ["UMP", "Total de intentos"] }))
      .toBe("Faltan campos obligatorios: UMP, total de intentos");
  });

  test("después, si está en Kobo y conectado", () => {
    const kobo = normalizarVinculoKobo({ asset_uid: "a1", base_url: "https://kf.kobotoolbox.org" });
    expect(estadoDelFormularioDeControl({ ...base, cumple_control: true })).toBe("Todavía no está en Kobo");
    expect(estadoDelFormularioDeControl({ ...base, cumple_control: true, kobo })).toBe("En Kobo");
    expect(estadoDelFormularioDeControl({ ...base, cumple_control: true, kobo, conectado: true })).toBe("En Kobo y conectado en Monitoreo");
  });
});
