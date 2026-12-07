// =============================================================================
// piezas/modelo/catalogo.ts — catálogo de piezas, listas fijas y grupos de la paleta
// =============================================================================
// Port del `P`, `CORTO`, `SIN`, `CAT`, `OPS`, `AOPS`, `FFECHA`, `CLASES` y `renderPaleta` del prototipo aprobado
// (`tmp/revamp-armador-piezas/index.html`). El campo `$n` de "una de las opciones marcadas" y "un dato de la vuelta
// número" se llama `$lugar` (en el contrato `n` es siempre número).
// =============================================================================

import type { CompareOp } from "../../../logic/ast";
import type { Categoria, ClaseParte, ClavePieza, ContextoArmador, ModoArmador, OpAritmetica, SpecPieza } from "../tipos";

const R: ModoArmador[] = ["restriccion"];
const C: ModoArmador[] = ["calculo"];
const RC: ModoArmador[] = ["restriccion", "calculo"];
const NINGUNO: ModoArmador[] = [];

type Fila = [forma: "c" | "v", categoria: Categoria, plantilla: string[], modos: ModoArmador[], extra?: Partial<SpecPieza>];

// Una fila por pieza: forma, grupo, frase y en qué modo aparece en la paleta (según `renderPaleta`).
const FILAS: Record<ClavePieza, Fila> = {
  resp: ["v", "valor", ["la respuesta"], R],
  preg: ["v", "pregunta", ["@id"], RC],
  num: ["v", "valor", ["#v"], RC],
  txt: ["v", "valor", ["&v"], RC],
  hoy: ["v", "fecha", ["hoy"], RC],
  anio: ["v", "fecha", ["el año actual"], R],
  entre: ["c", "comparar", ["$a", "está entre", "$lo", "y", "$hi"], R],
  cmp: ["c", "comparar", ["$a", "@op", "$b"], RC],
  llena: ["c", "comparar", ["$a", "tiene respuesta"], R],
  formato: ["c", "formato", ["$a", "tiene la forma", "@fmt"], R],
  y: ["c", "unir", [], RC, { pila: true }],
  o: ["c", "unir", [], RC, { pila: true }],
  no: ["c", "unir", ["no se cumple que", "?x"], RC],
  sola: ["c", "opciones", ["en la respuesta,", "@ops", "%sola"], R],
  exacto: ["c", "opciones", ["en la respuesta", "%marca", "exactamente", "#n", "opciones"], R],
  distinta: ["c", "comparar", ["la respuesta es distinta de", "@ps"], R],
  sumaIgual: ["c", "comparar", ["la respuesta es igual a la suma de", "@ps"], R],
  max: ["c", "opciones", ["en la respuesta", "%marca", "como máximo", "#n", "opciones"], R],
  min: ["c", "opciones", ["en la respuesta", "%marca", "al menos", "#n", "opciones"], R],
  marcada: ["c", "opciones", ["en", "@pm", "se marcó", "@opm"], NINGUNO],
  si: ["v", "decidir", [], C, { casos: true }],
  arit: ["v", "operar", ["$a", "@aop", "$b"], C],
  redondear: ["v", "operar", ["redondear", "$a", "a", "#n", "decimales"], C],
  primero: ["v", "operar", ["$a", "o, si está vacía,", "$b"], C],
  contar: ["v", "opciones", ["cuántas opciones se marcaron en", "@pm"], C],
  opcionN: ["v", "opciones", ["de las opciones marcadas en", "@pm", "la que va en el lugar", "$lugar"], C],
  textoOp: ["v", "opciones", ["el texto de la opción que guarda", "@pc", "entre las opciones de", "@pm"], C],
  vuelta: ["v", "repeticion", ["el número de esta vuelta"], C],
  sumaV: ["v", "repeticion", ["la suma de", "@pr", "en todas las vueltas"], C],
  cuantasV: ["v", "repeticion", ["cuántas vueltas tiene", "@rep"], C],
  donde: ["v", "repeticion", ["@pr", "en la vuelta de", "%rep", "en la que", "?c"], C],
  edad: ["v", "fecha", ["los años cumplidos desde", "@pf", "hasta hoy"], C],
  esOpcion: ["c", "opciones", ["@p1", "%es", "@ops"], RC],
  contarEn: ["v", "opciones", ["cuántas de", "@ps", "tienen", "@ops"], NINGUNO],
  promedio: ["v", "operar", [], C, { eqv: true }],
  sumaDe: ["v", "operar", [], C, { lista: true, frase: { cabecera: "la suma de", con: "más" } }],
  promedioDe: ["v", "operar", [], C, { lista: true, frase: { cabecera: "el promedio de", con: "y" } }],
  cuentaDonde: ["v", "repeticion", ["en cuántas vueltas de", "@rep", "se cumple que", "?c"], C],
  minutos: ["v", "fecha", ["los minutos entre", "$a", "y", "$b"], C],
  sumaP: ["v", "operar", [], C, { eqv: true }],
  equivale: ["v", "opciones", [], C, { eqv: true }],
  entero: ["v", "operar", ["la parte entera de", "$a"], C],
  comoNumero: ["v", "operar", ["$a", "como número"], C],
  azar: ["v", "operar", ["un número al azar entre 0 y 1"], C],
  unaVez: ["v", "operar", ["$a", "calculado una sola vez"], C],
  mayorV: ["v", "repeticion", ["el mayor valor de", "@pr", "en todas las vueltas"], C],
  menorV: ["v", "repeticion", ["el menor valor de", "@pr", "en todas las vueltas"], C],
  juntarV: ["v", "repeticion", ["las respuestas de", "@pr", "en todas las vueltas, separadas por", "&sep"], C],
  enVuelta: ["v", "repeticion", ["@pr", "en la vuelta número", "$lugar"], C],
  ahora: ["v", "fecha", ["la fecha y hora de ahora"], C],
  dias: ["v", "fecha", ["los días entre", "$a", "y", "$b"], RC],
  fechaComo: ["v", "fecha", ["$a", "escrita como", "@ff"], C],
  uuid: ["v", "texto", ["un identificador único"], C],
  tabla: ["v", "texto", ["el dato de la columna", "&col", "de la tabla", "&tabla", "en la fila donde", "&clave", "es igual a", "$a"], C],
  esEntero: ["c", "comparar", ["$a", "es un número entero"], R],
  decimales: ["c", "comparar", ["$a", "tiene como máximo", "#n", "decimales"], R],
  incluye: ["c", "opciones", ["la respuesta incluye", "@opcion"], R],
  // "unir" de dos queda para los árboles que ya lo usan; la paleta ofrece "unir textos", que admite los que hagan falta.
  unir: ["v", "texto", ["unir", "$a", "con", "$b"], NINGUNO],
  largo: ["v", "texto", ["cuántos caracteres tiene", "$a"], RC],
  parte: ["v", "texto", ["los caracteres del", "$lo", "al", "$hi", "de", "$a"], C],
  fechaHora: ["v", "fecha", ["$a", "como fecha y hora"], C],
  fechaHoraComo: ["v", "fecha", ["$a", "con fecha y hora escrita como", "@ff"], C],
  unica: ["c", "repeticion", ["la respuesta no se repite en otra vuelta"], R],
  haceDias: ["v", "fecha", ["hoy menos", "#n", "días"], RC],
  contiene: ["c", "texto", ["$a", "contiene", "$b"], RC],
  empiezaCon: ["c", "texto", ["$a", "empieza con", "$b"], RC],
  mayorDe: ["v", "operar", [], C, { lista: true, frase: { cabecera: "el mayor de", con: "y" } }],
  menorDe: ["v", "operar", [], C, { lista: true, frase: { cabecera: "el menor de", con: "y" } }],
  maxVueltas: ["c", "repeticion", ["como máximo", "#n", "vueltas cumplen que", "?c"], R],
  sumaDonde: ["v", "repeticion", ["la suma de", "@pr", "en las vueltas en que", "?c"], C],
  mayorDonde: ["v", "repeticion", ["el mayor valor de", "@pr", "en las vueltas en que", "?c"], C],
  menorDonde: ["v", "repeticion", ["el menor valor de", "@pr", "en las vueltas en que", "?c"], C],
  unirTextos: ["v", "texto", [], C, { lista: true, frase: { cabecera: "unir", con: "y" } }],
  promedioV: ["v", "repeticion", ["el promedio de", "@pr", "en todas las vueltas"], C],
  // El número al azar va en su propio cálculo ("un número al azar", "calculado una sola vez"): dentro de la misma
  // fórmula cada random() sortea otro número y los valores ya no saldrían con la misma probabilidad.
  sorteo: ["v", "operar", ["$a"], C, { lista: true, frase: { cabecera: "uno al azar entre", con: "o", pie: "según el número al azar" } }],
};

