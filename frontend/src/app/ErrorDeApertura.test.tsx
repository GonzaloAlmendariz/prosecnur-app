import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

import { avisoDeApertura, ErrorDeApertura } from "./ErrorDeApertura";

describe("aviso de error al abrir un proyecto", () => {
  test("archivo que no existe: causa primero, ruta aparte y código al final", () => {
    const aviso = avisoDeApertura("[E_PULSO_NOT_FOUND] No existe el archivo: proj/percepcion.pulso");
    expect(aviso.causa).toBe("No se encontró el archivo del proyecto.");
    expect(aviso.ruta).toBe("proj/percepcion.pulso");
    expect(aviso.codigo).toBe("E_PULSO_NOT_FOUND");
    const html = renderToStaticMarkup(<ErrorDeApertura error="[E_PULSO_NOT_FOUND] No existe el archivo: proj/percepcion.pulso" />);
    expect(html.indexOf("No se encontró")).toBeLessThan(html.indexOf("E_PULSO_NOT_FOUND"));
    expect(html).not.toContain("[E_");
  });

  test("otro error: el mensaje sin el código delante", () => {
    const aviso = avisoDeApertura("[E_PULSO_INVALID] El archivo no es un proyecto válido");
    expect(aviso).toEqual({ causa: "El archivo no es un proyecto válido", detalle: "", ruta: "", codigo: "E_PULSO_INVALID" });
  });
});
