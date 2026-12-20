import { describe, expect, test } from "vitest";

import { leerVistaEstructura, searchConVistaEstructura } from "./vistaEstructura";

describe("vista de la estructura en Láminas (GI3)", () => {
  test("la lista es la de fábrica y no se escribe", () => {
    expect(leerVistaEstructura("?pestana=laminas")).toBe("lista");
    expect(searchConVistaEstructura("?pestana=laminas&vista=mosaico", "lista")).toBe("?pestana=laminas");
  });

  test("el mosaico viaja en la dirección y conserva lo demás", () => {
    const s = searchConVistaEstructura("?seccion=graficos&pestana=laminas&foco=s3", "mosaico");
    expect(s).toBe("?seccion=graficos&pestana=laminas&foco=s3&vista=mosaico");
    expect(leerVistaEstructura(s)).toBe("mosaico");
  });

  test("un enlace viejo a Vista general abre el mosaico; Informe es su propia pestaña desde GI1", () => {
    expect(leerVistaEstructura("?pestana=informe")).toBe("lista");
    expect(leerVistaEstructura("?pestana=vista-general")).toBe("mosaico");
    expect(searchConVistaEstructura("?pestana=informe", "lista")).toBe("?pestana=laminas");
  });
});
