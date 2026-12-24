import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import HojasRutaMapaPage from "./HojasRutaMapaPage";
import { DatoEnEspera } from "./DatoEnEspera";

/**
 * Con un estudio de 8 distritos y 800 entrevistas, la vista decía "Por elegir" y "Todavía no hay selección" durante
 * los segundos de la lectura. El primer render es ese momento: todavía no hay respuesta del motor.
 */
const FALTA = /Por elegir|Por calcular|Por definir|Por seleccionar|sin distritos confirmados|Todavía no hay/i;

describe("mientras se lee el estudio", () => {
  it.each(["territorio", "poblacion", "muestra", "manzanas", "seleccion"])("la sección %s no dice que falten datos", (seccion) => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/hojas-ruta?seccion=${seccion}`]}>
        <HojasRutaMapaPage />
      </MemoryRouter>,
    );
    expect(html).toContain("Leyendo el estudio");
    expect(html).not.toMatch(FALTA);
  });

  it("si la lectura falló, el dato dice Sin leer y deja de esperar", () => {
    expect(renderToStaticMarkup(<DatoEnEspera fallo />)).toBe("Sin leer");
    expect(renderToStaticMarkup(<DatoEnEspera fallo={false} />)).toContain("pulso-skeleton");
  });
});
