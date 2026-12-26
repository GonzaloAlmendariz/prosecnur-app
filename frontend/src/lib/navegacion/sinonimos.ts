// Otras palabras con que se busca una vista. El rótulo no cambia: solo la encuentra quien la llama de otra forma.
// La clave es la del manifiesto. Con "*" vale para el nodo en cualquier modo del módulo.

const SINONIMOS: readonly (readonly [string, string])[] = [
  ["calc-muestra", "tamaño margen error confianza universo"],
  ["calc-muestra/*/seleccion", "azar muestreo aleatorio titulares reservas"],
  ["calc-muestra/*/aulas", "azar muestreo aleatorio titulares"],
  ["editor-xlsform", "cuestionario encuesta kobo xlsform surveymonkey instrumento"],
  ["editor-xlsform/*/constructor", "editor preguntas secciones cuestionario"],
  ["editor-xlsform/*/hojas", "excel survey choices"],
  ["editor-xlsform/*/opciones", "alternativas escala likert catalogo"],
  ["editor-xlsform/*/logica", "saltos condiciones relevant flujo"],
  ["editor-xlsform/*/restricciones", "validacion constraint limites"],
  ["editor-xlsform/*/filtros", "cascada choice_filter"],
  ["editor-xlsform/*/probar", "simular vista previa"],
  ["editor-xlsform/*/impreso", "pdf papel imprimir word"],
  ["editor-xlsform/*/resumen", "avisos diagnostico revision contenido"],
  ["hojas-ruta", "manzanas ump mapa cartografia croquis"],
  ["hojas-ruta/ump/seleccion", "azar pdf descargar"],
  ["material-campo", "fichas qr enlaces correo campaña impresos"],
  ["material-campo/correo", "mailchimp invitacion recordatorio email envio"],
  ["material-campo/correo/preparacion/calendario", "recordatorio recordatorios fechas invitacion"],
  ["material-campo/correo/preparacion/editor", "plantilla asunto mensaje invitacion"],
  ["material-campo/correo/preparacion/contactos", "base directorio padron lista envio"],
  ["material-campo/telefonica/preparacion/operadores", "enumeradores encuestadores llamadas"],
  ["material-campo/telefonica/preparacion/plantilla", "excel llamadas"],
  ["material-campo/territorial/salida/paquetes", "pdf imprimir encuestadores"],
  ["monitoreo", "campo seguimiento supervision"],
  ["monitoreo/*/insumos", "kobo surveymonkey sheets drive conexion conectar sincronizar actualizar"],
  ["monitoreo/*/insumos/fuentes", "kobo surveymonkey sheets drive conexion"],
  ["monitoreo/*/insumos/conexiones", "kobo sheets drive"],
  ["monitoreo/*/insumos/aplicadores", "enumeradores encuestadores equipo"],
  ["monitoreo/*/modelo", "metas objetivos"],
  ["monitoreo/*/control", "alertas casos por revisar"],
  ["monitoreo/*/control/equipo", "enumeradores encuestadores operadores supervisores productividad"],
  ["monitoreo/*/control/calidad", "duracion alertas inconsistencias"],
  ["monitoreo/*/control/recorrido", "mapa ubicacion"],
  ["monitoreo/*/avance", "efectivas cobertura porcentaje"],
  ["monitoreo/*/avance/salidas", "excel pdf descargar exportar reporte"],
  ["monitoreo/*/avance/entregas", "excel pdf descargar exportar reporte"],
  ["procesamiento/carga", "base importar excel spss sav datos subir"],
  ["procesamiento/validacion", "limpieza depuracion inconsistencias calidad"],
  ["procesamiento/validacion/hallazgos", "limpieza errores inconsistencias duplicados"],
  ["procesamiento/codificacion", "abiertas otros categorias"],
  ["procesamiento/analitica/ponderacion", "pesos factores expansion"],
  ["procesamiento/analitica/frecuencias", "tablas porcentajes excel"],
  ["procesamiento/analitica/cruces", "tablas segmentos comparar excel"],
  ["procesamiento/analitica/indicadores", "indices top two box promedio"],
  ["procesamiento/analitica/entrega", "excel spss sav base final libro codigos exportar descargar"],
  ["procesamiento/graficos", "powerpoint ppt word informe laminas"],
  ["procesamiento/graficos/salida", "powerpoint ppt pptx word docx exportar descargar"],
  ["procesamiento/graficos/identidad", "colores paleta plantilla logo"],
  ["dashboard", "tablero"],
  ["dashboard/recorridos", "presentacion exponer escenas"],
  ["dashboard/publicacion", "compartir enlace html web"],
  ["dashboard/publicacion/paquete", "html descargar exportar"],
];

const COMPILADOS = SINONIMOS.map(([clave, palabras]) => [new RegExp(`^${clave.replace(/\*/g, "[^/]+")}$`), palabras] as const);

export function sinonimosDe(clave: string): string {
  return COMPILADOS.filter(([patron]) => patron.test(clave)).map(([, palabras]) => palabras).join(" ");
}

/** Los modos de cada módulo que corresponden a un tipo de estudio. Lo demás es de otros tipos. */
const MODOS_DEL_ESTUDIO: Record<string, readonly string[]> = {
  telefonico: ["monitoreo/telefonico", "material-campo/telefonica", "calc-muestra/marco-disponible"],
  territorial: ["monitoreo/territorial", "material-campo/territorial", "calc-muestra/territorial-handoff", "calc-muestra/marco-disponible", "hojas-ruta/ump", "hojas-ruta/cuotas"],
  aulas_universitarias: ["monitoreo/aulas", "material-campo/aulas", "calc-muestra/opinion-universitaria"],
  acreditacion: ["monitoreo/acreditacion", "material-campo/correo", "material-campo/telefonica", "calc-muestra/acreditacion"],
};

/** La vista es de otro tipo de estudio. Sin un tipo conocido no se aparta ninguna. */
export function esDeOtroTipo(clave: string, familia: string | null | undefined): boolean {
  const propios = familia ? MODOS_DEL_ESTUDIO[familia] : undefined;
  const [modulo, modo] = clave.split("/");
  if (!propios || !modo || !["monitoreo", "material-campo", "calc-muestra", "hojas-ruta"].includes(modulo!)) return false;
  return !propios.includes(`${modulo}/${modo}`);
}

export const patronesDeSinonimos = (): RegExp[] => COMPILADOS.map(([patron]) => patron);