/** Nombre corto en la paleta (`CORTO` del prototipo). */
const NOMBRE: Record<ClavePieza, string> = {
  entre: "está entre", cmp: "es mayor, menor o igual que", llena: "tiene respuesta", formato: "tiene la forma",
  sola: "no se marcan junto con otras", max: "se marcan como máximo", min: "se marcan al menos", marcada: "se marcó la opción",
  y: "se cumplen todas", o: "se cumple alguna", no: "no se cumple que", resp: "la respuesta", num: "un número",
  txt: "un texto", hoy: "hoy", anio: "el año actual", largo: "cuántos caracteres tiene", si: "según el caso",
  arit: "operar dos valores", redondear: "redondear", primero: "si está vacía, usar otro valor",
  contar: "cuántas opciones se marcaron", opcionN: "una de las opciones marcadas", textoOp: "el texto de una opción",
  vuelta: "el número de esta vuelta", sumaV: "la suma en todas las vueltas", cuantasV: "cuántas vueltas hay",
  donde: "un dato de la vuelta que cumple", edad: "años cumplidos desde una fecha", unir: "unir textos",
  entero: "la parte entera", comoNumero: "como número", azar: "un número al azar", unaVez: "calculado una sola vez",
  mayorV: "el mayor valor entre vueltas", menorV: "el menor valor entre vueltas",
  juntarV: "juntar las respuestas de las vueltas", enVuelta: "un dato de la vuelta número",
  ahora: "la fecha y hora de ahora", dias: "los días entre dos fechas", fechaComo: "una fecha escrita como",
  uuid: "un identificador único", tabla: "un dato de una tabla externa", esEntero: "es un número entero",
  decimales: "tiene como máximo N decimales", incluye: "la respuesta incluye", sumaDe: "la suma de varios valores",
  promedioDe: "el promedio de varios valores", cuentaDonde: "en cuántas vueltas se cumple",
  minutos: "los minutos entre dos momentos", exacto: "se marcan exactamente", distinta: "la respuesta es distinta de",
  sumaIgual: "es igual a la suma de", equivale: "el puntaje de una respuesta",
  esOpcion: "una pregunta es o incluye tal opción", contarEn: "cuántas preguntas tienen tal opción",
  promedio: "el promedio con equivalencias", sumaP: "la suma con equivalencias", preg: "otra pregunta",
  parte: "una parte de un texto", fechaHora: "como fecha y hora", fechaHoraComo: "una fecha y hora escrita como",
  unica: "no se repite en otra vuelta",
  haceDias: "hoy menos N días", contiene: "contiene", empiezaCon: "empieza con",
  mayorDe: "el mayor de varios valores", menorDe: "el menor de varios valores",
  maxVueltas: "como máximo N vueltas cumplen", sumaDonde: "la suma en las vueltas que cumplen",
  mayorDonde: "el mayor valor en las vueltas que cumplen", menorDonde: "el menor valor en las vueltas que cumplen",
  unirTextos: "unir textos", promedioV: "el promedio entre vueltas", sorteo: "uno al azar entre varios valores",
};

