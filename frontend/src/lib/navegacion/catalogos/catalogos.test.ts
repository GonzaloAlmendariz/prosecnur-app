import { describe, expect, it } from "vitest";
import { CLASSROOM_LAB_TABS } from "../../../features/calcMuestra/universidad/shared/constants";
import { CARGA_WORKSPACE_TABS } from "../../../features/carga/CargaWorkspaceModel";
import {
  DEFAULT_TABS_ENABLED,
} from "../../../features/dashboard/store";
import { PROSECNUR_MODULES } from "../../modules";
import {
  CALC_MUESTRA_UNIVERSIDAD_PESTANAS,
  TOTAL_PESTANAS_CALC_MUESTRA_UNIVERSIDAD,
} from "./calcMuestra";
import { DASHBOARD_PESTANAS, TABLERO_PESTANAS_DATOS, TABLERO_PESTANAS_PUBLICACION } from "./dashboard";
import {
  PROCESAMIENTO_PESTANAS,
  TOTAL_PESTANAS_PROCESAMIENTO,
  pestanasAnaliticaDisponibles,
  pestanasCargaDisponibles,
} from "./procesamiento";

function firma(pestanas: readonly { id: string; label: string }[]) {
  return pestanas.map(({ id, label }) => `${id}:${label}`);
}

