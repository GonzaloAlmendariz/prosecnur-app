import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarCuenta, normalizarFicha } from "../../../../api/mailDestinatarios";
import { ContenidoDeLaFicha, respuestaDeLaFicha, resultadoDelEnvio } from "./FichaDeContacto";
import { opcionesDeEstado } from "./ListaDeContactos";
import { repuestaDe } from "./useNoContactar";

const pintar = (crudo: Record<string, unknown>) => renderToStaticMarkup(
  <MemoryRouter><ContenidoDeLaFicha ficha={normalizarFicha(crudo)} hrefMonitoreo="/monitoreo" guardando={false} onMarcar={async () => undefined} /></MemoryRouter>,
);

describe("ficha de una persona", () => {
  it("dice por qué no recibe y ofrece volver a contactar", () => {
    const html = pintar({ correo: "a@b.pe", renglon: "no_contactar", no_contactar: { motivo: "correo_ajeno", en: "2026-12-20T10:00:00Z" } });
    expect(html).toContain("El correo es de otra persona");
    expect(html).toContain("Volver a contactar");
  });
  it("sin lectura de Mailchimp lleva a Monitoreo en vez de decir que no se envió nada", () => {
    const html = pintar({ correo: "a@b.pe", renglon: "reciben", envios: [] });
    expect(html).toContain("Los envíos de Mailchimp se leen en");
    expect(html).not.toContain("Sin envíos a esta persona");
  });
  it("la respuesta y el resultado de un envío se dicen con una frase", () => {
    expect(respuestaDeLaFicha({ respondio: null, a_medias: false, respondio_en: "" })).toBe("Todavía no se leyó quién respondió");
    expect(respuestaDeLaFicha({ respondio: false, a_medias: true, respondio_en: "" })).toBe("Dejó la encuesta a medias");
    const e = { envio: "Invitación", enviado_at: "", entrega: "entregado" as const, abrio: true, clic: false, baja: false };
    expect(resultadoDelEnvio(e)).toBe("Abrió el correo");
    expect(resultadoDelEnvio({ ...e, entrega: "rebote" })).toMatch(/^Rebotó/);
    expect(resultadoDelEnvio({ ...e, baja: true })).toMatch(/baja/);
  });
});

describe("no contactar", () => {
  it("deshacer repone a cada quien lo que tenía", () => {
    expect(repuestaDe(["a@b.pe", "c@d.pe", "e@f.pe"], [{ correo: "c@d.pe", motivo: "no_participa" }])).toEqual([
      { motivo: null, correos: ["a@b.pe", "e@f.pe"] },
      { motivo: "no_participa", correos: ["c@d.pe"] },
    ]);
  });
});

describe("estados de la lista", () => {
  const cuenta = normalizarCuenta({ importados: 10, reciben: 8, sin_correo: 2 });
  it("ofrece solo los que tienen a alguien, con su cifra, y conserva el elegido", () => {
    expect(opcionesDeEstado(cuenta, "todos").map((o) => o.label)).toEqual(["Todos los estados", "Reciben (8)", "No reciben (2)", "Sin correo (2)"]);
    expect(opcionesDeEstado(cuenta, "rechazo").at(-1)).toEqual({ id: "rechazo", label: "Rechazó participar" });
  });
});