/** Palabras del oficio para el buscador (`SIN` del prototipo). */
const SINONIMOS: Partial<Record<ClavePieza, string>> = {
  entre: "rango entre mínimo máximo desde hasta límites", cmp: "mayor menor igual distinto comparar límite",
  llena: "vacía obligatoria tiene respuesta", formato: "dni celular correo ruc hora año patrón regex",
  sola: "ninguno ninguna exclusiva excluyente sola no sabe no opina no responde", max: "máximo como mucho hasta",
  min: "mínimo al menos", marcada: "seleccionó marcó opción", y: "todas y and", o: "alguna o or alternativa",
  no: "negación no se cumple", resp: "respuesta", num: "número cifra", txt: "texto palabra", preg: "pregunta respuesta",
  anio: "año actual", hoy: "fecha hoy", largo: "caracteres longitud largo", si: "si entonces caso condicional según",
  arit: "suma resta multiplicar dividir más menos", redondear: "redondear decimales", primero: "vacía reemplazo coalesce",
  contar: "contar marcadas cuántas", opcionN: "opción vuelta número", textoOp: "texto etiqueta opción nombre",
  vuelta: "posición vuelta número fila", sumaV: "suma total repetición vueltas", cuantasV: "cuántas vueltas filas",
  donde: "filtrar vuelta donde fila", edad: "edad años cumplidos fecha", unir: "concatenar unir juntar texto",
  entero: "entero truncar int", comoNumero: "número convertir number", azar: "azar aleatorio random sorteo",
  unaVez: "una vez fijar once", mayorV: "mayor máximo max vueltas", menorV: "menor mínimo min vueltas",
  juntarV: "juntar lista join vueltas", enVuelta: "vuelta número indexed fila", ahora: "ahora hora now",
  dias: "días diferencia entre fechas", fechaComo: "formato fecha año mes día", uuid: "identificador único uuid código",
  tabla: "tabla externa pulldata csv", esEntero: "entero sin decimales", decimales: "decimales máximo",
  incluye: "incluye marcó opción selected", sumaDe: "suma total puntaje conocimientos correctas invertidos",
  promedioDe: "promedio índice invertidos escala", cuentaDonde: "contar cuántos menores miembros cumplen",
  minutos: "duración minutos entrevista inicio fin", exacto: "exactamente justo cantidad ranking principales",
  distinta: "distinta diferente repetir ranking prioridad no repetir",
  sumaIgual: "suma total igual partes hombres mujeres cuadre", equivale: "equivale recodificar puntaje categoría valor",
  esOpcion: "opción categoría respondió es igual acuerdo", contarEn: "contar cuántas veces acuerdo escala categoría",
  promedio: "promedio media puntaje índice escala", sumaP: "suma puntaje total escala índice",
  parte: "substr parte recortar extraer primeros últimos caracteres subcadena código",
  fechaHora: "date-time convertir fecha hora número días",
  fechaHoraComo: "format-date-time formato fecha hora minutos segundos",
  unica: "único única repetir repetida duplicado vueltas miembros jefe distinto",
  haceDias: "días atrás antes hace pasado reciente últimos fecha límite",
  contiene: "contiene incluye texto palabra espacio contains",
  empiezaCon: "empieza comienza inicia prefijo starts-with celular 9",
  mayorDe: "mayor máximo max varios valores", menorDe: "menor mínimo min varios valores",
  maxVueltas: "como máximo un solo jefe vueltas miembros cuántos cumplen límite",
  sumaDonde: "suma total vueltas filtrar donde cumplen ingreso miembros",
  mayorDonde: "mayor máximo max vueltas donde cumplen", menorDonde: "menor mínimo min vueltas donde cumplen",
  unirTextos: "concatenar unir juntar texto saludo nombre concat", promedioV: "promedio media vueltas miembros repetición",
  sorteo: "sorteo azar aleatorio random rotar orden grupo equiprobable",
};

