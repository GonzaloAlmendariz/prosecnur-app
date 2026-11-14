// G11 de la segunda pasada de Gráficos (2026-11-14): la vista de Láminas más fina. El título del informe no se fuerza a
// mayúsculas y, si viene así, va más liviano; los avisos son advertencia, nunca error; la barra no lleva versalitas; el
// numeral de la miniatura no pesa más que ella; el respaldo de la tira dice su pregunta; el riel nombra cada pestaña.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ContextTabRail } from "../../../components/ContextTabRail";
import { PESTANAS_GRAFICOS } from "../pestanaGraficos";
import { EstadoAplicado, TituloBarra, tituloDeBarra, tonoDelChipAvisos } from "./BarraLaminas";
import { ContenidoMiniatura } from "./miniaturas/ContenidoMiniatura";
import type { LaminaEnEstructura } from "./modeloEstructura";
import type { Slide } from "../../../api/graficos";

const aqui = dirname(fileURLToPath(import.meta.url));
const css = (archivo: string) => readFileSync(resolve(aqui, archivo), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regla = (hoja: string, selector: string) => {
  const i = hoja.indexOf(`${selector} {`);
  return i < 0 ? "" : hoja.slice(i, hoja.indexOf("}", i));
};

describe("título del informe en la barra", () => {
  it("un título en mayúsculas se marca para ir más liviano, sin cambiar su texto", () => {
    const t = "ESTUDIO DE OPINIÓN SOBRE EL SERVICIO EDUCATIVO DE LA UNIVERSIDAD";
    expect(tituloDeBarra(t)).toEqual({ texto: t, enMayusculas: true });
  });

  it("un título normal o una sigla corta no se marcan", () => {
    expect(tituloDeBarra("Estudio de opinión 2026").enMayusculas).toBe(false);
    expect(tituloDeBarra("ACNUR").enMayusculas).toBe(false);
    expect(tituloDeBarra("Informe").enMayusculas).toBe(false);
  });

  it("lleva el texto entero en su title y no se transforma por CSS", () => {
    const t = "ESTUDIO DE OPINIÓN SOBRE EL SERVICIO EDUCATIVO DE LA UNIVERSIDAD";
    const html = renderToStaticMarkup(<TituloBarra titulo={t} />);
    expect(html).toContain(`title="${t}"`);
    expect(html).toContain("is-mayusculas");
    const hoja = css("barraLaminas.css");
    expect(regla(hoja, ".pulso-f6-barra-titulo")).not.toMatch(/text-transform/);
    expect(regla(hoja, ".pulso-f6-barra-titulo.is-mayusculas")).toMatch(/font-weight:\s*var\(--pulso-weight-(regular|medium)\)/);
  });
});

describe("tono del chip de avisos", () => {
  it("un aviso que bloquea es advertencia del kit, no error", () => {
    expect(tonoDelChipAvisos("bloquea")).toBe("warn");
    expect(tonoDelChipAvisos("avisa")).toBe("neutral");
    expect(tonoDelChipAvisos("quieto")).toBe("neutral");
    expect(css("barraLaminas.css")).not.toMatch(/pulso-f6-barra-avisos[^{]*\{[^}]*--pulso-danger/);
  });
});

describe("estado Aplicado", () => {
  it("se lee en castellano normal, sin versalitas, y el estado sigue anunciándose", () => {
    const html = renderToStaticMarkup(<EstadoAplicado estado="saved" />);
    expect(html).toContain(">Aplicado<");
    expect(html).toContain('role="status"');
    expect(html).not.toMatch(/>Aplicado<[\s\S]*>Aplicado</);
    expect(regla(css("barraLaminas.css"), ".pulso-f6-barra-guardado")).not.toMatch(/uppercase/);
  });
});

describe("versalitas fuera de la vista", () => {
  it("ni el antetítulo de la maqueta ni el nombre de la sección en la tira van en mayúsculas forzadas", () => {
    expect(regla(css("maquetaLamina.css"), ".pulso-f6-maqueta-ante")).not.toMatch(/uppercase/);
    expect(regla(css("tiraMiniaturas.css"), ".pulso-f6-tira-rotulo")).not.toMatch(/uppercase/);
  });
});

describe("numeral de la miniatura", () => {
  it("sin placa oscura: no usa el color del texto como fondo", () => {
    const num = regla(css("tiraMiniaturas.css"), ".pulso-f6-miniatura-num");
    expect(num).not.toBe("");
    expect(num).not.toMatch(/background:[^;]*--pulso-text\b/);
    expect(num).not.toMatch(/--pulso-nav-selected-fg/);
  });
});

describe("respaldo de la miniatura", () => {
  const slide = { id: "s1", tipo: "p_slide_1_grafico", payload: {} } as unknown as Slide;
  const lamina = (texto: string): LaminaEnEstructura => ({
    id: "s1", posicion: 1, tipo: "p_slide_1_grafico", titulo: "Características", tipoLabel: "Un gráfico", ranuras: 1,
    ranurasLlenas: 1, antetituloHeredado: null, subtitulo: { texto, mas: 0 },
  });

  it("mientras no llega la imagen dice su pregunta, así dos láminas del mismo tipo no se ven iguales", () => {
    const a = renderToStaticMarkup(<ContenidoMiniatura vista="esqueleto" src={null} slide={slide} lamina={lamina("Los docentes se mantienen actualizados")} />);
    const b = renderToStaticMarkup(<ContenidoMiniatura vista="esqueleto" src={null} slide={slide} lamina={lamina("La carga de trabajo permite investigar")} />);
    expect(a).toContain("pulso-f6-miniatura-respaldo");
    expect(a).toContain("Los docentes se mantienen actualizados");
    expect(a).not.toBe(b);
  });

  it("con la imagen real no hay respaldo", () => {
    const html = renderToStaticMarkup(<ContenidoMiniatura vista="imagen" src="/x.png" slide={slide} lamina={lamina("P")} />);
    expect(html).not.toContain("pulso-f6-miniatura-respaldo");
  });
});

describe("riel de vistas de Gráficos", () => {
  it("cada pestaña lleva su nombre como nombre accesible y como texto del tooltip", () => {
    const html = renderToStaticMarkup(
      <ContextTabRail ariaLabel="Pestañas de gráficos" activeKey={PESTANAS_GRAFICOS[0].key} items={PESTANAS_GRAFICOS}
        panelId="graficos-panel" tabId={(k) => `graficos-tab-${k}`} onChange={() => undefined} />,
    );
    for (const p of PESTANAS_GRAFICOS) {
      expect(p.label.trim()).not.toBe("");
      expect(html).toMatch(new RegExp(`aria-label="${p.label}[".]`));
      expect(html).toMatch(new RegExp(`data-rail-tooltip="${p.label}`));
    }
    expect(html).toContain('aria-selected="true"');
  });
});
