// @vitest-environment happy-dom
// H10 de la oleada 5: en Entrega (Medida de cada variable, Formulario final) y en el Libro de
// códigos, Calculada, Fecha y Confirmación iban en texto plano junto a fichas de color. Todos los
// tipos llevan la misma ficha; los que no tienen color propio, la neutra.
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { tipoDeVariable } from "../datos/modeloDeVariables";
import { FichaDeTipo } from "./FichaDeTipo";

const marcado = (tipo_xlsform: string) => {
  const tipo = tipoDeVariable({ tipo_xlsform, dummy_parent: null });
  return renderToStaticMarkup(<FichaDeTipo tono={tipo.tono} nombre={tipo.nombre} />);
};

describe("ficha del tipo de pregunta", () => {
  it("todos los tipos llevan la anatomía de la ficha del kit", () => {
    for (const t of ["select_one x", "integer", "text", "calculate", "date", "acknowledge", "geopoint", "time"]) {
      expect(marcado(t), t).toContain('class="pulso-ficha-pregunta');
    }
  });

  it("los tipos sin color propio van en la ficha neutra, con su nombre", () => {
    expect(marcado("calculate")).toContain('data-tipo="neutro"');
    expect(marcado("calculate")).toContain(">Calculada<");
    expect(marcado("date")).toContain(">Fecha<");
    expect(marcado("acknowledge")).toContain(">Confirmación<");
    expect(marcado("select_one x")).toContain('data-tipo="unica"');
  });

  it("ninguna vista del tipo deja un tipo en texto plano", () => {
    const raiz = path.resolve(__dirname, "..");
    for (const archivo of ["MetadatosEditor.tsx", "entrega/XlsformFinal.tsx", "libro/PanelDelLibro.tsx", "datos/FilaDeVariable.tsx"]) {
      const fuente = fs.readFileSync(path.join(raiz, archivo), "utf8");
      expect(fuente, archivo).not.toMatch(/className="(libro-tipo|datos-tipo-neutro)"/);
      expect(fuente, archivo).toContain("<FichaDeTipo");
    }
  });
});
