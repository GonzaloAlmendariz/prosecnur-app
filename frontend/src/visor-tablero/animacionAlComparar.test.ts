/**
 * El visor lee `tema.animacion_comparar` del `tablero.json` del paquete (contrato E3, 22.2): el publicado anima igual
 * que la app. El paquete de prueba no trae la clave (vale vuelo); con ella, la lleva tal cual.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { animacionAlComparar } from "../features/dashboard/tablero/modelo/normalizar";
import { abrirPaquete, ArchivoAusente, type LectorDeArchivos } from "./origenPaquete";

const RAIZ = path.join(__dirname, "fixtures", "paquete-con-escenas");
const crudo = (ruta: string): unknown => JSON.parse(readFileSync(path.join(RAIZ, ruta), "utf8"));

/** Lector sobre el fixture con el tema cambiado; lo que no está es un archivo ausente, como un 404. */
const lector =
  (tema: Record<string, unknown> | null): LectorDeArchivos =>
  async (ruta) => {
    if (ruta === "tablero.json") {
      const t = crudo(ruta) as Record<string, unknown>;
      return tema === null ? t : { ...t, tema };
    }
    try {
      return crudo(ruta);
    } catch {
      throw new ArchivoAusente(ruta);
    }
  };

describe("animación al comparar en el visor", () => {
  it("un paquete sin la clave anima con vuelo", async () => {
    const p = await abrirPaquete(lector(null));
    expect(p.tablero.tema).not.toHaveProperty("animacion_comparar");
    expect(animacionAlComparar(p.tablero.tema)).toBe("vuelo");
  });

  it("un paquete con la clave anima con la del tablero", async () => {
    const p = await abrirPaquete(lector({ modo: "claro", animacion_comparar: "division" }));
    expect(animacionAlComparar(p.tablero.tema)).toBe("division");
    expect(p.tablero.tema.animacion_comparar).toBe("division");
  });
});