export const PIEZAS: Record<ClavePieza, SpecPieza> = Object.fromEntries(
  (Object.keys(FILAS) as ClavePieza[]).map((k) => {
    const [f, categoria, plantilla, modos, extra] = FILAS[k];
    const spec: SpecPieza = {
      forma: f === "c" ? "condicion" : "valor",
      categoria,
      plantilla,
      nombre: NOMBRE[k],
      sinonimos: SINONIMOS[k] ?? "",
      modos,
      ...extra,
    };
    return [k, spec];
  }),
) as Record<ClavePieza, SpecPieza>;

export const CLAVES = Object.keys(FILAS) as ClavePieza[];

/** Título de cada grupo de la paleta (`CAT` del prototipo). */
export const TITULO_CATEGORIA: Record<Categoria, string> = {
  comparar: "Comparar", formato: "Formato", unir: "Unir condiciones", opciones: "Opciones marcadas", valor: "Valores",
  pregunta: "Respuestas", decidir: "Decidir", operar: "Operar", repeticion: "Repeticiones", fecha: "Fechas", texto: "Texto",
};

export const OPS: [CompareOp, string][] = [
  ["=", "es igual a"], ["!=", "es distinta de"], [">", "es mayor que"], [">=", "es mayor o igual que"],
  ["<", "es menor que"], ["<=", "es menor o igual que"],
];
export const AOPS: [OpAritmetica, string][] = [
  ["+", "más"], ["-", "menos"], ["*", "por"], ["div", "dividido entre"], ["mod", "el resto de dividir entre"],
];
export const FFECHA: [string, string][] = [
  ["%d/%m/%Y", "día/mes/año"], ["%Y", "año"], ["%m", "mes"], ["%d", "día"], ["%H:%M", "hora"],
  ["%d/%m/%Y %H:%M", "día/mes/año y hora"],
];

