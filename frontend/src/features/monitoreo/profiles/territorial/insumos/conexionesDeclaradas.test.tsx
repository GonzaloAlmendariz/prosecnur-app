import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FuenteDeConexion, MuestraDeCampo } from "./FuenteDeConexion";
import type { FuenteDelTablero } from "./conexionesTablero";

// M10, C1 en Insumos › Conexiones: las tarjetas de cifras de cada fuente y de
// la muestra de campo son pares y el runner las marcaba `geometry-undeclared`
// (cuatro grupos en cada viewport). Cada fila declara su grupo `equal`.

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
  it("cada fuente declara su fila de cifras con un grupo propio", () => {
    const campo = renderToStaticMarkup(<FuenteDeConexion fuente={FUENTE} conRotulo={false} ocupado={false} onAdministrar={() => {}} />);
    const ocurrencias = renderToStaticMarkup(<FuenteDeConexion fuente={{ ...FUENTE, clave: "ocurrencias" }} conRotulo={false} ocupado={false} />);
    expect(gruposDe(campo)).toEqual(["territorial-conexiones-cifras-campo"]);
    expect(gruposDe(ocurrencias)).toEqual(["territorial-conexiones-cifras-ocurrencias"]);
  });

  it("la muestra de campo declara las suyas", () => {
    const html = renderToStaticMarkup(
      <MuestraDeCampo cifras={FUENTE.cifras} muestraEnviada={null} onAbrirHojas={() => {}} onReenviar={() => {}} />,
    );
    expect(gruposDe(html)).toEqual(["territorial-conexiones-cifras-muestra"]);
  });

  it("la acción de administrar no termina en puntos suspensivos", () => {
    const html = renderToStaticMarkup(<FuenteDeConexion fuente={FUENTE} conRotulo={false} ocupado={false} onAdministrar={() => {}} />);
    expect(html).toContain("Releer ficha o cambiar formulario");
    expect(html).not.toContain("…");
  });
});
