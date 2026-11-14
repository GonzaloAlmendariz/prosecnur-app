// Un caso completo mínimo para las pruebas del panel del caso (V-05).
import type { CasoCompleto, ContextoDeCaso, HallazgoDelCaso, VariableDelCaso } from "../../../api/validacionAuditoria";

export function variable(nombre: string, etiqueta: string, valor: string | null): VariableDelCaso {
  return {
    variable: nombre, etiqueta, tipo: "text", valor, valor_etiqueta: null, opciones: [],
    origen: "respuesta", estado: valor === null ? "vacia" : null, especial: false, especial_etiqueta: null, fuera_de_opciones: false,
  };
}

export function hallazgo(id: string, nombre: string, variables: string[], clase: HallazgoDelCaso["clase"] = "inconsistencia"): HallazgoDelCaso {
  return {
    nombre, frase: [], frase_completa: false, clase, familia: null, familia_nombre: null, origen_regla: null,
    severidad: null, en_catalogo: true, id_catalogo: null, detalle: null,
    id_regla: id, hallazgo_kind: null, tipo_regla: null, tabla: null,
    variables: variables.map((v) => ({ variable: v, etiqueta: null })), esperado: null, registros: null,
  };
}

export const CONTEXTO: ContextoDeCaso = {
  fecha_respuesta: null, recopilador: "ALONSO", numero_encuesta: "1", digitador: "1",
  fecha_envio: null, duracion_min: null, n_respondidas: null, n_preguntas: null,
};

/** "Control de campo" con el supervisor al final, y otra sección con la edad. */
export function casoDePrueba(metadatos: ContextoDeCaso | null = CONTEXTO): CasoCompleto {
  return {
    id_caso: "principal::idx::1", base_nombre: "base", identificacion_casos: null, tabla: "principal", fila: 1,
    n_filas_con_el_id: 1, en_otras_tablas: [], auditada_en: null, instrumento_leido: true,
    secciones: [
      {
        seccion: "control", etiqueta: "Control de campo", n_preguntas: null, n_respondidas: null, n_vacias_por_salto: null,
        variables: [
          variable("nro_encuesta", "Número de encuesta", "1"),
          variable("fecha", "Fecha", "08.10.2026"),
          variable("supervisor", "Supervisor de mesa", null),
        ],
      },
      {
        seccion: "datos", etiqueta: "Datos del encuestado", n_preguntas: null, n_respondidas: null, n_vacias_por_salto: null,
        variables: [variable("edad", "Edad", "140")],
      },
    ],
    hallazgos: [
      hallazgo("R-edad", "Edad fuera de rango", ["edad"]),
      hallazgo("R-sup", 'Respuesta obligatoria en "Supervisor de mesa"', ["supervisor"]),
    ],
    contexto: {} as CasoCompleto["contexto"],
    metadatos,
    codigos_especiales_declarados: [], avisos: [], catalogo_leido: null,
  };
}