/** Clase de una parte de "tiene la forma": rótulo y fragmento de la expresión regular. */
export const CLASES: Record<ClaseParte, { rotulo: string; re: string | null }> = {
  dig: { rotulo: "dígitos", re: "[0-9]" },
  dig19: { rotulo: "dígitos del 1 al 9", re: "[1-9]" },
  mayus: { rotulo: "letras mayúsculas", re: "[A-Z]" },
  minus: { rotulo: "letras minúsculas", re: "[a-z]" },
  letra: { rotulo: "letras", re: "[A-Za-zÁÉÍÓÚáéíóúÑñ]" },
  espacio: { rotulo: "letras o espacios", re: "[A-Za-zÁÉÍÓÚáéíóúÑñ ]" },
  sinEspacio: { rotulo: "caracteres sin espacios", re: "[^ ]" },
  fijo: { rotulo: "el texto", re: null },
  correo: { rotulo: "un correo completo", re: null },
};
/**
 * Otras formas de escribir una clase que la regla abierta puede traer (`\d` por `[0-9]`, `\S` por un carácter que no
 * es espacio). Se leen como esa clase y se vuelven a escribir igual mientras la parte siga siendo de esa clase.
 */
export const ALIAS_CLASE: Record<string, ClaseParte> = { "\\d": "dig", "\\S": "sinEspacio" };

export const FRAG_CORREO = "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}";

/** Piezas que no llevan nada adentro: en la lectura no se ponen entre paréntesis. */
export const HOJAS = new Set<ClavePieza>(["resp", "preg", "num", "txt", "hoy", "anio", "ahora", "azar", "uuid", "haceDias"]);

