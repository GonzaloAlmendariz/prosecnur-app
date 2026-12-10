import { describe, expect, test } from "vitest";
import type { MonitoreoSource } from "../../../api/client";
import { acreditacionPlatformResponseSources } from "./fuentesComunes";

const fuente = (id: string, role: string): MonitoreoSource => ({
  id, label: id, kind: "kobo", enabled: true, role, asset_uid: `a-${id}`,
} as MonitoreoSource);

describe("las fuentes de control no son respuestas de la encuesta", () => {
  test("un formulario de auditoría o de ocurrencias, aunque traiga asset_uid, queda fuera", () => {
    const fuentes = [fuente("enc", "respuestas"), fuente("aud", "auditoria"), fuente("oc", "ocurrencias_campo"), fuente("sin", "")];
    expect(acreditacionPlatformResponseSources(fuentes).map((f) => f.id)).toEqual(["enc", "sin"]);
  });
});
