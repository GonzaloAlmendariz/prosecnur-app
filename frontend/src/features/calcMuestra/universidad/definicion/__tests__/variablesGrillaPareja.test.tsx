/**
 * Checklist datos aulas 2026-11-15, ítem 2 (Variables): la grilla se ve pareja.
 * - Las categorías de una tarjeta se acotan a un número fijo de filas y el
 *   resto se resume en "+N": una columna con veinte facultades no estira su
 *   fila de la grilla.
 * - Mientras se lee la columna, la tarjeta conserva el esqueleto de la llena
 *   (las mismas filas, vacías) y no colapsa a una línea.
 * - Las tarjetas de una sección comparten alto (contrato equal) y el detalle
 *   absorbe el sobrante dentro de la tarjeta.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraWorkspaceVariableMapping } from "../../../../../api/client";
import { VariableMapCard } from "../VariableMapCard";
import { FILAS_DE_CATEGORIAS, cifrasDeTarjeta, type ResumenDeVariable } from "../variablesPerfil";

const base = {
  role: "faculty",
  label: "Facultad",
  source_role: "base_madre",
  column: "",
  required: true,
  description: "Facultad del estudiante.",
} as unknown as CalcMuestraWorkspaceVariableMapping;

function perfilCon(n: number): ResumenDeVariable {
  return {
    estado: "leida",
    unidad: "estudiantes",
    hoja: "HOJA_A",
    categorias: Array.from({ length: n }, (_, i) => ({ clave: `Facultad ${i + 1}`, n: 100 - i })),
    restantes: 0,
    numerica: null,
    total: 1000,
    suma: 900,
  } as unknown as ResumenDeVariable;
}

function tarjeta(props: Partial<Parameters<typeof VariableMapCard>[0]>) {
  return renderToStaticMarkup(
    <VariableMapCard
      base={base}
      valueType="categorica"
      columns={["Facultad"]}
      suggested="Facultad"
      confirmedColumn="Facultad"
      selectValue="Facultad"
      categories={[]}
      numeric={null}
      hasFrame
      flash={false}
      onSelect={() => undefined}
      onConfirm={() => undefined}
      onClear={() => undefined}
      {...props}
    />,
  );
}

const filasDe = (html: string) => (html.match(/class="cmv2-defi-var-cat( |")/g) ?? []).length;

describe("Variables: grilla pareja (datos aulas, 2)", () => {
  it("las categorías se acotan a un número fijo de filas y el resto va en +N", () => {
    const cifras = cifrasDeTarjeta({
      role: "faculty", valueType: "categorica", categories: [], perfil: perfilCon(20), numeric: null,
    });
    expect(cifras.chips).toHaveLength(FILAS_DE_CATEGORIAS);
    expect(cifras.mas).toBe(20 - FILAS_DE_CATEGORIAS);
    const html = tarjeta({ perfil: perfilCon(20) });
    expect(filasDe(html)).toBe(FILAS_DE_CATEGORIAS);
    expect(html).toContain(`+${20 - FILAS_DE_CATEGORIAS}`);
  });

  it("leyendo la columna, la tarjeta conserva el esqueleto de la llena", () => {
    const html = tarjeta({ leyendo: true });
    expect(html).toContain("Leyendo la columna.");
    expect(html).toMatch(/class="cmv2-defi-var-cats" data-esqueleto="true"/);
    expect((html.match(/cmv2-defi-var-cat-hueco/g) ?? []).length).toBe(FILAS_DE_CATEGORIAS);
  });

  it("las tarjetas de una sección comparten alto y el detalle absorbe el sobrante", () => {
    const css = readFileSync(resolve(__dirname, "../variablesGrilla.css"), "utf8");
    const regla = (sel: string) => {
      const re = new RegExp(`(^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "g");
      return [...css.matchAll(re)].map((m) => m[2]).join("\n");
    };
    expect(regla(".cmv2-defi-var-grid")).toMatch(/grid-auto-rows\s*:\s*1fr/);
    expect(regla(".cmv2-defi-var-grid")).not.toMatch(/align-items\s*:\s*start/);
    expect(regla(".cmv2-defi-var-detail")).toMatch(/flex\s*:\s*1/);
  });

  it("la grilla se declara equal en el markup (C1)", () => {
    const src = readFileSync(resolve(__dirname, "../DefVariablesTab.tsx"), "utf8");
    expect(src).toMatch(/data-qa-geometry-group=\{`calc-variable-\$\{seccion\.id\}`\}\s*data-qa-geometry-contract="equal"/);
  });
});
