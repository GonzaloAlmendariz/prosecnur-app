import { describe, expect, it } from "vitest";

import type { PerfilDeKobo } from "../../../../api/mailContactos";
import { opcionesDeFormularios } from "./modeloEnlaceKobo";

const perfil = (p: Partial<PerfilDeKobo>): PerfilDeKobo => ({ perfil: "pulsoeu", alias: "PULSOEU", connected: true, error: false, formularios: [], ...p });
const form = (uid: string, nombre: string) => ({ uid, nombre, url: `https://ee-eu.kobotoolbox.org/single/${uid}`, envios: 0 });

describe("formularios de Kobo para el enlace personal", () => {
  it("con una cuenta, el nombre solo; con varias, la cuenta entre paréntesis", () => {
    const una = opcionesDeFormularios([perfil({ formularios: [form("aA", "Egresados")] })]);
    expect(una).toEqual({ opciones: [{ uid: "aA", perfil: "pulsoeu", rotulo: "Egresados" }], aviso: "", sinRespuesta: false });
    const varias = opcionesDeFormularios([
      perfil({ formularios: [form("aA", "Egresados")] }),
      perfil({ perfil: "acnur", alias: "ACNUR", formularios: [form("aB", "Monitoreo")] }),
    ]);
    expect(varias.opciones.map((o) => o.rotulo)).toEqual(["Egresados (PULSOEU)", "Monitoreo (ACNUR)"]);
  });

  it("el formulario guardado no desaparece si la cuenta ya no lo lista", () => {
    const r = opcionesDeFormularios([perfil({ formularios: [form("aA", "Egresados")] })], "aViejo");
    expect(r.opciones[0]).toEqual({ uid: "aViejo", perfil: "", rotulo: "Formulario aViejo" });
  });

  it("sin nada que elegir, dice la causa y dónde se arregla", () => {
    expect(opcionesDeFormularios([]).aviso).toBe("Falta conectar Kobo: se agrega en Ajustes, Cuentas conectadas.");
    expect(opcionesDeFormularios([perfil({ connected: false })]).aviso).toMatch(/^Falta conectar Kobo/);
    expect(opcionesDeFormularios([perfil({ error: true })])).toMatchObject({ aviso: expect.stringMatching(/^Kobo no respondió/), sinRespuesta: true });
    expect(opcionesDeFormularios([perfil({})]).aviso).toBe("Ninguna cuenta de Kobo conectada tiene formularios publicados.");
  });
});
