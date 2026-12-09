import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { MuestraDeCampo, TablaDeConexiones } from "./FuenteDeConexion";
import type { FuenteDelTablero } from "./conexionesTablero";

// M10, C1 en Insumos › Conexiones: las tarjetas de cifras de cada fuente y de
// la muestra de campo son pares y el runner las marcaba `geometry-undeclared`
// (cuatro grupos en cada viewport). La muestra declara su grupo `equal`; las
// fuentes pasaron a tabla (N13, 09-12) y luego a una tarjeta de conexión por
// fuente (rediseño de Insumos, 09-12).

const FUENTE: FuenteDelTablero = {
  clave: "campo",
  titulo: "Formulario de Campo",
  icono: "kobo",
  estado: "Conectada",
  tono: "success",
  discreta: false,
  formulario: "Encuesta de campo",
  formularioEnMayusculas: false,
  metadatos: "",
  cifras: [
    { id: "respuestas", rotulo: "Respuestas", valor: "1,697" },
    { id: "cuentan", rotulo: "Cuentan", valor: "1,283" },
  ],
  tira: null,
  traer: true,
  administrar: true,
};

function gruposDe(html: string): string[] {
  return [...html.matchAll(/<dl class="pulso-cifras-tarjeta"[^>]*data-qa-geometry-group="([^"]+)"[^>]*data-qa-geometry-contract="equal"/g)].map((m) => m[1]);
}

describe("Conexiones declara sus cifras", () => {
  it("una tarjeta de conexión por fuente, con su cifra", () => {
    const html = renderToStaticMarkup(
      <TablaDeConexiones fuentes={[FUENTE, { ...FUENTE, clave: "ocurrencias", traer: false, administrar: false }]} ocupado={false} onAdministrar={() => {}} />,
    );
    expect(html.match(/<article [^>]*data-fuente=/g)).toHaveLength(2);
    expect(html).toContain("1,697");
    expect(html).toContain('aria-label="Fuentes del proyecto"');
    expect(html.match(/aria-label="Releer ficha o cambiar formulario/g)).toHaveLength(1);
  });

  it("la muestra de campo declara las suyas", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><MuestraDeCampo cifras={FUENTE.cifras} muestraEnviada={null} onAbrirHojas={() => {}} onReenviar={() => {}} /></MemoryRouter>,
    );
    expect(gruposDe(html)).toEqual(["territorial-conexiones-cifras-muestra"]);
  });

  it("la acción de administrar no termina en puntos suspensivos", () => {
    const html = renderToStaticMarkup(<TablaDeConexiones fuentes={[FUENTE]} ocupado={false} onAdministrar={() => {}} />);
    expect(html).toContain("Releer ficha o cambiar formulario");
    expect(html).not.toContain("…");
  });
});
