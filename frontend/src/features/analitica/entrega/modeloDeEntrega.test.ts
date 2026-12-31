import { describe, expect, it } from "vitest";

import type { SessionState } from "../../../api/core";
import {
  causaDeLaFicha,
  cifrasDeEntrega,
  entregablesDelEstudio,
  estadoDeEntregable,
  estadoDelFormato,
  notaDeArchivo,
  gruposDeEntrega,
  rotuloDeEstado,
} from "./modeloDeEntrega";

const sesion = (marcas: Partial<SessionState>) => marcas as SessionState;

describe("entregables de Analítica › Entrega", () => {
  it("siguen el orden del prototipo en tres grupos y el comparativo solo con serie", () => {
    const conSerie = entregablesDelEstudio({ conComparativo: true });
    expect(conSerie.map((e) => e.id)).toEqual(["base-final", "script", "libro", "formulario", "ficha", "frecuencias", "cruces", "comparativo"]);
    expect(gruposDeEntrega(conSerie).map((g) => [g.grupo, g.entregables.length])).toEqual([["base", 2], ["documentacion", 3], ["tablas", 3]]);
    expect(entregablesDelEstudio({ conComparativo: false }).some((e) => e.id === "comparativo")).toBe(false);
  });

  it("dicen su estado solo cuando el motor publica un indicador que se apaga", () => {
    const s = sesion({ analitica_codebook_ok: true, analitica_frecuencias_ok: false });
    expect(estadoDeEntregable("libro", s)).toBe("generado");
    expect(estadoDeEntregable("frecuencias", s)).toBe("por-generar");
    // La base final y el script no tienen indicador que se apague: sin estado, no "por generar".
    expect(estadoDeEntregable("base-final", s)).toBeNull();
    expect(estadoDeEntregable("script", s)).toBeNull();
    expect(estadoDeEntregable("libro", null)).toBeNull();
  });

  it("los que no tienen indicador cuentan como generados si su archivo está junto al proyecto, con su fecha", () => {
    const s = sesion({
      analitica_codebook_ok: false,
      entregables_en_carpeta: {
        script: { archivo: "DEMO_Script_de_replicacion_09_12_26.R", fecha: "2026-12-09T15:00:00Z" },
        libro: { archivo: "DEMO_Libro_de_codigos_09_12_26.xlsx", fecha: "2026-12-09T15:00:00Z" },
      },
    });
    expect(estadoDeEntregable("script", s)).toBe("generado");
    expect(notaDeArchivo("script", s)).toBe("Junto al proyecto, 9 dic");
    expect(estadoDeEntregable("base-final", s)).toBeNull();
    // El libro tiene indicador: apagado manda aunque haya un archivo viejo.
    expect(estadoDeEntregable("libro", s)).toBe("por-generar");
    expect(notaDeArchivo("libro", s)).toBeNull();
  });

  it("la base final dice por formato lo que ya está junto al proyecto, como su fila de la lista", () => {
    const sav = { archivo: "DEMO_Datos_09_12_26.sav", fecha: "2026-12-09T15:00:00Z" };
    const s = sesion({ entregables_en_carpeta: { "base-final": sav, "base-final.sav": sav } });
    expect(estadoDeEntregable("base-final", s)).toBe("generado");
    expect(estadoDelFormato("sav", s)).toBe("generado");
    expect(estadoDelFormato("csv", s)).toBeNull();
    expect(estadoDelFormato("sav", null)).toBeNull();
  });

  it("cuentan sobre la lista visible: generados, por generar y sin estado suman el total", () => {
    const todos = entregablesDelEstudio({ conComparativo: true });
    const s = sesion({ analitica_codebook_ok: true, analitica_cruces_ok: true, analitica_ficha_tecnica_ok: false, analitica_frecuencias_ok: false });
    expect(cifrasDeEntrega(todos, s)).toEqual({ total: 8, generados: 2, porGenerar: 2, sinEstado: 4 });
    expect(cifrasDeEntrega(todos, null)).toEqual({ total: 8, generados: 0, porGenerar: 0, sinEstado: 8 });
    const sinSerie = entregablesDelEstudio({ conComparativo: false });
    const c = cifrasDeEntrega(sinSerie, sesion({ analitica_codebook_ok: true, analitica_ficha_tecnica_ok: true, analitica_cruces_ok: true }));
    expect(c).toEqual({ total: 7, generados: 3, porGenerar: 1, sinEstado: 3 });
    expect(c.generados + c.porGenerar + c.sinEstado).toBe(sinSerie.length);
  });

  it("el rótulo del estado sale de una sola función, el mismo en la lista y en los archivos", () => {
    expect(rotuloDeEstado("generado")).toBe("Generado");
    expect(rotuloDeEstado("por-generar")).toBe("Por generar");
    expect(rotuloDeEstado(null)).toBeNull();
  });

  it("la ficha dice cuántos campos faltan, con su número", () => {
    expect(causaDeLaFicha(12, 9)).toBe("Faltan 3 campos por completar");
    expect(causaDeLaFicha(12, 11)).toBe("Falta 1 campo por completar");
    expect(causaDeLaFicha(12, 12)).toBeNull();
    expect(causaDeLaFicha(null, null)).toBeNull();
  });
});
