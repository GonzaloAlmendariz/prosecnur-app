import fs from "node:fs";
import { normalizarRegistroDeCampanas } from "../api/materialCampanas";
import { REGISTRO_CRUDO, REGISTRO_VACIO_CRUDO } from "../api/materialCampanas.fixture";
import { listoDeLaLista } from "../features/recopiladores/campanas/ListaDeCampanas";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { PROSECNUR_MODULES } from "../lib/modules";

const srcDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

type JsxTag = ts.JsxOpeningLikeElement;

type RouteRoot = {
  sourceFile: ts.SourceFile;
  tag: JsxTag;
};

function parseRoute(relativePath: string): ts.SourceFile {
  const file = path.join(srcDir, relativePath);
  return ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
}

function pageFunctionRoot(
  relativePath: string,
  expectedTag: string,
  functionName?: string,
): RouteRoot {
  const sourceFile = parseRoute(relativePath);
  const component = sourceFile.statements.find(
    (statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) &&
      (functionName
        ? statement.name?.text === functionName
        : statement.modifiers?.some(
          (modifier) => modifier.kind === ts.SyntaxKind.DefaultKeyword,
        ) === true),
  );

  expect(
    component,
    `${relativePath} must keep ${
      functionName ? `a named ${functionName} function` : "a default page function"
    }`,
  ).toBeDefined();

  const rootReturns = component?.body?.statements.filter(ts.isReturnStatement) ?? [];
  const rootReturn = rootReturns[rootReturns.length - 1];
  let expression = rootReturn?.expression;
  while (expression && ts.isParenthesizedExpression(expression)) expression = expression.expression;

  const tag = expression && ts.isJsxElement(expression)
    ? expression.openingElement
    : expression && ts.isJsxSelfClosingElement(expression)
      ? expression
      : undefined;

  expect(tag, `${relativePath} must have a JSX page root`).toBeDefined();
  expect(tag?.tagName.getText(sourceFile), `${relativePath} page root`).toBe(expectedTag);

  return { sourceFile, tag: tag! };
}

function attribute(tag: JsxTag, name: string): ts.JsxAttribute | undefined {
  return tag.attributes.properties.find(
    (property): property is ts.JsxAttribute =>
      ts.isJsxAttribute(property) && property.name.getText() === name,
  );
}

function readinessValue(
  tag: JsxTag,
  name: "auditReady" | "data-audit-ready",
  routeLabel: string,
): ts.Expression | ts.StringLiteral {
  const attr = attribute(tag, name);
  expect(attr, `${routeLabel} root must publish ${name}`).toBeDefined();
  expect(attr?.initializer, `${routeLabel} ${name} must have an explicit semantic value`).toBeDefined();

  if (attr?.initializer && ts.isJsxExpression(attr.initializer)) {
    expect(
      attr.initializer.expression,
      `${routeLabel} ${name} must not use the ambiguous shorthand boolean`,
    ).toBeDefined();
    return attr.initializer.expression!;
  }

  return attr!.initializer as ts.StringLiteral;
}

function visit(node: ts.Node, predicate: (candidate: ts.Node) => boolean): boolean {
  if (predicate(node)) return true;
  let found = false;
  ts.forEachChild(node, (child) => {
    if (!found && visit(child, predicate)) found = true;
  });
  return found;
}

function references(node: ts.Node, name: string): boolean {
  return visit(node, (candidate) => ts.isIdentifier(candidate) && candidate.text === name);
}

function stringValues(node: ts.Node): string[] {
  const values: string[] = [];
  const collect = (candidate: ts.Node) => {
    if (ts.isStringLiteral(candidate) || ts.isNoSubstitutionTemplateLiteral(candidate)) {
      values.push(candidate.text);
    } else if (
      ts.isTemplateHead(candidate) ||
      ts.isTemplateMiddle(candidate) ||
      ts.isTemplateTail(candidate)
    ) {
      values.push(candidate.text);
    }
    ts.forEachChild(candidate, collect);
  };
  collect(node);
  return values;
}

function hasGuardExpression(node: ts.Node): boolean {
  return visit(
    node,
    (candidate) =>
      ts.isConditionalExpression(candidate) ||
      (ts.isBinaryExpression(candidate) &&
        [
          ts.SyntaxKind.AmpersandAmpersandToken,
          ts.SyntaxKind.BarBarToken,
          ts.SyntaxKind.QuestionQuestionToken,
        ].includes(candidate.operatorToken.kind)),
  );
}

function hasNegatedReference(node: ts.Node, name: string): boolean {
  return visit(
    node,
    (candidate) =>
      ts.isPrefixUnaryExpression(candidate) &&
      candidate.operator === ts.SyntaxKind.ExclamationToken &&
      references(candidate.operand, name),
  );
}

