/**
 * ADR 0169 §4: un traspaso entre módulos enlaza a una vista que existe.
 *
 * Material de campo recibe la muestra de Cálculo de muestra y de Hojas de ruta y le entrega el campo a Monitoreo. Cada
 * traspaso es un enlace a la vista exacta del otro módulo: si esa vista cambia de sección, el enlace abre otra cosa sin
 * dar error. Aquí se leen las direcciones escritas a mano (un href literal o un objeto de `serializarDireccion`) y se
 * comprueba que su modo, su sección y su pestaña siguen en el manifiesto.
 */
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { lineLabel, parseSourcesContaining, type ParsedSource } from "../../test/contractSourceScan";
import { parsearDireccionDesdeHref, type DireccionProsecnur } from "./direccion";
import { hijosDe, nodoPorClave } from "./manifiesto";

const MODULOS = ["material-campo", "monitoreo", "calc-muestra", "hojas-ruta"];

type Escrita = { donde: string; direccion: Pick<DireccionProsecnur, "modulo" | "modo" | "seccion" | "pestana"> };

/** Un objeto `{ modulo: "monitoreo", seccion: … }` con todos sus niveles literales; con uno calculado no se juzga. */
function direccionDelObjeto(nodo: ts.ObjectLiteralExpression): Escrita["direccion"] | null {
  const niveles: Record<string, string> = {};
  for (const p of nodo.properties) {
    const clave = p.name && ts.isIdentifier(p.name) ? p.name.text : "";
    if (!["modulo", "modo", "seccion", "pestana"].includes(clave)) continue;
    if (!ts.isPropertyAssignment(p) || !ts.isStringLiteralLike(p.initializer)) return null;
    niveles[clave] = p.initializer.text;
  }
  return niveles.modulo ? niveles as Escrita["direccion"] : null;
}

function escritasEn(source: ParsedSource): Escrita[] {
  const halladas: Escrita[] = [];
  const visitar = (nodo: ts.Node) => {
    if (ts.isStringLiteralLike(nodo) && MODULOS.some((m) => nodo.text.startsWith(`/${m}?`))) {
      const direccion = parsearDireccionDesdeHref(nodo.text);
      if (direccion) halladas.push({ donde: `${lineLabel(source, nodo)} → ${nodo.text}`, direccion });
    }
    if (ts.isCallExpression(nodo) && ts.isIdentifier(nodo.expression) && nodo.expression.text === "serializarDireccion") {
      const objeto = nodo.arguments[0];
      const direccion = objeto && ts.isObjectLiteralExpression(objeto) ? direccionDelObjeto(objeto) : null;
      if (direccion) halladas.push({ donde: `${lineLabel(source, nodo)} → ${JSON.stringify(direccion)}`, direccion });
    }
    ts.forEachChild(nodo, visitar);
  };
  visitar(source.sourceFile);
  return halladas;
}

/** Llega si el manifiesto tiene esa vista. Sin modo, basta con que la tenga alguno de los modos del módulo. */
function llega({ modulo, modo, seccion, pestana }: Escrita["direccion"]): boolean {
  const resto = [seccion, pestana].filter(Boolean) as string[];
  const bases = modo ? [`${modulo}/${modo}`] : [modulo, ...hijosDe(modulo).filter((n) => n.nivel === "modo").map((n) => n.clave)];
  return bases.some((base) => nodoPorClave([base, ...resto].join("/")) !== null);
}

describe("enlaces entre módulos", () => {
  test("reconoce una vista vigente y una que cambió de sección", () => {
    expect(llega({ modulo: "material-campo", modo: "aulas", seccion: "salida", pestana: "paquetes" })).toBe(true);
    expect(llega({ modulo: "material-campo", modo: "aulas", seccion: "revision", pestana: "paquetes" })).toBe(false);
  });

  test("las direcciones escritas a mano abren una vista que existe", { timeout: 30_000 }, () => {
    const fuentes = new Map<string, ParsedSource>();
    [...MODULOS.map((m) => `/${m}?`), "serializarDireccion("].forEach((marca) =>
      parseSourcesContaining(marca, [".ts", ".tsx"]).forEach((s) => fuentes.set(s.relative, s)));
    const escritas = [...fuentes.values()].flatMap(escritasEn).filter((e) => MODULOS.includes(e.direccion.modulo));
    expect(escritas.length).toBeGreaterThan(30);
    expect(escritas.filter((e) => !llega(e.direccion)).map((e) => e.donde)).toEqual([]);
  });
});
