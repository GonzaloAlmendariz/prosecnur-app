import { describe, expect, it } from "vitest";
import type { MonitoreoAcreditacionReports } from "../../../../../api/client";
import { buildTelefonicoStatusMatrix } from "../telefonicoTeamModel";
import type { MonitoreoStateRule } from "../../../../../api/client";
import { claseDeContacto, construirEquipo, contarDesvios } from "./equipoModel";
// `estatus_responsable` del corte de ACNUR PDM, con los responsables
// anonimizados como Op-01…Op-15 (orden alfabético de los nombres reales).
import estatusPdm from "./fixtures/estatusResponsablePdm.json";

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

describe("Control › Equipo del telefónico", () => {
  it("los desvíos de PDM son los 18 del modelo de hoy", () => {
    expect(contarDesvios(buildTelefonicoStatusMatrix(estatusPdm))).toBe(18);
    const equipo = construirEquipo({ reports: reportes({ estatus_responsable: estatusPdm }), reglas: [] });
    expect(equipo.desvios).toBe(18);
    expect(equipo.matriz.responsables).toHaveLength(15);
  });

  it('suma por persona las filas de dos actores y separa "Sin asignar"', () => {
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [
          { Actor: "Homologación", Responsable: "Op-01", "Casos asignados": 40, Barridos: 30, "No barridos": 10, "Efectivas telefónicas": 12, "Efectivas Kobo": 14, "Efectiva Kobo sin tel. efectiva": 2, "Tel. efectiva sin efectiva Kobo": 1, "Sin efectiva": 18 },
          { Actor: "Vinculación", Responsable: "Op-01", "Casos asignados": 6, Barridos: 6, "No barridos": 0, "Efectivas telefónicas": 3, "Efectivas Kobo": 3, "Efectiva Kobo sin tel. efectiva": 0, "Sin efectiva": 3 },
          { Actor: "Homologación", Responsable: "Sin responsable", "Casos asignados": 19, Barridos: 0, "No barridos": 19, "Efectivas Kobo": 0 },
        ],
        reintentos_responsable: [
          { Responsable: "Op-01", "Casos reintentables": 10, "Promedio intentos": 3, "No contesta": 6 },
          { Responsable: "Op-01", "Casos reintentables": 2, "Promedio intentos": 6, "No contesta": 1 },
        ],
      }),
      reglas: [],
    });
    expect(equipo.operadores).toHaveLength(1);
    expect(equipo.operadores[0]).toMatchObject({ asignados: 46, llamados: 36, sinLlamar: 10, efectivasHoja: 15, efectivasKobo: 17, hojaSinEnvio: 1, envioSinHoja: 2, sinEfectiva: 21, reintentables: 12, noContesta: 7 });
    expect(equipo.operadores[0].pctSinEfectiva).toBeCloseTo(58.33, 1);
    expect(equipo.operadores[0].promedioIntentos).toBeCloseTo(3.5, 5);
    expect(equipo.sinAsignar).toEqual({ asignados: 19, efectivasKobo: 0 });
  });

  // Demo telefónico, 2026-11-16: Ines tenía 22 efectivas en la hoja y 15 en la
  // plataforma y la vista decía «Brecha 0»; sólo contaba el otro sentido.
  it("cuenta la diferencia con la plataforma en los dos sentidos", () => {
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [
          { Responsable: "Ines", "Casos asignados": 88, Barridos: 73, "Efectivas telefónicas": 22, "Efectivas Kobo": 15, "Tel. efectiva sin efectiva Kobo": 7, "Efectiva Kobo sin tel. efectiva": 0 },
          { Responsable: "Bruno", "Casos asignados": 90, Barridos: 80, "Efectivas telefónicas": 24, "Efectivas Kobo": 26, "Tel. efectiva sin efectiva Kobo": 0, "Efectiva Kobo sin tel. efectiva": 2 },
        ],
      }),
      reglas: [],
    });
    const porNombre = new Map(equipo.operadores.map((op) => [op.nombre, op]));
    expect(porNombre.get("Ines")).toMatchObject({ hojaSinEnvio: 7, envioSinHoja: 0 });
    expect(porNombre.get("Bruno")).toMatchObject({ hojaSinEnvio: 0, envioSinHoja: 2 });
  });

  it("insistir menos que el equipo es la alerta; insistir más no lo es", () => {
    const fila = (nombre: string, asignados: number) => ({ Responsable: nombre, "Casos asignados": asignados, Barridos: asignados });
    const intentos = (nombre: string, promedio: number) => ({ Responsable: nombre, "Casos reintentables": 10, "Promedio intentos": promedio });
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [fila("Ana", 90), fila("Diego", 113), fila("Felipe", 84), fila("Julia", 165), fila("Hugo", 30)],
        reintentos_responsable: [intentos("Ana", 3.5), intentos("Diego", 1.4), intentos("Felipe", 8), intentos("Julia", 3.9), intentos("Hugo", 1.2)],
      }),
      reglas: [],
    });
    const porNombre = new Map(equipo.operadores.map((op) => [op.nombre, op]));
    expect(equipo.medianaIntentos).toBe(3.5);
    expect(porNombre.get("Diego")?.intensidad).toBe("bajo");
    expect(porNombre.get("Felipe")?.intensidad).toBe("sobre");
    expect(porNombre.get("Julia")?.intensidad).toBe("en");
    // Arriba quien insiste poco, el de más casos primero; el que insiste mucho no sube.
    expect(equipo.operadores.map((op) => op.nombre)).toEqual(["Diego", "Hugo", "Ana", "Felipe", "Julia"]);
  });

  it("la efectiva declarada sin envío va antes que la insistencia baja", () => {
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [
          { Responsable: "Ana", "Casos asignados": 90, "Tel. efectiva sin efectiva Kobo": 0, "Efectiva Kobo sin tel. efectiva": 3 },
          { Responsable: "Diego", "Casos asignados": 113, "Tel. efectiva sin efectiva Kobo": 0 },
          { Responsable: "Ines", "Casos asignados": 88, "Tel. efectiva sin efectiva Kobo": 7 },
          { Responsable: "Julia", "Casos asignados": 165, "Tel. efectiva sin efectiva Kobo": 0 },
        ],
        reintentos_responsable: [
          { Responsable: "Ana", "Casos reintentables": 10, "Promedio intentos": 3.6 },
          { Responsable: "Diego", "Casos reintentables": 10, "Promedio intentos": 1.4 },
          { Responsable: "Ines", "Casos reintentables": 10, "Promedio intentos": 3.5 },
          { Responsable: "Julia", "Casos reintentables": 10, "Promedio intentos": 3.9 },
        ],
      }),
      reglas: [],
    });
    expect(equipo.operadores.map((op) => op.nombre)).toEqual(["Ines", "Diego", "Ana", "Julia"]);
  });

  it("QA 2026-11-16: quien no barre su lista va primero, aunque otro tenga una efectiva sin envío", () => {
    const fila = (Responsable: string, asignados: number, sinLlamar: number, hojaSinEnvio = 0) => ({
      Responsable, "Casos asignados": asignados, Barridos: asignados - sinLlamar, "No barridos": sinLlamar, "Tel. efectiva sin efectiva Kobo": hojaSinEnvio,
    });
    const intentos = (Responsable: string, promedio: number) => ({ Responsable, "Casos reintentables": 10, "Promedio intentos": promedio });
    const reports = reportes({
      operacion_responsable: [
        fila("Ines", 88, 15, 7), fila("Elena", 112, 24, 1), fila("Carla", 90, 72), fila("Diego", 113, 15), fila("Julia", 165, 29), fila("Felipe", 84, 3),
      ],
      reintentos_responsable: [
        intentos("Ines", 3.5), intentos("Elena", 3.7), intentos("Carla", 4.0), intentos("Diego", 1.4), intentos("Julia", 3.9), intentos("Felipe", 8.0),
      ],
    });
    const equipo = construirEquipo({ reports, reglas: [] });
    // Carla: 80 % de su lista sin llamar frente a una mediana del equipo de 17 %.
    expect(equipo.operadores.map((op) => op.nombre)).toEqual(["Carla", "Ines", "Elena", "Diego", "Felipe", "Julia"]);
    expect(equipo.operadores[0].noBarre).toBe(true);
    // Insistir mucho no es alerta: Felipe (8 intentos) no sube por eso.
    expect(equipo.operadores.find((op) => op.nombre === "Felipe")?.noBarre).toBe(false);
  });

  it("los días sin actividad, frente al equipo, también cuentan como no barrer", () => {
    const fila = (Responsable: string, sinLlamar: number) => ({ Responsable, "Casos asignados": 90, Barridos: 90 - sinLlamar, "No barridos": sinLlamar });
    const reports = reportes({ operacion_responsable: [fila("Ana", 10), fila("Bruno", 12), fila("Carla", 11), fila("Diego", 9)] });
    const equipo = construirEquipo({
      reports,
      reglas: [],
      actividad: {
        corte: "2026-11-16",
        ultimaLlamada: new Map([["ana", "2026-11-16"], ["bruno", "2026-11-15"], ["carla", "2026-11-11"], ["diego", "2026-11-16"]]),
      },
    });
    expect(equipo.operadores[0].nombre).toBe("Carla");
    expect(equipo.operadores[0].diasSinActividad).toBe(5);
    expect(equipo.operadores.find((op) => op.nombre === "Bruno")?.noBarre).toBe(false);
  });

  it("QA 2026-11-17: quien hace entrevistas cortas sube después de no barrer y de las efectivas sin envío", () => {
    const fila = (Responsable: string, asignados: number, sinLlamar: number, hojaSinEnvio = 0) => ({
      Responsable, "Casos asignados": asignados, Barridos: asignados - sinLlamar, "No barridos": sinLlamar, "Tel. efectiva sin efectiva Kobo": hojaSinEnvio,
    });
    const intentos = (Responsable: string, promedio: number) => ({ Responsable, "Casos reintentables": 10, "Promedio intentos": promedio });
    const corta = (CodPulso: string, operador: string) => ({ CodPulso, "Responsable plataforma": operador, "Duración segundos": 120 });
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [fila("Carla", 90, 72), fila("Ines", 88, 15, 7), fila("Hugo", 125, 18), fila("Diego", 113, 15), fila("Ana", 90, 8)],
        reintentos_responsable: [intentos("Carla", 4), intentos("Ines", 3.5), intentos("Hugo", 4), intentos("Diego", 1.4), intentos("Ana", 3.5)],
        control_tiempo_kobo: [corta("A", "t08"), corta("B", "t08"), corta("C", "t08")],
        equivalencias_nombres: [{ "Enumerador Kobo": "t08", "Responsable hoja": "Hugo", Estado: "confirmada" }],
      }),
      reglas: [],
    });
    expect(equipo.operadores.map((op) => op.nombre)).toEqual(["Carla", "Ines", "Hugo", "Diego", "Ana"]);
    expect(equipo.operadores.find((op) => op.nombre === "Hugo")?.cortas).toBe(3);
    expect(equipo.operadores.find((op) => op.nombre === "Ana")?.cortas).toBe(0);
  });

  it("sin duraciones en el corte no hay cifra de cortas", () => {
    const equipo = construirEquipo({ reports: reportes({ operacion_responsable: [{ Responsable: "Ana", "Casos asignados": 10 }] }), reglas: [] });
    expect(equipo.operadores[0].cortas).toBeNull();
  });

  it("QA 2026-11-17: los casos para volver a llamar son los de la cola, la misma cifra que el status Reintentable", () => {
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [{ Responsable: "Carla Mendoza", "Casos asignados": 90, Barridos: 18 }],
        // El motor no cuenta los apagados como reintentables: 7.
        reintentos_responsable: [{ Responsable: "Carla Mendoza", "Casos reintentables": 7, "No contesta": 5, "Promedio intentos": 4 }],
        // La cola sigue el vocabulario del proyecto: 5 no contesta, 2 apagado y 2 contactar después.
        cola_insistencia_responsables: [{ Responsable: "Carla Mendoza", "Casos en cola": 9, "Promedio intentos": 3.8 }],
      }),
      reglas: [],
    });
    const carla = equipo.operadores[0];
    expect(carla.reintentables).toBe(9);
    expect(carla.promedioIntentos).toBeCloseTo(3.8, 5);
    expect(carla.noContesta).toBe(5);
  });

  it("un corte sin cola cae a los reintentos del motor", () => {
    const equipo = construirEquipo({
      reports: reportes({
        operacion_responsable: [{ Responsable: "Carla", "Casos asignados": 90 }],
        reintentos_responsable: [{ Responsable: "Carla", "Casos reintentables": 7, "Promedio intentos": 4 }],
      }),
      reglas: [],
    });
    expect(equipo.operadores[0].reintentables).toBe(7);
  });

  // Reglas del demo telefónico, tal como viajan en `operational_model.state_rules`.
  const REGLAS_DEMO: MonitoreoStateRule[] = [
    { id: "valid_complete", label: "Efectiva", final_state: "complete", priority: 1, outcome_values: ["Efectiva"], stop_contact: false },
    { id: "operational_pending", label: "Pendiente", final_state: "pending", priority: 2, outcome_values: ["No barrido", "Contactar después", "Informante no disponible"], stop_contact: false },
    { id: "refusal", label: "Rechazo", final_state: "refusal", priority: 3, outcome_values: ["Rechazo"], stop_contact: true },
    { id: "non_effective_contact", label: "Sin contacto", final_state: "non_effective", priority: 4, outcome_values: ["No contesta", "Apagado"], stop_contact: false },
    { id: "not_eligible", label: "No elegible", final_state: "non_effective", priority: 5, outcome_values: ["Número incorrecto", "Fuera de servicio"], stop_contact: true },
  ];

  const estatus = (Responsable: string, casos: Record<string, number>) =>
    Object.entries(casos).map(([Estado, Casos]) => ({ Actor: "Telefónico", Responsable, Estado, Casos }));

  it("contacto es haber hablado con la persona: efectiva, rechazo, volver a llamar e informante no disponible", () => {
    const clase = claseDeContacto(REGLAS_DEMO);
    expect(clase("Efectiva")).toBe("efectiva");
    expect(clase("Rechazo")).toBe("contacto");
    expect(clase("Contactar después")).toBe("contacto");
    expect(clase("Informante no disponible")).toBe("contacto");
    expect(clase("No contesta")).toBe("sin-contacto");
    expect(clase("Apagado")).toBe("sin-contacto");
    expect(clase("Número incorrecto")).toBe("sin-contacto");
    expect(clase("Fuera de servicio")).toBe("sin-contacto");
    // "No barrido" está en la regla pending, pero es el caso sin llamar.
    expect(clase("No barrido")).toBe("sin-llamar");
    // Sin regla no se adivina por el nombre, aunque diga "efectiva".
    expect(clase("Efectiva parcial")).toBe("sin-regla");
  });

  it("demo telefónico: tasa de contacto y efectivas por contacto, y la alerta 25 % bajo la mediana", () => {
    const filas = [
      ...estatus("Hugo Quispe", { Efectiva: 52, "No barrido": 18, "No contesta": 18, Rechazo: 10, "Contactar después": 8, Apagado: 6, "Número incorrecto": 5, "Fuera de servicio": 4, "Informante no disponible": 4 }),
      ...estatus("Ana Flores", { Efectiva: 36, "No contesta": 14, "Contactar después": 8, "No barrido": 8, Rechazo: 7, Apagado: 6, "Informante no disponible": 4, "Número incorrecto": 4, "Fuera de servicio": 3 }),
      ...estatus("Bruno Salazar", { Efectiva: 24, "No contesta": 18, "Contactar después": 10, "No barrido": 10, Apagado: 8, Rechazo: 8, "Número incorrecto": 5, "Fuera de servicio": 4, "Informante no disponible": 3 }),
      ...estatus("Carla Mendoza", { "No barrido": 72, Efectiva: 6, "No contesta": 5, Apagado: 2, "Contactar después": 2, Rechazo: 2, "Número incorrecto": 1 }),
      ...estatus("Felipe Rojas", { "No contesta": 30, "Contactar después": 12, Apagado: 10, Efectiva: 10, "Informante no disponible": 6, Rechazo: 6, "Número incorrecto": 4, "Fuera de servicio": 3, "No barrido": 3 }),
      ...estatus("Diego Paredes", { "No contesta": 38, Efectiva: 20, "No barrido": 15, Apagado: 10, Rechazo: 9, "Contactar después": 6, "Número incorrecto": 6, "Fuera de servicio": 5, "Informante no disponible": 4 }),
      ...estatus("Julia Navarro", { "No barrido": 29, "Fuera de servicio": 28, "No contesta": 28, "Número incorrecto": 24, Apagado: 16, Efectiva: 16, "Contactar después": 9, Rechazo: 9, "Informante no disponible": 6 }),
      ...estatus("Sin responsable", { "No barrido": 360 }),
    ];
    const operacion = ["Hugo Quispe", "Ana Flores", "Bruno Salazar", "Carla Mendoza", "Felipe Rojas", "Diego Paredes", "Julia Navarro"]
      .map((Responsable) => ({ Responsable, "Casos asignados": 90 }));
    const equipo = construirEquipo({ reports: reportes({ operacion_responsable: operacion, estatus_responsable: filas }), reglas: REGLAS_DEMO });
    const de = (nombre: string) => equipo.operadores.find((op) => op.nombre === nombre)?.contacto;
    // Hugo: 52 + 10 + 8 + 4 = 74 contactos de 107 llamados; 52 efectivas de 74.
    expect(de("Hugo Quispe")).toMatchObject({ llamados: 107, contactos: 74, efectivas: 52 });
    expect(de("Hugo Quispe")?.tasa).toBeCloseTo(69.16, 1);
    expect(de("Hugo Quispe")?.efectivasPorContacto).toBeCloseTo(70.27, 1);
    // Carla: los 72 sin llamar no entran al denominador.
    expect(de("Carla Mendoza")).toMatchObject({ llamados: 18, contactos: 10, efectivas: 6 });
    // Mediana de siete: Carla, 55.6 %.
    expect(equipo.medianaContacto).toBeCloseTo(55.56, 1);
    // Julia (29.4 %) y Diego (39.8 %) quedan 25 % o más por debajo; Felipe (42.0 %) queda a 0.756 de la mediana.
    expect(de("Julia Navarro")?.senal).toBe("bajo");
    expect(de("Diego Paredes")?.senal).toBe("bajo");
    expect(de("Felipe Rojas")?.senal).toBe("en");
    expect(de("Hugo Quispe")?.senal).toBe("en");
    expect(equipo.contactoSinRegla).toEqual([]);
  });

  it("un status sin regla deja sin tasa a quien lo usa y se nombra; los demás se comparan entre sí", () => {
    const filas = [
      ...estatus("Ana", { Efectiva: 10, "No contesta": 10 }),
      ...estatus("Bruno", { Efectiva: 10, "Buzón de voz": 4, "No contesta": 6 }),
    ];
    const equipo = construirEquipo({
      reports: reportes({ operacion_responsable: [{ Responsable: "Ana" }, { Responsable: "Bruno" }], estatus_responsable: filas }),
      reglas: REGLAS_DEMO,
    });
    expect(equipo.operadores.find((op) => op.nombre === "Bruno")?.contacto).toBeNull();
    expect(equipo.operadores.find((op) => op.nombre === "Ana")?.contacto?.tasa).toBe(50);
    expect(equipo.contactoSinRegla).toEqual(["Buzón de voz"]);
  });

  it("sin reglas de status en el proyecto no hay tasa de contacto: no se clasifica por el texto", () => {
    const equipo = construirEquipo({
      reports: reportes({ operacion_responsable: [{ Responsable: "Ana" }], estatus_responsable: estatus("Ana", { Efectiva: 10, "No contesta": 10 }) }),
      reglas: [],
    });
    expect(equipo.operadores[0].contacto).toBeNull();
    expect(equipo.medianaContacto).toBeNull();
    expect(equipo.contactoSinReglas).toBe(true);
  });

  it("con menos de 10 llamados se muestra la tasa pero no entra a la mediana ni se marca", () => {
    const filas = [
      ...estatus("Ana", { Efectiva: 6, "No contesta": 6 }),
      ...estatus("Bruno", { Efectiva: 6, "No contesta": 6 }),
      ...estatus("Carla", { Efectiva: 1, "No contesta": 7 }),
    ];
    const equipo = construirEquipo({
      reports: reportes({ operacion_responsable: [{ Responsable: "Ana" }, { Responsable: "Bruno" }, { Responsable: "Carla" }], estatus_responsable: filas }),
      reglas: REGLAS_DEMO,
    });
    const carla = equipo.operadores.find((op) => op.nombre === "Carla")?.contacto;
    expect(carla?.tasa).toBeCloseTo(12.5, 5);
    expect(carla?.senal).toBeNull();
    expect(equipo.medianaContacto).toBe(50);
  });
});