function expectSemanticReadiness(
  value: ts.Node,
  routeLabel: string,
  semanticValue: string,
): void {
  const ambiguousValues = stringValues(value).filter(
    (literal) => literal === "true" || literal === "false",
  );
  const isBareBoolean =
    value.kind === ts.SyntaxKind.TrueKeyword || value.kind === ts.SyntaxKind.FalseKeyword;

  expect(
    isBareBoolean,
    `${routeLabel} readiness must identify the route, not use a bare boolean`,
  ).toBe(false);
  expect(
    ambiguousValues,
    `${routeLabel} readiness must not use the ambiguous string literals "true"/"false"`,
  ).toEqual([]);
  expect(stringValues(value), `${routeLabel} semantic readiness key`).toContain(semanticValue);
  expect(hasGuardExpression(value), `${routeLabel} readiness must be guarded by loaded state`).toBe(true);
}

function expectNegatedGuard(value: ts.Node, routeLabel: string, name: string): void {
  expect(
    hasNegatedReference(value, name),
    `${routeLabel} readiness must stay absent while ${name} is truthy`,
  ).toBe(true);
}

function literalClassNames(tag: JsxTag): string[] {
  const className = attribute(tag, "className")?.initializer;
  return className && ts.isStringLiteral(className)
    ? className.text.split(/\s+/).filter(Boolean)
    : [];
}

function terminalReadinessKeys(relativePaths: string[], prefix: string): string[] {
  const keys = relativePaths.flatMap((relativePath) => {
    const source = fs.readFileSync(path.join(srcDir, relativePath), "utf8");
    return [...source.matchAll(/data-audit-ready\s*=\s*(?:"([^"]+)"|\{\s*"([^"]+)"\s*\})/g)]
      .map((match) => match[1] ?? match[2])
      .filter((value) => value.startsWith(prefix));
  });
  return [...new Set(keys)].sort();
}

function terminalReadinessCount(relativePath: string, key: string): number {
  const source = fs.readFileSync(path.join(srcDir, relativePath), "utf8");
  const marker = `data-audit-ready="${key}"`;
  return source.split(marker).length - 1;
}

function hasDirectKeyScope(relativePath: string, names: string[]): boolean {
  const sourceFile = parseRoute(relativePath);
  return visit(sourceFile, (candidate) => {
    if (!ts.isJsxAttribute(candidate) || candidate.name.getText(sourceFile) !== "key") return false;
    const initializer = candidate.initializer;
    if (!initializer || !ts.isJsxExpression(initializer) || !initializer.expression) return false;
    return names.every((name) => references(initializer.expression!, name));
  });
}

function compactExpression(node: ts.Node): string {
  return node.getText().replace(/\s+/g, "");
}

/** Inicializador de un `const <name> = …` de nivel de función, compactado. */
function compactConstInitializer(relativePath: string, name: string): string | null {
  const sourceFile = parseRoute(relativePath);
  let found: string | null = null;
  const walk = (node: ts.Node) => {
    if (
      found === null &&
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name &&
      node.initializer
    ) {
      found = compactExpression(node.initializer);
    }
    ts.forEachChild(node, walk);
  };
  walk(sourceFile);
  return found;
}

/** Atributo JSX de la etiqueta que lleva un `id` literal dado. */
function attributeOfTaggedElement(
  relativePath: string,
  elementId: string,
  attributeName: string,
): string | null {
  const sourceFile = parseRoute(relativePath);
  let found: string | null = null;
  const walk = (node: ts.Node) => {
    if (found === null && (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))) {
      const id = attribute(node, "id")?.initializer;
      if (id && ts.isStringLiteral(id) && id.text === elementId) {
        const attr = attribute(node, attributeName)?.initializer;
        if (attr && ts.isJsxExpression(attr) && attr.expression) {
          found = compactExpression(attr.expression);
        } else if (attr && ts.isStringLiteral(attr)) {
          found = attr.text;
        }
      }
    }
    ts.forEachChild(node, walk);
  };
  walk(sourceFile);
  return found;
}

