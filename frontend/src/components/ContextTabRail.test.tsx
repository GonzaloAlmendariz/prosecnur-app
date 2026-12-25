import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Table2, Upload } from "../vendor/lucide-react";
import { ContextTabRail, type ContextTabRailItem } from "./ContextTabRail";

type TestTab = "preparar" | "base";

const ITEMS: readonly ContextTabRailItem<TestTab>[] = [
  {
    key: "preparar",
    label: "Preparar",
    description: "Formulario y respuestas",
    icon: Upload,
  },
  {
    key: "base",
    label: "Ver base",
    description: "Respuestas cargadas",
    icon: Table2,
    disabled: true,
  },
];

describe("ContextTabRail", () => {
  it("emite el contrato ARIA y data-nav sin estados de finalización", () => {
    const html = renderToStaticMarkup(
      <ContextTabRail
        ariaLabel="Pestañas de carga"
        activeKey="preparar"
        items={ITEMS}
        panelId="carga-panel"
        tabId={(key) => `carga-tab-${key}`}
        onChange={vi.fn()}
      />,
    );

    expect(html).toContain('<aside class="pulso-context-tab-rail" aria-label="Pestañas de carga">');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('aria-orientation="vertical"');
    expect(html).toContain('id="carga-tab-preparar"');
    expect(html).toContain('aria-controls="carga-panel"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('data-nav-item=""');
    expect(html).toContain('data-nav-shape="row"');
    expect(html).toContain('data-nav-state="selected"');
    expect(html).toContain('data-rail-tooltip="Preparar\nFormulario y respuestas"');
    expect(html).toContain('id="carga-tab-base"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('disabled=""');
    expect(html).not.toContain("is-done");
    expect(html).not.toContain("badge");
  });

  it("separa un grupo de pestañas sin crear pestañas nuevas ni romper el riel sin grupos", () => {
    type ConGrupo = "bases" | "revision" | "formulario" | "respuestas";
    const conGrupo: readonly ContextTabRailItem<ConGrupo>[] = [
      { key: "bases", label: "Bases", icon: Upload },
      { key: "revision", label: "Revisión", icon: Upload },
      { key: "formulario", label: "Formulario", icon: Table2, grupo: "Consulta" },
      { key: "respuestas", label: "Respuestas", icon: Table2, grupo: "Consulta" },
    ];
    const render = (showLabels: boolean) => renderToStaticMarkup(
      <ContextTabRail
        ariaLabel="Pestañas de carga"
        activeKey="bases"
        items={conGrupo}
        panelId="carga-panel"
        tabId={(key) => `carga-tab-${key}`}
        onChange={vi.fn()}
        showLabels={showLabels}
      />,
    );
    const iconOnly = render(false);
    // Un solo separador, justo antes de la primera pestaña del grupo, fuera del árbol accesible.
    expect(iconOnly.match(/data-rail-grupo=/g)).toHaveLength(1);
    expect(iconOnly).toMatch(/aria-hidden="true" data-rail-grupo="Consulta"><\/span><button id="carga-tab-formulario"/);
    expect(iconOnly.match(/role="tab"/g)).toHaveLength(4);
    expect(iconOnly).not.toContain("pulso-context-tab-group-label");
    expect(render(true)).toContain('<span class="pulso-context-tab-group-label">Consulta</span>');

    const sinGrupos = renderToStaticMarkup(
      <ContextTabRail
        ariaLabel="Pestañas de carga"
        activeKey="preparar"
        items={ITEMS}
        panelId="carga-panel"
        tabId={(key) => `carga-tab-${key}`}
        onChange={vi.fn()}
      />,
    );
    expect(sinGrupos).not.toContain("pulso-context-tab-group");
  });

  it("mantiene icon-only por defecto y muestra etiquetas solo con opt-in", () => {
    const iconOnlyHtml = renderToStaticMarkup(
      <ContextTabRail
        ariaLabel="Pestañas de carga"
        activeKey="preparar"
        items={ITEMS}
        panelId="carga-panel"
        tabId={(key) => `carga-tab-${key}`}
        onChange={vi.fn()}
      />,
    );
    const labeledHtml = renderToStaticMarkup(
      <ContextTabRail
        ariaLabel="Pestañas de carga"
        activeKey="preparar"
        items={ITEMS}
        panelId="carga-panel"
        tabId={(key) => `carga-tab-${key}`}
        onChange={vi.fn()}
        showLabels
      />,
    );

    expect(iconOnlyHtml).not.toContain("pulso-context-tab-label");
    expect(labeledHtml).toContain('<span class="pulso-context-tab-label">Preparar</span>');
    expect(labeledHtml).toContain('<span class="pulso-context-tab-label">Ver base</span>');
  });

  it("mantiene los destinos densos alcanzables y el track en el ancho canónico", () => {
    const css = fs.readFileSync(path.join(__dirname, "ContextTabRail.css"), "utf8");

    expect(css).toMatch(
      /:root (?:\.pulso-context-tab-layout){4}\s*\{[\s\S]*?grid-template-columns:\s*var\(--pulso-rail-compressed-width\)/,
    );
    expect(css).toMatch(
      /\.pulso-context-tab-list\s*\{[\s\S]*?overflow-y:\s*auto/,
    );
    expect(css).toContain("scrollbar-width: none");
    expect(css).toContain(".pulso-context-tab-list::-webkit-scrollbar");
    expect(css).toContain(".pulso-context-tab-tooltip");
    expect(css).toMatch(
      /\.pulso-context-tab-layout\s*>\s*\.pulso-context-tab-rail\s*\{[\s\S]*?border-right:\s*1px solid var\(--pulso-border\)/,
    );
    const footerCard = css.match(/\.pulso-context-tab-rail-meta\s*>\s*span\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(footerCard).toContain("min-height: calc(var(--pulso-nav-item-height) + 18px)");
    expect(footerCard).toContain("border: 1px solid color-mix(");
    expect(footerCard).toContain("border-radius: var(--pulso-radius-chip)");
    expect(footerCard).toContain("background:");
    expect(css).toMatch(
      /\.pulso-context-tab-rail-meta \.mon-rail-sync-time\s*\{[\s\S]*?display:\s*block/,
    );
    // Lo que este contrato protege es que la cápsula quepa en el rail
    // comprimido sin romperse, y que lo haga SIN bajar del piso de 10px de la
    // escala tipográfica. Antes fijaba `font-size: 7px`, que era el precio de
    // meter el año: a ese tamaño la fecha dejaba de leerse. Quitado el año
    // —vive en el `title`—, `23/07` entra a 10px en 39px de ancho.
    expect(css).toMatch(
      /\.pulso-context-tab-rail-meta \.mon-rail-sync-date\s*\{[\s\S]*?font-size:\s*1[0-9]px[\s\S]*?white-space:\s*nowrap/,
    );
    expect(css).toMatch(
      /\.pulso-context-tab-item:hover:not\(:active\)\s*\{\s*transform:\s*none;/,
    );
  });

  it("con nombres, el ancho desde el que se ven es el mismo en el CSS y en el globo, y el nombre no se corta", () => {
    const css = fs.readFileSync(path.join(__dirname, "ContextTabRail.css"), "utf8");
    const tsx = fs.readFileSync(path.join(__dirname, "ContextTabRail.tsx"), "utf8");
    const umbral = tsx.match(/LABELED_RAIL_MEDIA_QUERY = "(.+)"/)?.[1] ?? "";
    expect(umbral).toBe("(min-width: 1180px)");
    const desde = css.indexOf(`@media ${umbral}`);
    expect(desde).toBeGreaterThan(-1);
    expect(css.slice(desde)).toContain("grid-template-columns: var(--pulso-rail-named-width)");
    // Un nombre cortado con puntos suspensivos no dice qué abre la pestaña: pasa a dos líneas.
    const reglas = [...css.slice(desde).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((r) => /-tab-label\b/.test(r[1]));
    expect(reglas.length).toBeGreaterThan(0);
    expect(reglas.some((r) => /ellipsis|nowrap/.test(r[2]))).toBe(false);
  });
});
