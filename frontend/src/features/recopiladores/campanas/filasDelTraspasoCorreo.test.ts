import { describe, expect, it } from "vitest";

import type { CampanaSeguimiento } from "../../../api/mailSeguimiento";
import { filasDelTraspasoCorreo, type FilaDelTraspaso } from "./filasDelTraspaso";

const seg = (o: Partial<CampanaSeguimiento>): CampanaSeguimiento => ({
  campaign_id: "c", nombre: "n", publico: "p", recordatorios: [], encuesta: "", plataforma: "kobo", encuesta_nombre: "",
  contactos: true, personas: 100, con_enlace: 98, respondieron: 40, a_medias: null, leido_en: "", archivados: false,
  grupos: { A: 0, B: 0 }, segundo_correo: { personal: 0, control: 0, cargados: 0, rechazados: 0 }, ...o,
});
const fila = (f: FilaDelTraspaso[], id: string) => f.find((x) => x.id === id)!;
const envios = { envios: 3, sinFecha: 0 };

describe("filasDelTraspasoCorreo", () => {
  it("con todo leído, las tres filas están al día y dicen sus cifras", () => {
    const f = filasDelTraspasoCorreo({ ...envios, seguimiento: seg({}) });
    expect(f.map((x) => [x.id, x.estado])).toEqual([["contactos", "al-dia"], ["envios", "al-dia"], ["respuestas", "al-dia"]]);
    expect(fila(f, "contactos").detalle).toBe("98 de 100 personas con enlace");
    expect(fila(f, "respuestas").detalle).toBe("40 de 98 personas con enlace");
  });

  it("sin lista importada no es al día", () => {
    const f = filasDelTraspasoCorreo({ ...envios, seguimiento: seg({ contactos: false, personas: 0, con_enlace: 0 }) });
    expect(fila(f, "contactos")).toMatchObject({ estado: "sin-entregar", rotuloEstado: "Sin lista" });
  });

  it("una respuesta sin leer es sin dato y dice la causa, no cero", () => {
    const f = filasDelTraspasoCorreo({ ...envios, seguimiento: seg({ respondieron: null }) });
    expect(fila(f, "respuestas")).toMatchObject({ estado: "sin-dato" });
    expect(fila(f, "respuestas").causa).toMatch(/Todavía no se leyó/);
  });

  it("envíos sin fecha y lectura fallida no se suponen al día", () => {
    const f = filasDelTraspasoCorreo({ envios: 3, sinFecha: 2, seguimiento: "error" });
    expect(fila(f, "envios")).toMatchObject({ estado: "sin-dato" });
    expect(fila(f, "envios").causa).toBe("2 envíos sin fecha prevista: Monitoreo no puede ubicarlos en el calendario.");
    expect(fila(f, "contactos").estado).toBe("sin-dato");
    expect(fila(f, "respuestas").estado).toBe("sin-dato");
  });

  it("sin envíos, sin entregar; por otra plataforma, sin dato con su causa", () => {
    const f = filasDelTraspasoCorreo({ envios: 0, sinFecha: 0, seguimiento: "otra-plataforma" });
    expect(fila(f, "envios").estado).toBe("sin-entregar");
    expect(fila(f, "respuestas")).toMatchObject({ estado: "sin-dato", causa: "Se sigue en la app solo si la campaña sale por Mailchimp." });
  });
});
