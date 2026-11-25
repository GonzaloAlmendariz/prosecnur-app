/**
 * La forma y los grupos de comparar de una entrada (contrato comparar-guardar-publicar, 2.2 y 2.3; tests 1 a 3 de 11.1):
 * cada valor que la regla no admite falla con `E_TABLERO_INVALIDO` y su campo, como en R; un documento sin las claves se
 * lee con las dos en `null`; las listas cerradas son las de R.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { FIXTURE_TABLERO } from "../recorridos/recorridosDePrueba";
import { normalizarTablero } from "./normalizar";
import { CLAVES_ENTRADA } from "./normalizarEscena";
import { FORMAS_COMPARAR } from "./tipos";

type Crudo = { recorridos: { pasos: { id: string; estado?: { comparar: string | null }; encuadre?: { bloques: Record<string, unknown>[] } }[] }[] };
const crudo = (): Crudo => JSON.parse(readFileSync(FIXTURE_TABLERO, "utf8")) as Crudo;
const aqui = path.dirname(fileURLToPath(import.meta.url));
const ESCENAS_R = readFileSync(path.resolve(aqui, "../../../../../../api/R/dashboard_tablero_escenas.R"), "utf8");
const vectorDeR = (nombre: string): string[] => {
  const m = ESCENAS_R.match(new RegExp(`\\n${nombre.replace(".", "\\.")} <- c\\(([\\s\\S]*?)\\)\\n`));
  return [...(m?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1]);
};

/** El documento con la primera entrada de la escena que compara cambiada. */
function conEntrada(cambio: Record<string, unknown>, comparar?: string | null): unknown {
  const d = crudo();
  const paso = d.recorridos[0].pasos.find((p) => p.id === "e_dos_lado");
  if (!paso?.encuadre || !paso.estado) throw new Error("falta e_dos_lado en el fixture");
  paso.encuadre.bloques[0] = { ...paso.encuadre.bloques[0], ...cambio };
  if (comparar !== undefined) paso.estado.comparar = comparar;
  return d;
}

const falla = (doc: unknown) => {
  try {
    normalizarTablero(doc);
  } catch (e) {
    return e as { code?: string; campo?: string | null };
  }
  return null;
};

describe("forma y grupos de comparar en la entrada", () => {
  it("cada valor que la regla no admite falla con su campo", () => {
    expect(falla(conEntrada({ comparar_forma: "ruleta" }))).toMatchObject({ code: "E_TABLERO_INVALIDO", campo: "encuadre.bloques.comparar_forma" });
    for (const grupos of ["1", ["1"], ["1", "1"], ["1", ""], Array.from({ length: 13 }, (_, i) => String(i + 1))]) {
      expect(falla(conEntrada({ comparar_grupos: grupos })), JSON.stringify(grupos)).toMatchObject({ code: "E_TABLERO_INVALIDO", campo: "encuadre.bloques.comparar_grupos" });
    }
    // Sin comparar, la escena no lleva forma ni grupos de comparar.
    expect(falla(conEntrada({ comparar_forma: "puntos", comparar_grupos: null }, null))).toMatchObject({ code: "E_TABLERO_INVALIDO", campo: "encuadre.bloques.comparar_forma" });
    expect(falla(conEntrada({ comparar_forma: null, comparar_grupos: ["1", "2"] }, null))).toMatchObject({ code: "E_TABLERO_INVALIDO", campo: "encuadre.bloques.comparar_grupos" });
  });

  it("los valores válidos se leen tal cual; un código numérico como texto", () => {
    const t = normalizarTablero(conEntrada({ comparar_forma: "donas", comparar_grupos: [1, "3"] }));
    const e = t.recorridos[0].pasos.find((p) => p.id === "e_dos_lado")?.escena;
    expect(e?.encuadre.bloques[0]).toMatchObject({ comparar_forma: "donas", comparar_grupos: ["1", "3"] });
  });

  it("un documento sin las claves se lee con las dos en null", () => {
    const d = conEntrada({});
    const paso = (d as Crudo).recorridos[0].pasos.find((p) => p.id === "e_dos_lado");
    for (const b of paso?.encuadre?.bloques ?? []) {
      delete b.comparar_forma;
      delete b.comparar_grupos;
    }
    const e = normalizarTablero(d).recorridos[0].pasos.find((p) => p.id === "e_dos_lado")?.escena;
    for (const b of e?.encuadre.bloques ?? []) expect(b).toMatchObject({ comparar_forma: null, comparar_grupos: null });
  });

  it("las claves de la entrada y las formas de comparar son las de R", () => {
    expect([...CLAVES_ENTRADA]).toEqual(vectorDeR(".TABLERO_CLAVES_ENTRADA"));
    expect([...FORMAS_COMPARAR]).toEqual(vectorDeR("TABLERO_FORMAS_COMPARAR"));
  });
});
