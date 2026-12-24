/**
 * El corte se lee en hora de Lima en toda la barra: el valor de CORTE de la barra del modo y el pie del rail de
 * pestañas dicen la misma hora que la hoja del cliente. Con el equipo en UTC, la barra decía 23:10 y la hoja 18:10.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MonitoreoRailLastUpdate } from "../components/MonitoreoRailLastUpdate";
import { corteCorto } from "../core/barraComun";
import { CorteDeLaBarra } from "./BarraDelModo";

describe("el corte en hora de Lima", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("la barra y el pie del rail dicen la misma hora con el equipo en UTC", () => {
    vi.stubEnv("TZ", "UTC");
    const sello = "2026-11-16T23:10:00Z";
    expect(corteCorto(sello)).toBe("16 nov, 18:10");
    const pie = renderToStaticMarkup(<MonitoreoRailLastUpdate label="Corte" value={sello} />);
    expect(pie).toContain('<span class="mon-rail-sync-date">16 nov</span>');
    expect(pie).toContain('<span class="mon-rail-sync-time">18:10</span>');
  });

  it("el corte de la barra separa el año, que cede con la banda angosta", () => {
    const html = renderToStaticMarkup(<CorteDeLaBarra corte="16 nov 2025, 18:10" />);
    expect(html).toBe('16 nov<span class="mon-modo-corte-anio"> 2025</span>, 18:10');
    expect(renderToStaticMarkup(<CorteDeLaBarra corte="Sin corte" />)).toBe("Sin corte");
  });
});
