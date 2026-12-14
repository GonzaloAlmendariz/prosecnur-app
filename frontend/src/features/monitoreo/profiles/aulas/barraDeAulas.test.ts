import { describe, expect, it, vi } from "vitest";
import { construirBarraDeAulas, insigniasDeAulas } from "./barraDeAulas";
import type { MonitoreoAulasDashboard } from "../../../../api/monitoreo";

// L38: un solo «Actualizar ▾»; el viejo «Avance» y «Recalcular sin leer» en su menú.
const base = {
  registros: 3051,
  syncedAt: "2026-09-18T16:42:00",
  generationStatus: "",
  pendienteDeRecalcular: false,
  hayEstado: true,
  cargando: false,
  actualizando: false,
  error: "",
  ocupado: false,
  importado: true,
  tituloActualizar: "Pide las respuestas nuevas",
};

describe("barra de Cursos-horario", () => {
  it("un solo Actualizar que abre el panel, con Recalcular y Releer el avance en el menú", () => {
    const onActualizar = vi.fn();
    const barra = construirBarraDeAulas({ ...base, onActualizar, onRecalcular: vi.fn(), onReleerAvance: vi.fn() });
    expect(barra.actualizar.etiqueta).toBe("Actualizar");
    barra.actualizar.onElegir();
    expect(onActualizar).toHaveBeenCalledOnce();
    expect(barra.otrasActualizaciones?.map((a) => a.etiqueta)).toEqual(["Recalcular sin traer", "Releer el avance"]);
    expect(barra.indicadores[0]).toEqual({ etiqueta: "Registros", valor: "3,051" });
    expect(barra.estado).toEqual({ clave: "al-dia" });
  });

  it("sin plan importado, Actualizar y Recalcular se apagan; corriendo, la píldora lo dice", () => {
    const barra = construirBarraDeAulas({ ...base, importado: false, actualizando: true, onActualizar: vi.fn(), onRecalcular: vi.fn(), onReleerAvance: vi.fn() });
    expect(barra.actualizar.disabled).toBe(true);
    expect(barra.otrasActualizaciones?.[0].disabled).toBe(true);
    expect(barra.otrasActualizaciones?.[1].disabled).toBe(false);
    expect(barra.estado.clave).toBe("actualizando");
  });
});

describe("insigniasDeAulas", () => {
  const tablero = (extra: Record<string, unknown>) => extra as unknown as MonitoreoAulasDashboard;

  it("Control cuenta los titulares por resolver y Avance publica su base", () => {
    const insignias = insigniasDeAulas(tablero({
      refuerzos: { diseno: { sin_resolver: 8 } },
      avance_cuota: { total: { respuestas_validas: 3327, cuota: 2500 } },
    }));
    expect(insignias.control).toEqual({ valor: "8", lectura: "8 titulares por resolver" });
    expect(insignias.avance).toEqual({
      valor: "133.1 %",
      base: "3,327/2,500",
      lectura: "3,327 efectivas que cuentan de una muestra de 2,500",
    });
  });

  it("con lo cubierto de la cuota, el avance cuenta lo mismo que lo que falta", () => {
    // UNSA el 14/12: 2,546 efectivas, pero 2,043 caben en la cuota (faltan 457).
    // La insignia decía 101.8 % con 457 por completar: dos respuestas a la misma
    // pregunta, y la favorable era la que leía el cliente.
    const insignias = insigniasDeAulas(tablero({
      avance_cuota: { total: { respuestas_validas: 2546, cubierto: 2043, cuota: 2500 } },
    }));
    expect(insignias.avance).toEqual({
      valor: "81.7 %",
      base: "2,043/2,500",
      lectura: "2,043 efectivas dentro de la cuota, de una muestra de 2,500",
    });
  });

  it("sin titulares por resolver ni cuota no inventa insignias", () => {
    expect(insigniasDeAulas(tablero({ refuerzos: { diseno: { sin_resolver: 0 } }, avance_cuota: { total: { respuestas_validas: 10 } } }))).toEqual({});
    expect(insigniasDeAulas(null)).toEqual({});
  });

  it("un titular por resolver concuerda en singular", () => {
    expect(insigniasDeAulas(tablero({ refuerzos: { diseno: { sin_resolver: 1 } } })).control).toEqual({ valor: "1", lectura: "1 titular por resolver" });
  });
});

describe("barra de Cursos-horario con lo cubierto de la cuota", () => {
  it("el detalle de Faltan habla de lo que cabe en la cuota, no de las efectivas a secas", () => {
    const dashboard = {
      avance_cuota: {
        eje: { etiqueta: "Facultad" },
        total: { respuestas_validas: 2546, cubierto: 2043, cuota: 2500 },
        facultades: [
          { faculty: "Procesos", cuota: 218, respuestas_validas: 2, brecha: 216, avance_pct: 0.9, estado: "ok" },
          { faculty: "Producción", cuota: 391, respuestas_validas: 266, brecha: 138, avance_pct: 68, estado: "ok" },
          { faculty: "Ciencias Naturales", cuota: 64, respuestas_validas: 1, brecha: 64, avance_pct: 1.6, estado: "ok" },
          { faculty: "Geología", cuota: 112, respuestas_validas: 92, brecha: 21, avance_pct: 82.1, estado: "ok" },
          { faculty: "Arquitectura", cuota: 81, respuestas_validas: 64, brecha: 18, avance_pct: 79, estado: "ok" },
        ],
      },
    } as unknown as MonitoreoAulasDashboard;
    const barra = construirBarraDeAulas({ ...base, dashboard, onActualizar: vi.fn(), onRecalcular: vi.fn(), onReleerAvance: vi.fn() });
    expect(barra.indicadores?.[1]).toEqual({
      etiqueta: "Faltan", valor: "457 de 2,500", tono: "falta",
      detalle: "2,043 efectivas dentro de la cuota, de una muestra de 2,500",
    });
  });
});

describe("barra de Cursos-horario mientras carga", () => {
  it("sin estado los registros dicen «—», no 0", () => {
    const barra = construirBarraDeAulas({ ...base, registros: null, hayEstado: false, cargando: true, onActualizar: vi.fn(), onRecalcular: vi.fn(), onReleerAvance: vi.fn() });
    expect(barra.indicadores?.[0]).toEqual({ etiqueta: "Registros", valor: "—" });
  });

  it("con tablero, la barra dice el eje de cuota y lo que falta, como los otros modos (A5)", () => {
    const dashboard = {
      avance_cuota: {
        eje: { etiqueta: "Facultad" },
        total: { respuestas_validas: 480, cuota: 575 },
        facultades: [
          { faculty: "Derecho", cuota: 300, respuestas_validas: 320, brecha: 0, avance_pct: 106.7, estado: "ok" },
          { faculty: "Letras", cuota: 275, respuestas_validas: 160, brecha: 115, avance_pct: 58.2, estado: "ok" },
        ],
      },
    } as unknown as MonitoreoAulasDashboard;
    const barra = construirBarraDeAulas({ ...base, dashboard, onActualizar: vi.fn(), onRecalcular: vi.fn(), onReleerAvance: vi.fn() });
    expect(barra.indicadores).toEqual([
      { etiqueta: "Eje de cuota", valor: "Facultad" },
      { etiqueta: "Faltan", valor: "115 de 575", tono: "falta", detalle: "480 efectivas que cuentan de una muestra de 575" },
    ]);
  });
});
