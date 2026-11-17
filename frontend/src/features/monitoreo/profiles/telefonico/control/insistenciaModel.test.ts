import { describe, expect, it } from "vitest";
import type { MonitoreoAcreditacionReports } from "../../../../../api/client";
import {
  FILTROS_INICIALES,
  conDiasAlCorte,
  diasDesde,
  siglaDeCuota,
  escalaDeIntentos,
  filtrarCola,
  responsablesPorAlerta,
  telefonosPorCaso,
} from "../../../core/colaDeInsistenciaModel";
import { casosDeCola, chipsDeInsistencia, estadoDeInsistencia, repartoDelEquipo, responsablesDeCola } from "./insistenciaModel";

function fila(codigo: string, responsable: string, intentos: number | "", status = "No contesta", extra: Record<string, unknown> = {}) {
  return {
    CodPulso: codigo,
    Responsable: responsable,
    "Sin asignar": responsable === "Sin asignar",
    Status: status,
    Intentos: intentos,
    Fecha: "2026-07-02",
    "Observación": "",
    "Variable cuota": "Sede",
    Cuota: "SJL",
    efectiva_kobo: false,
    dias_sin_registro: 25,
    "Criterio cola": "Vocabulario del proyecto",
    ...extra,
  };
}

function reportes(bloques: Array<{ id: string; rows: Array<Record<string, unknown>> }>): MonitoreoAcreditacionReports {
  return {
    schema: "test",
    generated_at: "",
    reference_tabs: [],
    sheets: [{ id: "monitoreo_telefonico", title: "Telefónico", blocks: bloques.map((b) => ({ ...b, title: b.id, columns: [] })) }],
  } as unknown as MonitoreoAcreditacionReports;
}

const cola = [
  fila("PDM1376", "Op-09", 3, "Contactar después", { "Observación": "durante la mañana" }),
  fila("PDM1372", "Op-09", 3),
  fila("PDM1385", "Op-09", 2, "Contactar después"),
  fila("PDM1409", "Op-09", 1),
  fila("PDM1885", "Op-09", 1, "No contesta", { efectiva_kobo: "TRUE" }),
  fila("PDM1999", "Op-09", ""),
  fila("PDM2001", "Op-15", 2),
];

