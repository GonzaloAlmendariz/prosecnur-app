import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const territorialDir = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(territorialDir, "..", "..", "monitoreo.css"), "utf8");
const profileCss = fs.readFileSync(path.join(territorialDir, "territorialProfile.css"), "utf8");

function ruleBody(selector: string, source = css): string {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return source.match(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}

function mediaRuleBodies(maxWidth: number, selector: string, source = css): string[] {
  const marker = `@media (max-width: ${maxWidth}px)`;
  const bodies: string[] = [];
  let start = source.indexOf(marker);
  while (start >= 0) {
    const nextMedia = source.indexOf("@media ", start + marker.length);
    const section = source.slice(start, nextMedia < 0 ? undefined : nextMedia);
    const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    bodies.push(...Array.from(
      section.matchAll(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`, "g")),
      (match) => match[1] ?? "",
    ));
    start = source.indexOf(marker, start + marker.length);
  }
  return bodies;
}

describe("Territorial: geometría por capacidad", () => {
  // La tabla, el acordeón y la ficha de contexto de Modelo, las tarjetas de distrito, la franja demográfica y Ritmo del
  // Avance ejecutivo se rediseñaron y ningún componente pinta ya sus clases (16 nov 2026). Sus reglas se borraron de
  // las dos hojas del perfil y de monitoreo.css, junto con la mini tabla de encuestadores; si una vuelve, vuelve con el
  // componente que la usa y sale de esta lista.
  test("las clases retiradas de Modelo y del Avance ejecutivo no vuelven a las hojas del perfil ni a monitoreo.css", () => {
    const escala = fs.readFileSync(path.join(territorialDir, "escalaDeSuperficies.css"), "utf8");
    const retiradas = /\.(mon-territorial-route-(table|accordion|context)-[\w-]+|mon-territorial-(route|enumerator)-mini-table|mon-territorial-exec-(district|distribution|sex)[\w-]*|mon-territorial-exec-demographics[\w-]*|mon-territorial-demographic-[\w-]+|mon-territorial-rhythm-[\w-]+|mon-territorial-tab-panel--rhythm|mon-advance-daily-table[\w-]*)(?![\w-])/g;
    const enHojas = [...css.matchAll(retiradas), ...profileCss.matchAll(retiradas), ...escala.matchAll(retiradas)].map((m) => m[0]);
    expect(enHojas).toEqual([]);
    // El detector reconoce lo que prohíbe y deja pasar las vecinas vivas de nombre parecido.
    expect(".mon-territorial-route-table-card{}".match(retiradas)).toHaveLength(1);
    expect(".mon-territorial-exec-demographics-grid{} .mon-territorial-enumerator-mini-table{}".match(retiradas)).toHaveLength(2);
    expect([
      ".mon-territorial-route-coverage-context{} .mon-territorial-map-context-block{} .mon-advance-daily-mini{}",
      ".mon-territorial-route-table th{} .mon-field-occurrences-rhythm-side{} .mon-phone-quota-rhythm-kpis{}",
      ".mon-territorial-exec-commandbar{} .mon-territorial-exec-canvas{} .mon-territorial-enumerator-table{}",
    ].join(" ").match(retiradas)).toBeNull();
  });

  test("iguala el par lateral de Fuentes/Filtro y libera el alto al apilar", () => {
    const desktop = ruleBody(".mon-territorial-source-workgrid--filter");
    const desktopCards = ruleBody(
      ".mon-territorial-source-workgrid--filter > .mon-territorial-source-card:not(.mon-territorial-filter-config-summary)",
    );
    const stacked = mediaRuleBodies(1180, ".mon-territorial-source-workgrid--filter");
    const stackedCards = mediaRuleBodies(
      1180,
      ".mon-territorial-source-workgrid--filter > .mon-territorial-source-card:not(.mon-territorial-filter-config-summary)",
    );

    expect(desktop).toMatch(/align-items:\s*stretch;/);
    expect(desktopCards).toMatch(/align-self:\s*stretch;/);
    expect(stacked.some((body) => (
      /grid-template-columns:\s*1fr;/.test(body) && /align-items:\s*start;/.test(body)
    ))).toBe(true);
    expect(stackedCards.some((body) => /align-self:\s*start;/.test(body))).toBe(true);
  });

  test("mantiene una capacidad compacta común para filas de distrito", () => {
    const compactRows = mediaRuleBodies(1420, ".mon-field-occurrences-district-row");
    const compactDescriptions = mediaRuleBodies(1420, ".mon-field-occurrences-district-name span");
    const districtCanvas = ruleBody(".mon-stage--ocurrencias .mon-field-occurrences-overview.is-distritos");

    expect(compactRows.some((body) => /height:\s*256px;/.test(body))).toBe(true);
    expect(compactDescriptions.some((body) => (
      /-webkit-line-clamp:\s*2;/.test(body) && /overflow:\s*hidden;/.test(body)
    ))).toBe(true);
    expect(districtCanvas).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\);/);
    expect(districtCanvas).toMatch(/grid-template-areas:\s*"districts";/);
  });
});
