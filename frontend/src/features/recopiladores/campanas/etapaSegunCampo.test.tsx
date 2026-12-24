// La etapa de una campaña según el campo que ya leyó Monitoreo, en el modelo y en su tarjeta.
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarCampana, type CampanaMaterial } from "../../../api/materialCampanas";
import { cifraDelCampo, etapaVigente, etapasPorCerrar } from "./etapaSegunCampo";
import { TarjetaDeCampana } from "./TarjetaDeCampana";

const campana = (extra: Record<string, unknown> = {}): CampanaMaterial => normalizarCampana({
  id: "territorial.principal", tipo: "territorial", name: "Campo territorial", persisted: true, secciones_cerradas: [],
  estado: { kind: ["ump"], titulares: [80], reemplazos: [40], stale: [false], enviado_at: ["2026-11-20T10:00:00Z"] },
  ref: { store: "hojas_ruta_envio", fase: "field" },
  en_campo: { actual: [498], total: [800], unidad: ["entrevistas"], corte: ["2026-12-10T12:00:00Z"] }, ...extra,
}) as CampanaMaterial;

const pintar = (c: CampanaMaterial) => renderToStaticMarkup(
  <MemoryRouter><TarjetaDeCampana campana={c} href="/x" acciones={[]} onAccion={() => undefined} onCerrarEtapas={() => undefined} /></MemoryRouter>,
);

describe("etapa según el campo", () => {
  it("propone cerrar solo las etapas anteriores al campo que siguen abiertas", () => {
    expect(etapasPorCerrar(campana())).toEqual(["preparacion", "revision", "salida"]);
    expect(etapasPorCerrar(campana({ secciones_cerradas: ["preparacion", "salida"] }))).toEqual(["revision"]);
    expect(etapasPorCerrar(campana({ en_campo: undefined }))).toEqual([]);
    expect(etapasPorCerrar(campana({ archived: true }))).toEqual([]);
    expect(etapaVigente(campana())).toBe("seguimiento");
    expect(etapaVigente(campana({ secciones_cerradas: ["seguimiento"] }))).toBe("cierre");
  });

  it("dice la cifra con su denominador y en singular", () => {
    expect(cifraDelCampo({ actual: 420, total: 1543, unidad: "llamadas", corte: "" })).toBe("420 de 1,543 casos con llamada");
    expect(cifraDelCampo({ actual: 1, total: 0, unidad: "entrevistas", corte: "" })).toBe("1 entrevista");
  });

  it("la tarjeta dice En campo, marca Seguimiento y el botón desaparece con las etapas cerradas", () => {
    const abierta = pintar(campana());
    expect(abierta).toContain("En campo");
    expect(abierta).not.toContain("Muestra recibida");
    expect(abierta).toContain("498 de 800 entrevistas");
    expect(abierta).toContain("Cerrar 3 etapas");
    expect(abierta).toMatch(/is-vigente[^>]*aria-current="step"/);
    expect(pintar(campana({ secciones_cerradas: ["preparacion", "revision", "salida"] }))).not.toContain("Cerrar ");
  });

  it("un aviso de la muestra sigue a la vista con el campo empezado", () => {
    const vieja = pintar(campana({ estado: { kind: ["ump"], titulares: [80], reemplazos: [40], stale: [true], enviado_at: ["2026-11-20T10:00:00Z"] } }));
    expect(vieja).toContain("Desactualizada");
    expect(vieja).toContain("498 de 800 entrevistas");
  });
});
