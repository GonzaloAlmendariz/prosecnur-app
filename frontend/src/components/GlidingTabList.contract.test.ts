import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { jsxTags, lineLabel, parseSourcesContaining } from "../test/contractSourceScan";

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

type JsxTag = ts.JsxOpeningLikeElement;

function attribute(tag: JsxTag, name: string): ts.JsxAttribute | undefined {
  return tag.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

function literalAttributeValue(tag: JsxTag, name: string): string | null {
  const attr = attribute(tag, name);
  if (!attr?.initializer) return null;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text.trim();
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    const expression = attr.initializer.expression;
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
      return expression.text.trim();
    }
  }
  return null;
}

function hasNonEmptyAttribute(tag: JsxTag, name: string): boolean {
  const attr = attribute(tag, name);
  if (!attr?.initializer) return false;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text.trim().length > 0;
  return ts.isJsxExpression(attr.initializer) && attr.initializer.expression != null;
}

describe("GlidingTabList navigation contract", () => {
  // El rol solo se reconoce cuando es un literal, así que la palabra `tablist`
  // tiene que aparecer cruda en el archivo: el resto del árbol no se parsea.
  const tablistSources = parseSourcesContaining("tablist");

  // 18 dic 2026: el indicador viaja con el resorte de movimiento.css (solo transform, 220 ms) y ajusta su caja en la
  // curva de salida. Antes: 180 ms con una cúbica propia para las cuatro propiedades.
  test("keeps the spring travel on transform only and the reduced-motion fallback exact", () => {
    const theme = fs.readFileSync(path.join(srcDir, "app", "theme.css"), "utf8");

    expect(theme).toMatch(/transform var\(--motion-dur-base\) var\(--motion-ease-resorte, var\(--motion-ease-out\)\)/);
    expect(theme).toMatch(/width var\(--motion-dur-base\) var\(--motion-ease-out\)/);
    expect(theme).toMatch(/height var\(--motion-dur-base\) var\(--motion-ease-out\)/);
    expect(theme).toMatch(/border-radius var\(--motion-dur-base\) var\(--motion-ease-out\)/);
    expect(theme).not.toMatch(/(width|height) [^;,]*--motion-ease-resorte/);
    expect(theme).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.pulso-gliding-tab-indicator\.is-motion-ready[\s\S]*?transition: none/,
    );
  });

  test("keeps every runtime remeasurement trigger wired", () => {
    const component = fs.readFileSync(path.join(srcDir, "components", "GlidingTabList.tsx"), "utf8");

    expect(component).toContain("new ResizeObserver(scheduleMeasure)");
    expect(component).toContain("new MutationObserver");
    expect(component).toContain('window.addEventListener("resize", scheduleMeasure)');
    expect(component).toContain("[activeKey, itemSelector]");
    expect(component).toMatch(
      /enableMotionFrame = window\.requestAnimationFrame\(\(\) => \{[\s\S]*?setCanAnimate\(true\);[\s\S]*?\}\);/,
    );
  });

  test("measures synchronously on mount before scheduling animated remeasurement", () => {
    const component = fs.readFileSync(path.join(srcDir, "components", "GlidingTabList.tsx"), "utf8");
    const initialWiring = component.slice(
      component.indexOf('window.addEventListener("resize", scheduleMeasure)'),
      component.indexOf("return () =>", component.indexOf('window.addEventListener("resize", scheduleMeasure)')),
    );

    expect(initialWiring).toMatch(
      /window\.addEventListener\("resize", scheduleMeasure\);\s*measure\(\);/,
    );
  });

  test("derives the indicator silhouette from the active item's computed radius", () => {
    const component = fs.readFileSync(path.join(srcDir, "components", "GlidingTabList.tsx"), "utf8");

    expect(component).toMatch(/(?:window\.)?getComputedStyle\(activeItem\)/);
    expect(component).toMatch(/borderRadius/);
  });

  test("inherits the active MODULE_TONES chrome on the main application surface", () => {
    const layout = fs.readFileSync(path.join(srcDir, "app", "Layout.tsx"), "utf8");

    expect(layout).toMatch(
      /const\s+activeModule\s*=\s*PROSECNUR_PRIMARY_ACTIVE_MODULES\s*\.find\(/,
    );
    expect(layout).toMatch(
      /<main[\s\S]*?style=\{activeModule\s*\?\s*moduleChromeVars\(activeModule\)\s*:\s*undefined\}/,
    );
  });

  test("Processing uses link navigation semantics with opt-in roving focus", () => {
    const layout = fs.readFileSync(path.join(srcDir, "app", "Layout.tsx"), "utf8");
    const dock = layout.slice(
      layout.indexOf("function ProcessingPhaseDock("),
      layout.indexOf("function SessionErrorChip("),
    );

    // Desde L15 el dock es el SectionPillbar del kit: la semántica de
    // navegación (links + aria-current, sin tablist) se fija en él.
    expect(dock).toMatch(/<SectionPillbar\b/);
    expect(dock).not.toMatch(/role="tab/);
    // Sin comentarios: el de cabecera nombra `role="tab"` para decir por qué no.
    const pillbar = fs.readFileSync(path.join(srcDir, "components", "SectionPillbar.tsx"), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "");
    expect(pillbar).toMatch(/<GlidingTabList[\s\S]*?mode="nav"/);
    expect(pillbar).not.toMatch(/role="tablist"/);
    expect(pillbar).not.toMatch(/role="tab"/);
    expect(pillbar).not.toMatch(/aria-selected=/);
    expect(pillbar).toMatch(/aria-current=\{activa\s*\?\s*"page"\s*:\s*undefined\}/);
  });

  test("the module switcher keeps links inside a semantic navigation list", () => {
    const layout = fs.readFileSync(path.join(srcDir, "app", "Layout.tsx"), "utf8");
    const switcher = layout.slice(
      layout.indexOf("function ModuleSwitcher("),
      layout.indexOf("function siblingSourceTitle("),
    );

    expect(switcher).toMatch(/<nav[\s\S]*?<ul[^>]*className="pulso-module-dock"[\s\S]*?<li[\s\S]*?<NavLink/);
    expect(switcher).not.toMatch(/<NavLink[\s\S]*?role="listitem"/);
    expect(switcher).toMatch(/aria-current=\{isCurrent\s*\?\s*"page"\s*:\s*undefined\}/);
  });

  test("every literal tablist uses the shared indicator or a justified opt-out", () => {
    const offenders: string[] = [];
    let tablists = 0;

    for (const source of tablistSources) {
      for (const tag of jsxTags(source.sourceFile)) {
        if (literalAttributeValue(tag, "role") !== "tablist") continue;
        tablists += 1;
        const tagName = tag.tagName.getText(source.sourceFile);
        const optedOut = (literalAttributeValue(tag, "data-gliding-opt-out") ?? "").length > 0;
        if (tagName !== "GlidingTabList" && !optedOut) {
          offenders.push(`${lineLabel(source, tag)} <${tagName}>`);
        }
      }
    }

    // Verde por conformidad, no por ausencia: si el barrido dejara de encontrar
    // tablists, este contrato pasaría sin haber comprobado nada.
    expect(tablists, "El barrido tiene que seguir encontrando tablists literales").toBeGreaterThan(0);
    expect(offenders, "Tablists without GlidingTabList or a non-empty data-gliding-opt-out").toEqual([]);
  });

  test("tab roles in migrated files publish a measurable gliding key", () => {
    const offenders: string[] = [];
    let migratedFiles = 0;

    for (const source of tablistSources) {
      const tags = jsxTags(source.sourceFile);
      const hasMigratedTablist = tags.some(
        (tag) =>
          literalAttributeValue(tag, "role") === "tablist" &&
          tag.tagName.getText(source.sourceFile) === "GlidingTabList",
      );
      if (!hasMigratedTablist) continue;
      migratedFiles += 1;

      for (const tag of tags) {
        if (literalAttributeValue(tag, "role") !== "tab") continue;
        const optedOut = (literalAttributeValue(tag, "data-gliding-opt-out") ?? "").length > 0;
        if (!hasNonEmptyAttribute(tag, "data-gliding-key") && !optedOut) {
          offenders.push(`${lineLabel(source, tag)} <${tag.tagName.getText(source.sourceFile)}>`);
        }
      }
    }

    expect(migratedFiles, "El barrido tiene que seguir encontrando archivos migrados").toBeGreaterThan(0);
    expect(offenders, "Tabs without data-gliding-key or a non-empty data-gliding-opt-out").toEqual([]);
  });
});

describe("segmentado del kit", () => {
  test("GlidingTabList trae la hoja del segmentado y la hoja pinta la ficha blanca en el acento del módulo", () => {
    const dir = path.join(srcDir, "components");
    const fuente = fs.readFileSync(path.join(dir, "GlidingTabList.tsx"), "utf8");
    expect(fuente).toContain('import "./kit-segmentado.css";');
    const hoja = fs.readFileSync(path.join(dir, "kit-segmentado.css"), "utf8");
    expect(hoja).toContain("--pulso-gliding-indicator-bg: var(--pulso-surface);");
    expect(hoja).toMatch(/aria-checked="true"\][^{]*\{\s*color: var\(--module-accent, var\(--pulso-primary\)\);/);
    expect(hoja).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