describe("audit-ready route root contract", () => {
  test("Codificación and Validación keep readiness out of their PageFrame shells", () => {
    const shells = [
      ["Codificación", "features/codificacion/CodificacionPage.tsx"],
      ["Validación", "features/validacion/ValidacionPage.tsx"],
    ] as const;
    const premature = shells.flatMap(([label, relativePath]) => {
      const { tag } = pageFunctionRoot(relativePath, "PageFrame");
      return attribute(tag, "auditReady") ? [label] : [];
    });

    expect(premature, "PageFrame shells publish readiness before their active panel").toEqual([]);
  });

  test("Codificación and Validación expose all exact terminal panel keys", () => {
    expect({
      codificacion: terminalReadinessKeys([
        "features/codificacion/PreguntasLanding.tsx",
        "features/codificacion/CodificarWizard.tsx",
        "features/codificacion/RespuestasCodificador.tsx",
        "features/codificacion/IntegerCodificador.tsx",
        "features/codificacion/AdaptarPane.tsx",
      ], "codificacion-"),
      // ADR 0142, rebanada V2 de P6: cuatro pestañas (Explorar, Reglas, Hallazgos, Cierre). Explorar publica su
      // marca dentro de `ExplorarTab`; Reglas la publica en la pestaña y en las reglas propias que monta.
      validacion: terminalReadinessKeys([
        "features/validacion/tabs/ExplorarTab.tsx",
        "features/validacion/pestanas/PestanaReglas.tsx",
        "features/validacion/pestanas/PestanaHallazgos.tsx",
        "features/validacion/pestanas/PestanaCierre.tsx",
      ], "validacion-"),
    }, "Loaded terminal panels must own the semantic readiness keys").toEqual({
      codificacion: [
        "codificacion-adaptar",
        "codificacion-codificar",
        "codificacion-organizar",
      ],
      validacion: [
        "validacion-cierre",
        "validacion-explorar",
        "validacion-hallazgos",
        "validacion-reglas",
      ],
    });

    expect({
      preguntas: terminalReadinessCount(
        "features/codificacion/PreguntasLanding.tsx",
        "codificacion-organizar",
      ),
      wizard: terminalReadinessCount(
        "features/codificacion/CodificarWizard.tsx",
        "codificacion-codificar",
      ),
      respuestas: terminalReadinessCount(
        "features/codificacion/RespuestasCodificador.tsx",
        "codificacion-codificar",
      ),
      integer: terminalReadinessCount(
        "features/codificacion/IntegerCodificador.tsx",
        "codificacion-codificar",
      ),
      adaptar: terminalReadinessCount(
        "features/codificacion/AdaptarPane.tsx",
        "codificacion-adaptar",
      ),
      explorar: terminalReadinessCount(
        "features/validacion/tabs/ExplorarTab.tsx",
        "validacion-explorar",
      ),
      reglas: terminalReadinessCount(
        "features/validacion/pestanas/PestanaReglas.tsx",
        "validacion-reglas",
      ),
      hallazgos: terminalReadinessCount(
        "features/validacion/pestanas/PestanaHallazgos.tsx",
        "validacion-hallazgos",
      ),
      cierre: terminalReadinessCount(
        "features/validacion/pestanas/PestanaCierre.tsx",
        "validacion-cierre",
      ),
    }, "Terminal marker counts reject duplicates in loading/error branches").toEqual({
      preguntas: 1,
      wizard: 2,
      respuestas: 1,
      integer: 1,
      adaptar: 1,
      explorar: 2,
      reglas: 1,
      hallazgos: 1,
      cierre: 1,
    });
  });

  test("Codificación and Validación remount active panels when their scope changes", () => {
    expect({
      codificacion: hasDirectKeyScope(
        "features/codificacion/CodificacionPage.tsx",
        ["step", "codifActive"],
      ),
      validacion: hasDirectKeyScope(
        "features/validacion/ValidacionPage.tsx",
        ["activeTab", "baseNombre", "version"],
      ),
    }, "Active panel keys must invalidate stale readiness across route/base/version changes").toEqual({
      codificacion: true,
      validacion: true,
    });
  });

  test("Codificación invalidates terminal content while the active base is loading", () => {
    const source = fs.readFileSync(
      path.join(srcDir, "features/codificacion/CodificacionPage.tsx"),
      "utf8",
    );
    const hidesTerminalContent = /\{\s*!codifSource\.loading\s*&&\s*\(\s*<div[\s\S]*?className="pulso-codificacion-panel-body"/.test(
      source,
    );
    const remountsForLoading = hasDirectKeyScope(
      "features/codificacion/CodificacionPage.tsx",
      ["step", "codifActive", "loading"],
    );

    expect(
      hidesTerminalContent || remountsForLoading,
      `Changing base must unmount terminal markers while codifSource.loading; observed ${JSON.stringify({
        hidesTerminalContent,
        remountsForLoading,
      })}`,
    ).toBe(true);
  });

  test("Estado del estudio publica su readiness en el PageFrame y espera a la sesión, al estudio y al cambio de base", () => {
    // `/procesamiento` dejó de redirigir (ADR 0142, D7): es una vista medible y no tiene
    // pestañas, así que la marca va en la raíz. Mientras carga vale `false`, nunca se borra.
    const ruta = "features/procesamiento/estado/EstadoDelEstudioPage.tsx";
    const { tag } = pageFunctionRoot(ruta, "PageFrame");
    const valor = readinessValue(tag, "auditReady", "Estado del estudio");
    expectSemanticReadiness(valor, "Estado del estudio", "procesamiento-estado");
    expect(compactExpression(valor)).toBe('cargando?false:"procesamiento-estado"');
    expect(compactConstInitializer(ruta, "cargando")).toBe(
      '!sesionLeida||lectura.fase==="cargando"||activandoA!==null',
    );
  });

  test("el tablero nuevo publica `tablero` en el PageFrame y espera al documento y a las cifras (ADR 0151, E1)", () => {
    // Las cuatro secciones del tablero nuevo comparten la marca. Mientras se lee el documento o R calcula
    // las cifras de la página vale `false`, nunca se borra; un error de lectura también es un estado final.
    const ruta = "features/dashboard/tablero/TableroModulo.tsx";
    const { tag } = pageFunctionRoot(ruta, "PageFrame");
    const valor = readinessValue(tag, "auditReady", "Tablero");
    expectSemanticReadiness(valor, "Tablero", "tablero");
    expect(compactExpression(valor)).toBe('listo?"tablero":false');
    expect(compactConstInitializer(ruta, "listo")).toContain("!calculando");
    // Diseño abre en el lienzo: un tablero sin páginas recibe la primera al entrar, y hasta entonces no está listo.
    expect(compactConstInitializer(ruta, "listo"), "un tablero sin página abierta no es un estado final").toContain("pagina!==null");
  });

  test("Analítica publishes section readiness in every settled state, empty included", () => {
    // Regresión: la marca solo existía en el pane de Orden de categorías, así que
    // un proyecto que aterrizaba en Analítica sin esa pestaña dejaba la ruta sin
    // readiness y la matriz visual se cortaba con "sin-marca-de-readiness".
    const { tag } = pageFunctionRoot("features/analitica/AnaliticaPage.tsx", "PageFrame");
    expect(
      attribute(tag, "auditReady"),
      "Analítica PageFrame shell publishes readiness before its active panel",
    ).toBeUndefined();

    expect(
      attributeOfTaggedElement(
        "features/analitica/AnaliticaPage.tsx",
        "analitica-panel",
        "data-audit-ready",
      ),
      "Analítica readiness must live on the tabpanel, wired to the guarded expression",
    ).toBe("auditReady");

    expect(
      compactConstInitializer("features/analitica/AnaliticaPage.tsx", "auditReady"),
      "Analítica readiness: empty gate and prep failure are settled states; prep in flight and config not yet hydrated are not",
    ).toBe(
      // Sin el estado de la sesión `prereqOk` es false: no es un vacío terminal.
      '!sesionLeida?undefined'
      + ':!prereqOk?"analitica-vacio"'
      + ':prepBusy?undefined'
      + ':!prepOk?"analitica-preparacion"'
      // U6: sin la config hidratada las pestañas pintan los defaults (p. ej.
      // «Excluidas 0» en el Libro de códigos) y no pueden darse por listas.
      + ':!configHidratada?undefined'
      + ':activeMeta.readinessPropia?undefined'
      + ':`analitica-${active}`',
    );

    // El shell es ancestro del pane. `estadoListo()` ya lee todas las marcas
    // (E15/AD6), pero el pane no publica marca mientras carga: si la sección
    // publicara la suya en ese tramo, sería la única y daría la vista por lista.
    expect(
      terminalReadinessKeys(["features/analitica/panes/OrdenCategoriasPane.tsx"], "analitica-"),
      "The pane that owns its readiness must publish an exact semantic key",
    ).toEqual(["analitica-orden"]);
    expect(
      terminalReadinessCount("features/analitica/panes/OrdenCategoriasPane.tsx", "analitica-orden"),
      "The owning pane must mark both settled branches: loaded and error",
    ).toBe(2);
    // Contrato E4-E7, R4: Comparativos lee la matriz de equivalencias aparte y
    // marca sus tres estados terminales: cargada, sin serie que comparar y error.
    expect(
      terminalReadinessKeys(["features/analitica/panes/ComparativosPane.tsx"], "analitica-"),
      "Comparativos publishes an exact semantic key",
    ).toEqual(["analitica-comparativos"]);
    expect(
      terminalReadinessCount("features/analitica/panes/ComparativosPane.tsx", "analitica-comparativos"),
      "Comparativos marks loaded, empty and error",
    ).toBe(3);
    // ADR 0153, F2.1: Indicadores lee su documento y sus cifras aparte del `preparar`. Publica su marca sin base
    // activa y al fallar la lectura (literales); con el documento leído, solo cuando llegaron las cifras y los usos.
    expect(
      terminalReadinessKeys(["features/analitica/indicadores/PestanaIndicadores.tsx"], "analitica-"),
      "Indicadores publishes an exact semantic key",
    ).toEqual(["analitica-indicadores"]);
    expect(
      terminalReadinessCount("features/analitica/indicadores/PestanaIndicadores.tsx", "analitica-indicadores"),
      "Indicadores marks no base and error as literal settled states",
    ).toBe(2);
    expect(
      fs.readFileSync(path.join(srcDir, "features/analitica/indicadores/PestanaIndicadores.tsx"), "utf8"),
      "Indicadores waits for every figure before declaring the catalog ready",
    ).toContain('data-audit-ready={cifrasPendientes ? false : "analitica-indicadores"}');
  });

  test("Material de campo delegates its exact directional readiness to the shell", () => {
    // ADR 0111: la ruta monta el despachador de campañas, que elige la vista. En la prueba de vidrio
    // lo envuelve `ZonaVidrio`, que solo pone un contexto y no añade nodos al DOM.
    const { sourceFile: pagina, tag: zona } = pageFunctionRoot(
      "features/recopiladores/RecopiladoresPage.tsx",
      "ZonaVidrio",
    );
    const hijos = ts.isJsxOpeningElement(zona) && ts.isJsxElement(zona.parent)
      ? zona.parent.children.filter((hijo) => !ts.isJsxText(hijo) || hijo.getText(pagina).trim() !== "")
      : [];
    expect(hijos.map((hijo) => (ts.isJsxSelfClosingElement(hijo) ? hijo.tagName.getText(pagina) : hijo.getText(pagina))))
      .toEqual(["MaterialCampoShell"]);
    const { tag } = pageFunctionRoot(
      "features/recopiladores/RecopiladoresShell.tsx",
      "PageFrame",
      "RecopiladoresShell",
    );
    expect(
      literalClassNames(tag),
      "Recopiladores audit marker must live on PageFrame.rec-page",
    ).toContain("rec-page");

    const value = readinessValue(tag, "auditReady", "Recopiladores");
    expectSemanticReadiness(value, "Recopiladores", "material-campo/aulas/");
    // `seccionCargando` es parte del contrato desde 1eff7b4c: Materiales se
    // declaraba lista mientras leía su plantilla semántica, y el QA medía un
    // panel de carga como si fuera la superficie final. La readiness espera a
    // las DOS cargas —la del shell y la de la sección— antes de publicarse.
    expect(compactExpression(value), "Recopiladores exact directional readiness and polarity").toBe(
      "loading||seccionCargando?false:`material-campo/aulas/${direction.seccion}/${direction.pestana}`",
    );
  });

  test("la lista de campañas y el correo abierto publican su propia readiness (ADR 0111)", () => {
    const lista = pageFunctionRoot(
      "features/recopiladores/campanas/ListaDeCampanas.tsx",
      "PageFrame",
      "ListaDeCampanas",
    );
    expect(literalClassNames(lista.tag)).toContain("rec-page");
    expect(compactExpression(readinessValue(lista.tag, "auditReady", "Campañas"))).toBe(
      "listoDeLaLista(registro,carga)",
    );
    const correo = pageFunctionRoot(
      "features/recopiladores/campanas/CampanaCorreoShell.tsx",
      "PageFrame",
      "CampanaCorreoShell",
    );
    // ADR 0155 §1: cada pestaña de Origen, Material, Revisión y Entrega publica la
    // suya cuando terminó su propia carga.
    expect(compactExpression(readinessValue(correo.tag, "auditReady", "Correo"))).toBe(
      "listo?`material-campo/correo/${seccion}/${pestana}`:false",
    );
  });

  test("la lista publica `material-campo/campanas` y su vacío como vacío", () => {
    expect(listoDeLaLista(null, "cargando")).toBe(false);
    expect(listoDeLaLista(normalizarRegistroDeCampanas(REGISTRO_CRUDO), "lista")).toBe("material-campo/campanas");
    expect(listoDeLaLista(normalizarRegistroDeCampanas(REGISTRO_VACIO_CRUDO), "lista")).toBe("vacio:sin-campanas");
    expect(listoDeLaLista(null, "error")).toBe("vacio:error-campanas");
  });

});
