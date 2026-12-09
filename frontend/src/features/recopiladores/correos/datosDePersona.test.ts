import { describe, expect, it } from "vitest";

import type { MailTemplate } from "../../../api/materialMail";
import { datosDePersona } from "./PanelDestinatarios";

const plantilla = (keys: string[]) => ({ fields: keys.map((key) => ({ key })) }) as unknown as MailTemplate;

describe("la segunda línea de cada persona en el panel Personas", () => {
  it("lleva la palabra del saludo y los campos con dato, sin enlaces", () => {
    expect(datosDePersona(plantilla(["carrera", "enlace"]), { carrera: "Derecho", enlace: "https://x.pe/r?t=1" }, "Estimada"))
      .toBe('"Estimada", Derecho');
  });
  it("queda vacía cuando la plantilla solo usa el nombre y el enlace", () => {
    expect(datosDePersona(plantilla(["enlace"]), { enlace: "https://x.pe/r?t=1" })).toBe("");
  });
});
