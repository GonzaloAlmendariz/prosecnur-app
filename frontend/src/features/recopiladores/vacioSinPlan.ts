/**
 * Qué dice cada sección de Material de campo cuando el proyecto no tiene plan.
 *
 * Antes cada sección pintaba su caja punteada con una frase («Crea o adapta un
 * plan antes de configurar accesos.») y ninguna llevaba a ningún lado. El vacío
 * de la casa dice qué falta, por qué, y ofrece UNA acción que lleva a la
 * dirección que lo resuelve:
 *
 * - Unidades: el plan llega de la selección de otro módulo, así que la acción
 *   lleva a ese origen (Cálculo de muestra si el estudio es de aulas, Hojas de
 *   ruta si el proyecto trabaja con ellas).
 * - Accesos, Paquetes y Entrega dependen de las unidades: llevan a Origen ›
 *   Cursos-horario (antes Unidades, ADR 0155 §1).
 *
 * Es un modelo puro para poder probar los textos y los destinos sin montar
 * React.
 */

export type DestinoDelVacio = { label: string; to: string };

export type VacioSinPlan = {
  titulo: string;
  descripcion: string;
  accion: DestinoDelVacio;
};

export type OrigenDelPlanEntrada = {
  /** `facts.calc.mode` del overview del proyecto: "aulas" | "territorial" | "general". */
  modoDelCalculo?: string | null;
  /** `facts.calc.macro_familia`: dice que el estudio es de aulas antes de que haya sorteo. */
  macroFamilia?: string | null;
  /** Módulos agregados al proyecto. */
  modulos?: readonly string[];
};

const A_UNIDADES: DestinoDelVacio = {
  label: "Ir a Cursos-horario",
  to: "/material-campo?modo=aulas&seccion=preparacion&pestana=cursos",
};

/** El módulo de donde sale la lista de unidades del plan. */
/** Las familias que Cálculo de muestra resuelve como opinión universitaria (CalcMuestraPage). */
const FAMILIAS_DE_AULAS = ["encuesta_estudiantes", "hsvg_universitario"];

export function origenDelPlan({ modoDelCalculo, macroFamilia, modulos = [] }: OrigenDelPlanEntrada): DestinoDelVacio {
  if (modoDelCalculo === "aulas") {
    return {
      label: "Ir a Cálculo de muestra",
      to: "/calc-muestra?modo=opinion-universitaria&seccion=salidas",
    };
  }
  // Revisión con ojo de usuario (1 nov 2026): el overview sólo dice «aulas» cuando ya hay sorteo; antes,
  // un estudio de aulas caía en el destino genérico y aterrizaba en Datos. Sin sorteo, lo que falta
  // está en Selección.
  if (FAMILIAS_DE_AULAS.includes(macroFamilia ?? "")) {
    return {
      label: "Ir a Cálculo de muestra",
      to: "/calc-muestra?modo=opinion-universitaria&seccion=aulas",
    };
  }
  if (modulos.includes("hojas-ruta") && !modulos.includes("calc-muestra")) {
    return { label: "Ir a Hojas de ruta", to: "/hojas-ruta?seccion=seleccion" };
  }
  return { label: "Ir a Cálculo de muestra", to: "/calc-muestra" };
}

/** La vista sin plan: la lista de cursos-horario y las tres que dependen de ella. */
export type SeccionConVacio = "unidades" | "accesos" | "paquetes" | "entrega";

export function vacioSinPlan(
  seccion: SeccionConVacio,
  origen: DestinoDelVacio = origenDelPlan({}),
): VacioSinPlan {
  switch (seccion) {
    case "unidades":
      return {
        titulo: "Sin cursos-horario todavía",
        descripcion: "Llegan de la selección de la muestra.",
        accion: origen,
      };
    case "accesos":
      return {
        titulo: "Falta la lista de cursos-horario",
        descripcion: "Cada curso-horario recibe su enlace.",
        accion: A_UNIDADES,
      };
    case "paquetes":
      return {
        titulo: "Falta la lista de cursos-horario",
        descripcion: "Un paquete reúne las fichas de la lista.",
        accion: A_UNIDADES,
      };
    case "entrega":
      return {
        titulo: "Nada que entregar todavía",
        descripcion: "Se entrega la lista con sus accesos listos.",
        accion: A_UNIDADES,
      };
  }
}