describe("catálogos canónicos de pestañas", () => {
  it("fija las 32 pestañas vivas de Muestra universitaria con su orden y copy", () => {
    expect(TOTAL_PESTANAS_CALC_MUESTRA_UNIVERSIDAD).toBe(32);
    expect(firma(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.definicion)).toEqual([
      "def-estudio:Estudio",
      "def-bases:Fuentes",
      // D10: Consistencia inmediatamente después de Fuentes.
      "def-consistencia:Consistencia",
      "def-variables:Variables",
      // G42 · Mirar la base es parte de Datos, no de Marco: Marco decide qué
      // entra, Datos enseña lo que hay.
      "def-explorador:Explorador",
      // La base de un estudio anterior no construye el marco; se declara aparte
      // y al final, para no leerse como una fuente más.
      "def-historico:Histórico",
    ]);
    expect(firma(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.marco)).toEqual([
      "marco-criterios-alumno:Criterios del estudiante",
      // Decisión de Gonzalo (2026-11-15): Alumnos por CH va después de los
      // criterios de curso-horario, porque su estadístico se calcula sobre el
      // marco que esos criterios dejan.
      "marco-ch-radiografia:Criterios del curso-horario",
      "marco-alumnos-ch:Alumnos por CH",
      "marco-poblacion:Población",
      "marco-aulas:Cursos-horario",
      "marco-cobertura:Cobertura",
    ]);
    expect(firma(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.calculo)).toEqual([
      "calculo-diseno:Diseño",
      "calculo-propuestas:Propuestas",
      "calculo-ch-facultad:Cursos-horario requeridos",
      "calculo-distribucion:Distribución",
      // La certeza deja de ser un panel dentro de «Cursos-horario requeridos» y
      // pasa a pestaña propia AL FINAL. Decisión de Gonzalo (2026-08-27):
      // «certeza completo se va a calculo y tiene su propia pestaña bien
      // explicada al final de las demas pestañas».
      "calculo-certeza:¿Alcanza?",
    ]);
    expect(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.calculo[2]).toMatchObject({
      id: "calculo-ch-facultad",
      label: "Cursos-horario requeridos",
      targetId: "cmv2-local-calculo-ch-facultad",
    });
    expect(firma(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.aulas)).toEqual([
      "objetivo:Objetivo de muestra",
      "metodo:Comparar métodos",
      "laboratorio:Simulación",
      "seleccion:Cursos-horario titulares",
      "solidez:Solidez de la selección",
      "perfil:Perfil de la muestra",
      "reemplazos:Reemplazos por curso-horario",
      // ADR 0067: el sustento narrado de la corrida persistida, junto al
      // Sustento técnico porque publica los mismos números de la misma corrida.
      "aulas-relato:Relato",
      "auditoria:Sustento técnico",
      // ADR 0082: la última de Selección, porque es la última decisión antes
      // de fijar la muestra.
      "aulas-rerandomizacion:¿Esta selección u otra?",
    ]);
    expect(firma(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.salidas)).toEqual([
      // Primera y con protagonismo propio: es la pregunta con la que se cierra
      // el diseño, y sus cuentas por facultad no existen antes de Entrega.
      "salidas-coincidencia:Coincidencia",
      "salidas-guia:Cierre",
      "salidas-resultados:Tablas",
      "salidas-entregables:Entregables",
      "salidas-monitoreo:Pase a Monitoreo",
    ]);
  });

  it("fija las 29 pestañas de Procesamiento con su orden y copy", () => {
    expect(TOTAL_PESTANAS_PROCESAMIENTO).toBe(29); // F6.4 «Estilo del cliente» 29 → 30; A10 W-E «Estilo del informe» 30 → 31; E4-E7 R4 «Comparativos» 31 → 32; Plantillas de Gráficos 32 → 33; ADR 0144 Analítica de 13 a 10 y Matrices fuera, 33 → 29.
    // ADR 0142 (2026-11-11): Plan y Fuentes pasan a Bases, Estructura a Formulario y Datos a Respuestas; entra
    // Variables. Las claves viejas se leen como alias en `features/carga/pestanaCarga.ts`. Siguen siendo 6.
    expect(firma(PROCESAMIENTO_PESTANAS.carga)).toEqual([
      "bases:Bases",
      "revision:Revisión",
      "variables:Variables",
      // ADR 0062: condicional, sólo con bases separadas.
      "equivalencias:Equivalencias",
      "formulario:Formulario",
      "respuestas:Respuestas",
    ]);
    // Formulario y Respuestas son de consulta: el riel las separa del resto.
    expect(
      PROCESAMIENTO_PESTANAS.carga.filter((tab) => "grupo" in tab && tab.grupo === "consulta").map((tab) => tab.key),
    ).toEqual(["formulario", "respuestas"]);
    // ADR 0142, rebanada V2 de P6 (2026-11-11): Instrumento y Criterios pasan a Reglas, Cierre de base se parte en
    // Hallazgos y Cierre. Las claves viejas se leen como alias en `features/validacion/pestanaValidacion.ts`. Siguen 4.
    expect(firma(PROCESAMIENTO_PESTANAS.validacion)).toEqual([
      "explorar:Explorar",
      "reglas:Reglas",
      "hallazgos:Hallazgos",
      "cierre:Cierre",
    ]);
    expect(firma(PROCESAMIENTO_PESTANAS.codificacion)).toEqual([
      "organizar:Preguntas",
      "codificar:Codificar",
      // ADR 0142 y 0144: Matrices se retira; `matrices` se lee como alias de Codificar.
      "adaptar:Aplicar",
    ]);
    // ADR 0144 (2026-11-12): el riel sigue al prototipo. Datos y Orden de categorías cambian de rótulo y conservan su
    // slug; Base final, Bases e instrumentos, Libro de códigos y Ficha técnica pasan a Entrega (alias de lectura).
    expect(firma(PROCESAMIENTO_PESTANAS.analitica)).toEqual([
      "datos:Variables",
      "orden:Categorías",
      // ADR 0153 (2026-12-01): Dimensiones pasa a Indicadores; `dimensiones` se lee como alias.
      "indicadores:Indicadores",
      "ponderacion:Ponderación",
      "frecuencias:Frecuencias",
      "cruces:Cruces",
      // Contrato E4-E7, R4: condicional, sólo con dos o más bases.
      "comparativos:Comparativos",
      // Transitorias hasta que Comparativos absorba su función (D6).
      "multibase:Tablas multibase",
      "panel:Base panel",
      "entrega:Entrega",
    ]);
    // Tres grupos en el riel: el primero sin nombre, Tablas y Entrega.
    expect(PROCESAMIENTO_PESTANAS.analitica.map((tab) => ("grupo" in tab ? tab.grupo : "-"))).toEqual([
      "-", "-", "-", "-", "tablas", "tablas", "tablas", "tablas", "tablas", "entrega",
    ]);
    // F6: «Láminas» (por defecto), «Vista general», «Estilo del cliente», «Estilo del informe» y «Word» (PowerPoint pasó a la tarjeta del gráfico).
    // El Editor anterior se retiró (2026-10-11). Rediseño N1 (2026-10-14, D1): Láminas · Word · Informe · Identidad · Reglas.
    expect(firma(PROCESAMIENTO_PESTANAS.graficos)).toEqual([
      "laminas:Láminas",
      "word:Word",
      "informe:Informe",
      // La pestaña Identidad se rotula Formato (1d6bb9ec5); la clave `identidad` se conserva.
      "identidad:Formato",
      "reglas:Reglas",
      // Plantillas (2026-11-11, c32077943): al final.
      "plantillas:Plantillas",
    ]);
  });

  it("fija las cuatro pestañas de Dashboard, cada una con su dirección", () => {
    expect(firma(DASHBOARD_PESTANAS)).toEqual([
      "resumen:Resumen",
      "relaciones:Relaciones",
      "base_datos:Base de datos",
      "dimensiones:Dimensiones",
    ]);
    // Publicadas desde 2026-08-15: antes la pestaña activa vivía en el store y
    // `/tablero?pestana=relaciones` no abría nada.
    expect(DASHBOARD_PESTANAS.map((tab) => tab.to)).toEqual([
      "/tablero?pestana=resumen",
      "/tablero?pestana=relaciones",
      "/tablero?pestana=base_datos",
      "/tablero?pestana=dimensiones",
    ]);
    expect(DASHBOARD_PESTANAS.every((tab) => tab.direccionPublicada)).toBe(true);
  });

  it("mantiene ids, claves y direcciones públicas coherentes", () => {
    const auditables: Array<{
      seccion: string;
      id: string;
      key: string;
      to: string;
      direccionPublicada: boolean;
    }> = [];

    for (const [seccion, pestanas] of Object.entries(
      CALC_MUESTRA_UNIVERSIDAD_PESTANAS,
    )) {
      for (const tab of pestanas) {
        expect(tab.id).toBe(tab.key);
        expect(tab.to).toBe(
          `/calc-muestra?modo=opinion-universitaria&seccion=${seccion}&pestana=${tab.id}`,
        );
        expect(tab.direccionPublicada).toBe(true);
      }
    }
    // D10 ejecutada: Consistencia dejó de ser una subpágina sin dirección y es
    // una pestaña con la suya, inmediatamente después de Fuentes.
    const consistencia = Object.values(CALC_MUESTRA_UNIVERSIDAD_PESTANAS)
      .flat()
      .find((tab) => String(tab.id) === "def-consistencia");
    expect(consistencia).toBeDefined();
    expect(consistencia?.to).toBe(
      "/calc-muestra?modo=opinion-universitaria&seccion=definicion&pestana=def-consistencia",
    );
    expect(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.definicion[1].to).toBe(
      "/calc-muestra?modo=opinion-universitaria&seccion=definicion&pestana=def-bases",
    );
    expect(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.definicion[2].id).toBe("def-consistencia");

    for (const [seccion, pestanas] of Object.entries(PROCESAMIENTO_PESTANAS)) {
      for (const tab of pestanas) {
        expect(tab.id).toBe(tab.key);
        auditables.push({ seccion, ...tab });
        if (tab.direccionPublicada) {
          expect(tab.to).toBe(`/${seccion}?pestana=${tab.id}`);
        }
      }
    }
    for (const tab of DASHBOARD_PESTANAS) {
      expect(tab.id).toBe(tab.key);
      auditables.push({ seccion: "dashboard", ...tab });
    }

    expect(
      auditables
        .filter((tab) => !tab.direccionPublicada)
        .map((tab) => `${tab.seccion}/${tab.id}`),
    // Ya no queda ninguna pestaña de sección sin dirección publicada: las de
    // Validación y las del Dashboard eran las últimas. Este aserto es el que
    // obliga a que una pestaña nueva llegue enlazable o con una decisión
    // explícita detrás, y no por descuido.
    ).toEqual([]);
  });

  it("declara multibase como posibilidad estática y la filtra solo en runtime", () => {
    expect(
      PROCESAMIENTO_PESTANAS.analitica
        .filter((tab) => tab.disponibilidad === "condicional")
        .map((tab) => tab.id),
    ).toEqual(["comparativos", "multibase", "panel"]);
    expect(
      pestanasAnaliticaDisponibles({
        multibaseDisponible: true,
        basesHermanasIndependientes: false,
        comparativosDisponibles: true,
      }),
    ).toHaveLength(10);
    // ADR 0144: Base panel pide dos o más mediciones, el mismo predicado que Comparativos.
    expect(
      pestanasAnaliticaDisponibles({
        multibaseDisponible: false,
        basesHermanasIndependientes: false,
        comparativosDisponibles: false,
      }).map((tab) => tab.id),
    ).toEqual(["datos", "orden", "indicadores", "ponderacion", "frecuencias", "cruces", "entrega"]);
    expect(
      pestanasAnaliticaDisponibles({
        multibaseDisponible: false,
        basesHermanasIndependientes: false,
        comparativosDisponibles: true,
      }).some((tab) => tab.id === "multibase"),
    ).toBe(false);
    // Contrato E4-E7, R4: Comparativos tiene su propio predicado (dos o más
    // bases) y no depende del de Tablas multibase, ni al revés.
    expect(
      pestanasAnaliticaDisponibles({
        multibaseDisponible: true,
        basesHermanasIndependientes: false,
        comparativosDisponibles: false,
      }).map((tab) => tab.id),
    ).not.toContain("comparativos");
    expect(
      pestanasAnaliticaDisponibles({
        multibaseDisponible: false,
        basesHermanasIndependientes: true,
        comparativosDisponibles: true,
      }).map((tab) => tab.id),
    ).toContain("comparativos");

    // ADR 0062: Equivalencias es la unica condicional de Carga y solo aparece
    // con bases que no comparten instrumento. Sin ese filtro, un estudio de una
    // sola base veria una pestana que no puede significar nada.
    expect(
      PROCESAMIENTO_PESTANAS.carga
        .filter((tab) => tab.disponibilidad === "condicional")
        .map((tab) => tab.id),
    ).toEqual(["equivalencias"]);
    expect(pestanasCargaDisponibles({ basesSeparadas: true })).toHaveLength(6);
    expect(
      pestanasCargaDisponibles({ basesSeparadas: false }).some(
        (tab) => tab.id === "equivalencias",
      ),
    ).toBe(false);
    expect(
      pestanasAnaliticaDisponibles({
        multibaseDisponible: true,
        basesHermanasIndependientes: true,
        comparativosDisponibles: false,
      }).some((tab) => tab.id === "multibase"),
    ).toBe(false);
  });

  it("comparte por referencia el catálogo con módulos y modelos de página", () => {
    const muestra = PROSECNUR_MODULES.find((module) => module.slug === "calc-muestra");
    const universidad = muestra?.modos?.find(
      (modo) => modo.id === "opinion-universitaria",
    );
    const procesamiento = PROSECNUR_MODULES.find(
      (module) => module.slug === "procesamiento",
    );
    const dashboard = PROSECNUR_MODULES.find((module) => module.slug === "dashboard");

    for (const [seccion, pestanas] of Object.entries(
      CALC_MUESTRA_UNIVERSIDAD_PESTANAS,
    )) {
      expect(universidad?.sections.find((item) => item.id === seccion)?.tabs).toBe(
        pestanas,
      );
    }
    for (const [seccion, pestanas] of Object.entries(PROCESAMIENTO_PESTANAS)) {
      expect(procesamiento?.sections.find((item) => item.id === seccion)?.tabs).toBe(
        pestanas,
      );
    }
    // El catálogo del tablero anterior sigue para el artefacto ya publicado, pero ninguna sección lo lista (ítem 13).
    expect(dashboard?.sections.some((item) => item.tabs === DASHBOARD_PESTANAS)).toBe(false);
    expect(dashboard?.sections.find((item) => item.id === "datos")?.tabs).toBe(TABLERO_PESTANAS_DATOS);
    expect(dashboard?.sections.find((item) => item.id === "publicacion")?.tabs).toBe(TABLERO_PESTANAS_PUBLICACION);
    expect(CARGA_WORKSPACE_TABS).toBe(PROCESAMIENTO_PESTANAS.carga);
    expect(CLASSROOM_LAB_TABS).toBe(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.aulas);
    expect(DEFAULT_TABS_ENABLED).toEqual({
      resumen: true,
      relaciones: true,
      base_datos: true,
      dimensiones: true,
    });
  });
});
