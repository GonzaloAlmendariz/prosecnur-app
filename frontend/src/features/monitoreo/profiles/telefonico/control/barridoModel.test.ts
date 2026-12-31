import { describe, expect, it } from "vitest";
import type { MonitoreoAcreditacionReports, MonitoreoStateRule } from "../../../../../api/client";
import { construirBarrido, fechaDeColumna, llamadosPorFecha, sinContactoTrasIntentos } from "./barridoModel";
import { clasificadorDeStatus } from "./familiasDelCliente";

function reportes(bloques: Record<string, Array<Record<string, unknown>>>): MonitoreoAcreditacionReports {
  return {
    schema: "test",
    generated_at: "",
    reference_tabs: [],
    sheets: [{
      id: "monitoreo_telefonico",
      title: "Telefónico",
      blocks: Object.entries(bloques).map(([id, rows]) => ({ id, title: id, columns: [], rows })),
    }],
  } as unknown as MonitoreoAcreditacionReports;
}

// El vocabulario de ACNUR PDM tal como lo guarda el proyecto.
const REGLAS: MonitoreoStateRule[] = [
  { id: "a", label: "", final_state: "complete", priority: 1, stop_contact: false, outcome_values: ["efectivo", "completo"] },
  { id: "b", label: "", final_state: "pending", priority: 2, stop_contact: false, outcome_values: ["no_barrido", "contactar_despues"] },
  { id: "c", label: "", final_state: "refusal", priority: 3, stop_contact: false, outcome_values: ["rechazo"] },
  { id: "d", label: "", final_state: "non_effective", priority: 4, stop_contact: false, outcome_values: ["no_contesta", "apagado", "numero_suspendido"] },
];

describe("Control › Barrido del telefónico", () => {
  it("agrupa los status del cliente por la familia de su regla y marca los que no tienen", () => {
    const clasificar = clasificadorDeStatus(REGLAS);
    expect(clasificar("No contesta")).toEqual({ familia: "reintentable", conRegla: true, porRegla: false });
    expect(clasificar("Contactar después")).toEqual({ familia: "reintentable", conRegla: true, porRegla: false });
    expect(clasificar("Colgó / Cortó la llamada")).toEqual({ familia: "reintentable", conRegla: false, porRegla: false });
    expect(clasificar("No existe el número")).toEqual({ familia: "terminal", conRegla: false, porRegla: false });
    expect(clasificar("No efectivo / No beneficiario")).toEqual({ familia: "terminal", conRegla: false, porRegla: false });
    expect(clasificar("Encuesta parcial")).toEqual({ familia: "parcial", conRegla: false, porRegla: false });
    expect(clasificar("No barrido").familia).toBe("sin-llamar");
    // Medios de Vida: su regla declara que el rechazo cierra. Es Terminal y se rotula.
    const cierra = clasificadorDeStatus([{ id: "r", label: "", final_state: "refusal", priority: 1, stop_contact: true, outcome_values: ["rechazo"] }]);
    expect(cierra("Rechazo")).toEqual({ familia: "terminal", conRegla: true, porRegla: true });
    // Una efectiva que también cierra el contacto sigue siendo efectiva (RMS ficticio).
    const efectivaQueCierra = clasificadorDeStatus([{ id: "e", label: "", final_state: "complete", priority: 1, stop_contact: true, outcome_values: ["Efectivo"] }]);
    expect(efectivaQueCierra("Efectivo").familia).toBe("efectiva");
  });

  it("une las fechas tecleadas de dos formas y aparta las de otro año", () => {
    const { porFecha, otraFecha } = llamadosPorFecha([
      { Estado: "No barrido", "2/07/2026": 11, "Sin fecha": 1654, Total: 1665 },
      { Estado: "Efectivo", "1/07/2026": 87, "2026-07-01": 3, "30/06/2026": 22, "30/06/2020": 1, "Sin fecha": 4, Total: 117 },
    ]);
    expect(porFecha).toEqual([{ fecha: "30 jun", casos: 22 }, { fecha: "1 jul", casos: 90 }]);
    expect(otraFecha).toBe(5);
  });

  it("arma el embudo, la tabla por categoría y los status desde los bloques", () => {
    const modelo = construirBarrido({
      reports: reportes({
        resumen_telefonico: [
          { Indicador: "Casos barridos", Casos: 631 },
          { Indicador: "No barridos", Casos: 1665 },
          { Indicador: "Total telefónico", Casos: 2296 },
        ],
        estatus_telefonico: [
          { Estatus: "No barrido", Casos: 1665 },
          { Estatus: "Efectivo", Casos: 222 },
          { Estatus: "No contesta", Casos: 197 },
          { Estatus: "Encuesta parcial", Casos: 2 },
        ],
        no_barridos_responsable: [
          { Responsable: "Sin responsable", "No barridos": 1197 },
          { Responsable: "Op-01", "No barridos": 49 },
        ],
      }),
      reglas: REGLAS,
      cuotas: [{ actor: "SJL", universe: 614, effective: 109, partial: 0, refusals: 3, pending: 456 }],
    });
    expect([modelo.listado, modelo.llamados, modelo.sinLlamar, modelo.efectivasHoja, modelo.efectivasKobo]).toEqual([2296, 631, 1665, 222, 109]);
    expect(modelo.categorias[0]).toMatchObject({ nombre: "SJL", llamados: 158, sinLlamar: 456 });
    expect(modelo.status.map((grupo) => [grupo.familia, grupo.total])).toEqual([["efectiva", 222], ["parcial", 2], ["reintentable", 197]]);
    expect([modelo.porLlamarAsignados, modelo.sinAsignar]).toEqual([49, 1197]);
  });
});