describe("Control › Insistencia del telefónico", () => {
  it("lee el bloque normalizando vacíos y booleanos", () => {
    const casos = casosDeCola(cola);
    expect(casos).toHaveLength(7);
    expect(casos.find((caso) => caso.codigo === "PDM1999")?.intentos).toBeNull();
    expect(casos.find((caso) => caso.codigo === "PDM1885")?.efectivaKobo).toBe(true);
    // La observación sale literal, sin recortes.
    expect(casos[0].observacion).toBe("durante la mañana");
    // Sin las columnas propias, no hay teléfono ni origen que mostrar.
    expect(casos[0].ordenTelefono).toBeNull();
    expect(casos[0].origen).toBeNull();
  });

  it("pone primero lo urgente: el mismo día, el caso menos intentado; sin dato de intentos cuenta como cero", () => {
    const casos = casosDeCola(cola);
    const orden = filtrarCola(casos, { ...FILTROS_INICIALES, responsable: "Op-09" }).map((caso) => caso.intentos);
    expect(orden).toEqual([null, 1, 1, 2, 3, 3]);
    const porFecha = filtrarCola(casos, { ...FILTROS_INICIALES, orden: "resultado" }).map((caso) => caso.status);
    expect(porFecha[0]).toBe("Contactar después");
  });

  it("por defecto, el último intento más antiguo va primero aunque tenga más intentos que uno reciente", () => {
    const casos = casosDeCola([
      fila("RECIENTE", "Op-01", 1, "No contesta", { Fecha: "2026-07-10" }),
      fila("VIEJO", "Op-01", 4, "No contesta", { Fecha: "2026-07-01" }),
      fila("VIEJO-POCO", "Op-01", 1, "No contesta", { Fecha: "2026-07-01" }),
      fila("SIN-FECHA", "Op-01", 1, "No contesta", { Fecha: "" }),
    ]);
    expect(filtrarCola(casos, FILTROS_INICIALES).map((caso) => caso.codigo)).toEqual(["VIEJO-POCO", "VIEJO", "RECIENTE", "SIN-FECHA"]);
    expect(filtrarCola(casos, { ...FILTROS_INICIALES, orden: "menos-intentos" }).map((caso) => caso.codigo))
      .toEqual(["VIEJO-POCO", "RECIENTE", "SIN-FECHA", "VIEJO"]);
  });

  it("lista primero a quien no barre su lista aunque tenga pocos casos en cola", () => {
    const base = { sinAsignar: false, yaEfectivas: 0, sinDato: 0 };
    const lista = responsablesPorAlerta([
      { ...base, nombre: "Normal", enCola: 50, promedio: 4, porLlamar: 10, intensidad: "en" },
      { ...base, nombre: "Poco", enCola: 40, promedio: 1.2, porLlamar: 12, intensidad: "bajo" },
      { ...base, nombre: "NoBarre", enCola: 9, promedio: 4, porLlamar: 72, intensidad: "en" },
      { ...base, nombre: "Otro", enCola: 45, promedio: 3.8, porLlamar: 8, intensidad: "en" },
    ]);
    expect(lista.map((item) => item.nombre)).toEqual(["NoBarre", "Poco", "Normal", "Otro"]);
    // El orden lleva su causa, que la fila muestra a la vista.
    expect(lista.map((item) => item.causa)).toEqual(["no-barre", "insiste-poco", null, null]);
  });

  it("lista primero a quien insiste menos que el equipo y después por casos en cola", () => {
    const lista = responsablesPorAlerta([
      { nombre: "Mucho", sinAsignar: false, enCola: 50, yaEfectivas: 0, promedio: 8, sinDato: 0, porLlamar: 0, intensidad: "sobre" },
      { nombre: "Media", sinAsignar: false, enCola: 60, yaEfectivas: 0, promedio: 4, sinDato: 0, porLlamar: 0, intensidad: "en" },
      { nombre: "Poco", sinAsignar: false, enCola: 20, yaEfectivas: 0, promedio: 1.2, sinDato: 0, porLlamar: 0, intensidad: "bajo" },
    ]);
    expect(lista.map((item) => item.nombre)).toEqual(["Poco", "Media", "Mucho"]);
  });

  it("oculta las efectivas en Kobo cuando se pide", () => {
    const casos = casosDeCola(cola);
    expect(filtrarCola(casos, { ...FILTROS_INICIALES, ocultarEfectivas: true }).some((caso) => caso.efectivaKobo)).toBe(false);
  });

  it("dice la escala de intentos de la cola en una frase", () => {
    const casos = filtrarCola(casosDeCola(cola), { ...FILTROS_INICIALES, responsable: "Op-09" });
    expect(escalaDeIntentos(casos)).toBe("6 casos: 2 con 3 intentos, 1 con 2, 2 con 1 y 1 sin dato");
    const muchos = casosDeCola([fila("A", "Op-03", 18), fila("B", "Op-03", 12), fila("C", "Op-03", 6), fila("D", "Op-03", 2)]);
    expect(escalaDeIntentos(muchos)).toBe("4 casos: 2 con 10 intentos o más, 1 con 5 a 9 y 1 con 1 a 4");
  });

  it('califica la insistencia frente a la mediana del equipo y deja "Sin asignar" fuera', () => {
    const responsables = responsablesDeCola([
      { Responsable: "Op-01", "Sin asignar": false, "Casos en cola": 2, "Ya efectivas en Kobo": 0, "Promedio intentos": 4, "Sin dato de intentos": 0, "Por llamar": 1 },
      { Responsable: "Op-02", "Sin asignar": false, "Casos en cola": 10, "Ya efectivas en Kobo": 1, "Promedio intentos": 2, "Sin dato de intentos": 0, "Por llamar": 5 },
      { Responsable: "Op-03", "Sin asignar": false, "Casos en cola": 8, "Ya efectivas en Kobo": 0, "Promedio intentos": 1, "Sin dato de intentos": 0, "Por llamar": 0 },
      { Responsable: "Sin asignar", "Sin asignar": true, "Casos en cola": 0, "Ya efectivas en Kobo": 0, "Promedio intentos": "", "Sin dato de intentos": 0, "Por llamar": 12 },
    ]);
    expect(responsables.map((item) => item.intensidad)).toEqual(["sobre", "en", "bajo", null]);
    const reparto = repartoDelEquipo(responsables, reportes([{ id: "no_barridos_responsable", rows: [
      { Responsable: "Sin responsable", "Casos asignados": 1197 },
      { Responsable: "Op-01", "Casos asignados": 53 },
      { Responsable: "Op-02", "Casos asignados": 100 },
    ] }]));
    expect(reparto).toEqual({ porLlamarAsignados: 6, repartidos: 153, equipo: 3 });
  });

  it('sin el bloque en el corte dice "Preparando", no una cola vacía', () => {
    expect(estadoDeInsistencia(reportes([{ id: "resumen_telefonico", rows: [] }])).clave).toBe("preparando");
    expect(estadoDeInsistencia(null).clave).toBe("sin-hoja");
    expect(chipsDeInsistencia(reportes([{ id: "cola_insistencia", rows: cola }]))).toEqual([
      "7 casos por rellamar",
      "1 ya es efectiva en la plataforma",
    ]);
  });

  it("las columnas propias aparecen sólo si la hoja las trae", () => {
    const casos = casosDeCola([fila("MVH0037", "Op-03", 18, "Contactar después", { OrdenTelefono: 4, NumTelefonos: 4, Origen: "Listado" })]);
    expect(casos[0].ordenTelefono).toBe(4);
    expect(casos[0].origen).toBe("Listado");
    expect(telefonosPorCaso(casos)).toEqual([{ telefonos: 4, casos: 1 }]);
  });

  it("los días sin registro no restan mal con fechas posteriores al corte", () => {
    expect(diasDesde(25)).toBe("hace 25 días");
    expect(diasDesde(0)).toBe("el día del corte");
    expect(diasDesde(-3)).toBe("después del corte");
  });

  it("cuenta los días sin registro contra el corte, no contra el día del armado", () => {
    const [caso] = conDiasAlCorte(casosDeCola([fila("PDM1385", "Op-09", 2)]), "2026-07-27T09:04:00");
    expect(caso.diasSinRegistro).toBe(25);
  });

  it("la columna de cuota usa la sigla entre paréntesis si el valor la trae", () => {
    expect(siglaDeCuota("San Juan de Lurigancho (SJL)")).toBe("SJL");
    expect(siglaDeCuota("Cercado de Lima")).toBeNull();
  });
});
