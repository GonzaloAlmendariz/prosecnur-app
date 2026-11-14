// @vitest-environment happy-dom
// C-01 (segunda pasada): al reabrir un proyecto de una base, la tarjeta decía
// "Sin fuente registrada" y "Sin conteo" mientras `GET /api/estudio` todavía no
// respondía (o si fallaba), con 1,000 respuestas cargadas. Una lectura pendiente
// no es una ausencia.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { coleccionDeUnaBase, type LecturaDeRegistro } from "./basesModel";
import { TarjetaDeBase } from "./TarjetaDeBase";

const sesion = (lectura: LecturaDeRegistro) => ({
  tieneFormulario: true,
  tieneRespuestas: true,
  registrada: null,
  respuestasSubidas: null,
  columnasSubidas: null,
  lectura,
});

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(lectura: LecturaDeRegistro) {
  const base = coleccionDeUnaBase(sesion(lectura)).bases[0];
  act(() => root.render(<TarjetaDeBase base={base} enfocada={null} onEnfocar={() => undefined} />));
  return host.textContent ?? "";
}

describe("TarjetaDeBase con la base única sin leer", () => {
  test("mientras lee no afirma que falten la fuente ni el conteo", () => {
    const texto = pintar("leyendo");
    expect(texto).not.toContain("Sin conteo");
    expect(texto).not.toContain("Sin fuente registrada");
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  test("si la lectura falla dice la causa y no que no haya conteo", () => {
    const texto = pintar("error");
    expect(texto).not.toContain("Sin conteo");
    expect(texto).not.toContain("Sin fuente registrada");
    expect(texto).toContain("No se pudo leer la base");
  });

  test("con la lectura terminada y sin registro, sí dice que no hay conteo", () => {
    const texto = pintar("lista");
    expect(texto).toContain("Sin conteo");
    expect(texto).toContain("Sin fuente registrada");
  });
});