describe("Control › Barrido: sin contacto con el objetivo de intentos (QA 2026-11-17)", () => {
  const caso = (Cuota: string, Status: string, Intentos: number) => ({ Cuota, Status, Intentos });
  const reglas: MonitoreoStateRule[] = [
    { id: "p", label: "", final_state: "pending", priority: 15, stop_contact: false, outcome_values: ["Contactar después", "Informante no disponible"] },
    { id: "s", label: "Sin contacto", final_state: "non_effective", priority: 25, stop_contact: false, outcome_values: ["No contesta", "Apagado"] },
  ];

  it("cuenta por región los no contesta o apagados con 4 intentos o más, el objetivo que publica el motor", () => {
    const resultado = sinContactoTrasIntentos(reportes({
      cola_insistencia: [
        caso("Lima", "No contesta", 4), caso("Lima", "Apagado", 7), caso("Lima", "No contesta", 3),
        caso("Sur", "No contesta", 5), caso("Sur", "Contactar después", 6), caso("Sur", "Informante no disponible", 9),
        caso("", "Apagado", 4),
      ],
      detalle_no_contesta: [{ "Intentos objetivo": 4 }],
    }), reglas);
    expect(resultado).toEqual({
      umbral: 4,
      total: 4,
      porCategoria: [{ nombre: "Lima", casos: 2 }, { nombre: "Sin categoría", casos: 1 }, { nombre: "Sur", casos: 1 }],
    });
  });

  it("sigue el objetivo del corte y, sin regla, ubica el status por su nombre", () => {
    const resultado = sinContactoTrasIntentos(reportes({
      cola_insistencia: [caso("Lima", "No contesta", 4), caso("Lima", "Apagado", 6), caso("Lima", "Contactar después", 8)],
      detalle_no_contesta: [{ "Intentos objetivo": 6 }],
    }), []);
    expect(resultado).toEqual({ umbral: 6, total: 1, porCategoria: [{ nombre: "Lima", casos: 1 }] });
  });

  it("un corte sin cola no tiene cifra; una cola vacía da cero", () => {
    expect(sinContactoTrasIntentos(reportes({}), reglas)).toBeNull();
    expect(sinContactoTrasIntentos(reportes({ cola_insistencia: [] }), reglas)).toEqual({ umbral: 4, total: 0, porCategoria: [] });
  });
});

describe("fechaDeColumna con guion", () => {
  it("lee día, mes y año con guion igual que con barra; un año 20 queda en 2020 para que se avise", () => {
    expect(fechaDeColumna("17-11-2026")).toBe("2026-11-17");
    expect(fechaDeColumna("17-11-20")).toBe("2020-11-17");
    expect(fechaDeColumna("16/11/26")).toBe("2026-11-16");
    expect(fechaDeColumna("17-11-202")).toBeNull();
  });
});

describe("Llamados por fecha sin los casos sin llamar (ACNUR EDP, 19 nov 2026)", () => {
  it("\"Sin status\" es un caso sin llamar, como en el motor: no entra a la fecha ni a \"otra o sin fecha\"", () => {
    const { porFecha, otraFecha, otras } = llamadosPorFecha([
      { Estado: "Sin status", "19/11/2026": 6, "Sin fecha": 516, Total: 522 },
      { Estado: "No barrido", "Sin fecha": 61, Total: 61 },
      { Estado: "Efectivo", "18/11/2026": 44, "17//11/2026": 1, "18-11-20": 5, "Sin fecha": 0, Total: 50 },
      { Estado: "No contesta", "18/11/2026": 10, "Sin fecha": 1, Total: 11 },
    ]);
    expect(porFecha).toEqual([{ fecha: "17 nov", casos: 1 }, { fecha: "18 nov", casos: 54 }]);
    expect(otraFecha).toBe(6);
    expect(otras).toEqual([{ etiqueta: "18 nov 2020", casos: 5 }, { etiqueta: "Sin fecha", casos: 1 }]);
  });

  it("\"Sin status\" no se lista como reintentable", () => {
    const clasificar = clasificadorDeStatus([]);
    expect(clasificar("Sin status").familia).toBe("sin-llamar");
    expect(clasificar("No contesta").familia).toBe("reintentable");
  });
});
