// Vocabulario de la app: un nombre y una definición por concepto. Los rótulos toman de aquí la ayuda
// (components/Termino.tsx) y Ajustes muestra la lista completa. Un rótulo que no está aquí se dibuja sin subrayado.

export type EntradaDelVocabulario = {
  termino: string;
  /** Otras formas del mismo nombre que usan los rótulos: el plural, el femenino. */
  formas?: readonly string[];
  definicion: string;
};

export type GrupoDelVocabulario = { titulo: string; entradas: readonly EntradaDelVocabulario[] };

export const VOCABULARIO: readonly GrupoDelVocabulario[] = [
  {
    titulo: "Respuestas y avance",
    entradas: [
      { termino: "Efectiva", formas: ["Efectivas"], definicion: "Entrevista que cumple el criterio del estudio y no está anulada. Cuenta para la meta y, con cuotas, solo hasta completar la de su grupo." },
      { termino: "No efectiva", formas: ["No efectivas"], definicion: "Intento de entrevista que no terminó en una efectiva." },
      { termino: "Parcial", formas: ["Parciales"], definicion: "Respuesta iniciada que no llegó al final del cuestionario." },
      { termino: "Rechazo", formas: ["Rechazos"], definicion: "Persona contactada que no aceptó participar." },
      { termino: "En observación", definicion: "Efectiva con un aviso por revisar. Cuenta para la meta mientras no se anule." },
      { termino: "Anulada", formas: ["Anuladas"], definicion: "Entrevista retirada del avance por una decisión registrada." },
      { termino: "Subsanación", formas: ["Subsanaciones"], definicion: "Asignación de efectivas que sobran en una UMP a otra que las necesita. Queda registrada." },
      { termino: "Corte", definicion: "Fecha y hora de la última lectura de respuestas. Las cifras de Monitoreo corresponden a ese momento." },
      { termino: "Cobertura", definicion: "Parte del total de referencia que ya se alcanzó. La tabla dice cuál es ese total: el universo, la meta o la muestra." },
    ],
  },
  {
    titulo: "Trabajo de campo",
    entradas: [
      { termino: "Público", formas: ["Públicos"], definicion: "Grupo de personas con su propio cuestionario y su propia meta, por ejemplo docentes o estudiantes." },
      { termino: "Universo", definicion: "Total de personas o unidades que el estudio busca representar." },
      { termino: "Padrón", definicion: "Lista de las personas de un público con los datos para contactarlas." },
      { termino: "Barrido", definicion: "Registro del resultado de cada llamada a los contactos del padrón." },
      { termino: "Parte de campo", formas: ["Partes de campo"], definicion: "Reporte que el equipo entrega al terminar una aplicación o una jornada." },
      { termino: "UMP", definicion: "Unidad del trabajo territorial, con su manzana y su meta de encuestas." },
      { termino: "Curso-horario", formas: ["Cursos-horario"], definicion: "Combinación de un curso y un horario. Es la unidad que se selecciona y se visita en los estudios en aulas." },
    ],
  },
  {
    titulo: "Resultados",
    entradas: [
      { termino: "Tablero", formas: ["Tableros"], definicion: "Páginas de gráficos y cifras del estudio que se publican en la web. Se arma en Presentaciones, en Dashboard." },
    ],
  },
  {
    titulo: "Muestra",
    entradas: [
      { termino: "Marco muestral", definicion: "Lista completa de las unidades entre las que se hace la selección." },
      { termino: "Estrato", formas: ["Estratos"], definicion: "Grupo en que se divide el marco antes de seleccionar, por ejemplo facultad o distrito." },
      { termino: "Cuota", formas: ["Cuotas"], definicion: "Número de efectivas que corresponde a cada grupo, por ejemplo por sexo y edad." },
      { termino: "Titular", formas: ["Titulares"], definicion: "Unidad elegida en la selección original." },
      { termino: "Reemplazo", formas: ["Reemplazos"], definicion: "Unidad que ocupa el lugar de un titular que no se pudo aplicar." },
      { termino: "Reserva", formas: ["Reservas"], definicion: "Unidad seleccionada que se aplica solo si un titular lo necesita." },
      { termino: "Sobremuestra", definicion: "Encuestas planificadas por encima de la muestra para cubrir las que se pierden en campo." },
      { termino: "Efecto de diseño", definicion: "Aumento de la varianza por seleccionar grupos en lugar de personas. Con 2, la muestra necesaria se duplica." },
      { termino: "Margen de error", definicion: "Distancia máxima esperada entre el resultado de la muestra y el de la población, con el nivel de confianza elegido." },
    ],
  },
];

const clave = (texto: string) => texto.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");

const POR_FORMA = new Map<string, EntradaDelVocabulario>(
  VOCABULARIO.flatMap((grupo) => grupo.entradas).flatMap((entrada) =>
    [entrada.termino, ...(entrada.formas ?? [])].map((forma) => [clave(forma), entrada] as const)),
);

/** La entrada de un rótulo, o `null` si no está en el vocabulario. */
export function terminoDelVocabulario(rotulo: string): EntradaDelVocabulario | null {
  return POR_FORMA.get(clave(rotulo)) ?? null;
}