/** Grupos de la paleta por modo y, en Restricciones, por tipo de la pregunta (`renderPaleta` del prototipo). */
export function gruposDePaleta(ctx: ContextoArmador): { categoria: Categoria; titulo: string; piezas: ClavePieza[] }[] {
  const tipo = ctx.actual.tipo;
  let grupos: [Categoria, ClavePieza[]][];
  if (ctx.modo === "restriccion") {
    const numerica = tipo === "integer" || tipo === "decimal";
    let comparar: ClavePieza[] = ["entre", "cmp", "llena", "distinta", "sumaIgual", "esOpcion", "esEntero", "decimales"];
    // esEntero y decimales solo para decimal: en un entero sobran.
    if (tipo !== "decimal") comparar = comparar.filter((k) => k !== "esEntero" && k !== "decimales");
    // En opción múltiple no se compara la respuesta con números: se cuentan o se miran las opciones marcadas.
    if (tipo === "select_multiple") comparar = ["llena", "esOpcion"];
    if (!numerica) comparar = comparar.filter((k) => k !== "sumaIgual");
    // En opción única no hay orden que comparar: se compara el código. Una hora sí se compara ("la hora de fin es
    // posterior a la de inicio", `. > ${hora_ini}`), pero solo con otra hora: no hay pieza para escribir una hora fija
    // y una cifra o un texto no son una hora (`unidades.ts` lo impide al armar). El otro lado es entonces otra pregunta
    // de hora; sin ninguna en el formulario, la comparación no tendría con qué llenarse y no se ofrece.
    const otraHora = ctx.preguntas.some((p) => p.tipo === "time" && p.nombre !== ctx.actual.nombre);
    if (tipo === "select_one" || (tipo === "time" && !otraHora)) comparar = comparar.filter((k) => k !== "entre" && k !== "cmp");
    grupos = [
      ["comparar", comparar],
      ["formato", ["formato"]],
      ["opciones", ["incluye", "sola", "max", "min", "exacto"]],
      ["unir", ["o", "y", "no"]],
      ["valor", ["resp", "num", "txt"]],
      ["fecha", ["hoy", "anio", "dias", "haceDias"]],
      ["texto", ["largo", "contiene", "empiezaCon"]],
      // Solo en una pregunta que vive directamente en una repetición (decisión de Gonzalo, 2026-12-06).
      ["repeticion", ctx.actual.repeticion ? ["unica", "maxVueltas"] : []],
    ];
    if (tipo !== "select_multiple") grupos = grupos.filter(([g]) => g !== "opciones");
    // "Tiene la forma" y "cuántos caracteres tiene" miden un texto: en el corpus de referencia (`e13`) solo aparecen
    // en restricciones de preguntas de texto.
    if (tipo !== "text") grupos = grupos.filter(([g]) => g !== "formato" && g !== "texto");
    // Sin mezclar unidades: "hoy" y "los días entre" son de una fecha; "el año actual" es un número y no va en una
    // fecha, una hora ni un texto; en una fecha, una hora o un número no hay texto fijo que comparar (en XPath 1.0
    // la comparación de orden convierte el texto en número y da NaN; ver `unidades.ts`). En el corpus de referencia (`e13`), "hoy" solo
    // aparece en restricciones de fecha (y de una nota), y "el año actual" y "los días entre" en ninguna otra.
    // Se ofrecen por los tipos donde caben, no se quitan de los que sobran: con una lista de exclusión, un tipo que
    // no estaba en ella (una nota, un código de barras, un punto GPS, una opción de archivo) recibía "hoy".
    const fuera = new Set<ClavePieza>([
      ...(!TIPOS_CON_DIA.has(tipo) ? (["hoy", "dias", "haceDias"] as const) : []),
      ...(!TIPOS_NUMERO.has(tipo) ? (["anio"] as const) : []),
      ...(TIPOS_FECHA.has(tipo) || TIPOS_NUMERO.has(tipo) ? (["txt"] as const) : []),
      ...(tipo === "time" ? (["num"] as const) : []),
    ]);
    grupos = grupos.map(([g, ks]): [Categoria, ClavePieza[]] => [g, ks.filter((k) => !fuera.has(k))]);
  } else {
    grupos = [
      ["decidir", ["si", "cmp", "o", "y", "no"]],
      ["operar", ["sumaDe", "promedioDe", "mayorDe", "menorDe", "promedio", "sumaP", "arit", "redondear", "entero", "primero", "comoNumero", "unaVez", "azar", "sorteo"]],
      ["valor", ["num", "txt"]],
      ["opciones", ["esOpcion", "equivale", "contar", "opcionN", "textoOp"]],
      ["repeticion", ["vuelta", "sumaV", "promedioV", "cuantasV", "cuentaDonde", "mayorV", "menorV", "enVuelta", "donde", "juntarV", "sumaDonde", "mayorDonde", "menorDonde"]],
      ["fecha", ["hoy", "haceDias", "ahora", "edad", "dias", "minutos", "fechaComo", "fechaHoraComo", "fechaHora"]],
      ["texto", ["unirTextos", "largo", "parte", "contiene", "empiezaCon", "uuid", "tabla"]],
    ];
  }
  // Un valor suelto solo sirve si alguna condición lo recibe: una de la paleta que compara dos valores ("está entre",
  // "es mayor, menor o igual que") o la comparación que el lector abre en reglas reales de ese tipo aunque la paleta
  // no la ofrezca (`COMPARACION_LEIDA`). Sin ninguna, los valores no tienen dónde ir y no se ofrecen.
  const piezas = grupos.flatMap(([, ks]) => ks);
  if (!piezas.some(comparaValores)) {
    const leida = ctx.modo === "restriccion" ? COMPARACION_LEIDA[tipo] : undefined;
    grupos = grupos.map(([g, ks]): [Categoria, ClavePieza[]] => [g, ks.filter((k) => PIEZAS[k].forma !== "valor" || !!leida?.includes(k))]);
  }
  return grupos
    .filter(([, ks]) => ks.length > 0)
    .map(([categoria, piezas]) => ({ categoria, titulo: TITULO_CATEGORIA[categoria], piezas }));
}

/** Tipos de pregunta cuya respuesta es una fecha o una hora. */
export const TIPOS_FECHA = new Set(["date", "datetime", "time"]);
/** Tipos cuya respuesta es una fecha con día: los únicos donde se ofrecen "hoy" y "los días entre". */
export const TIPOS_CON_DIA = new Set(["date", "datetime"]);
/** Tipos cuya respuesta es un número: los únicos donde se ofrece "el año actual". */
export const TIPOS_NUMERO = new Set(["integer", "decimal", "range"]);

/**
 * Valores que recibe la comparación con la respuesta que el lector abre en reglas reales de un tipo cuya paleta no
 * ofrece "es mayor, menor o igual que" (o no siempre, como una hora). En opción única, `. != '0'` (HSVG2026, P5 a P8, P21, P50) se abre como "la
 * respuesta es distinta de 0": sin estas piezas, el hueco vaciado no se puede volver a llenar.
 */
const COMPARACION_LEIDA: Partial<Record<string, ClavePieza[]>> = {
  select_one: ["resp", "num", "txt"],
  // En una hora, el único valor suelto es la respuesta: con otra pregunta de hora en el formulario, la comparación
  // de la paleta lo recibe; sin ninguna, una regla escrita antes y abierta por el lector (`${hora_fin} > .`, o una
  // hora comparada con otra que ya no existe) puede volver a llenar el hueco vaciado con la respuesta.
  time: ["resp"],
};

/** Condición con dos o más huecos de valor: compara valores entre sí. */
function comparaValores(k: ClavePieza): boolean {
  const sp = PIEZAS[k];
  return sp.forma === "condicion" && sp.plantilla.filter((t) => t[0] === "$").length >= 2;
}
