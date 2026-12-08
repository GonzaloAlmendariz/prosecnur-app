/**
 * Rótulo corto de una pregunta, para el título de un bloque y el nombre de un
 * filtro (prototipo aprobado, `TB.rotuloCorto`). Manda el rótulo que puso el
 * analista (`rotulos[variable]`); este recorte es el de partida cuando no hay.
 *
 * Quita los signos de pregunta y exclamación, la cláusula de entrada ("En
 * comparación con el año pasado,", "Si respondió sí:"), la fórmula
 * interrogativa ("¿Cuál es el", "¿En qué", "¿Cree que") y corta antes del
 * primer verbo o "que" que abre una subordinada. Deja hasta cuatro palabras,
 * corta en frontera de palabra y nunca termina en preposición, artículo ni
 * conjunción. El enunciado completo va en el título al pasar el puntero.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

export const PALABRAS_DEL_ROTULO = 4;

const SIGNOS = /[¿?¡!"\u201C\u201D\u00AB\u00BB]/g;
/** Palabras con las que un rótulo no puede terminar. */
const COLGANTES = new Set([
  "a", "al", "ante", "con", "de", "del", "desde", "e", "el", "en", "entre", "hacia", "hasta", "la", "las", "lo", "los",
  "mi", "mis", "ni", "o", "para", "por", "que", "según", "sin", "sobre", "su", "sus", "tu", "tus", "u", "un", "una", "unos", "unas", "y",
  "ese", "esa", "esos", "esas", "este", "esta", "estos", "estas",
]);
/** Fórmula interrogativa o de opinión al inicio. */
const ENTRADA =
  /^(?:(?:en|de|con|a|por|para)\s+)?(?:qu[eé]|cu[aá]l(?:es)?|c[oó]mo|d[oó]nde|cu[aá]ndo|cu[aá]nt[oa]s?|qui[eé]n(?:es)?)(?=\s|$)\s*(?:(?:es|son|fue|era|describe|considera|cree)(?=\s|$)\s*(?:mejor\s+)?)?/i;
const OPINION = /^(?:usted\s+)?(?:cree|considera|piensa|dir[ií]a|sabe|recuerda|siente)\s+que\s+/i;
const ARTICULO = /^(?:el|la|los|las|su|sus|un|una|lo)\s+/i;
/** Palabras que abren una subordinada o son el verbo de la pregunta: el rótulo termina antes. */
const CORTE = new Set([
  "que", "cuando", "donde", "porque", "si", "vive", "viven", "tiene", "tienen", "ha", "han", "es", "son", "está", "están",
  "fue", "fueron", "completó", "trabaja", "realiza", "cuenta", "cuentan", "puede", "pueden", "debe", "suelen", "suele",
]);

function capitalizar(t: string): string {
  return t ? t.charAt(0).toLocaleUpperCase("es") + t.slice(1) : t;
}

function sinColgantes(palabras: string[]): string[] {
  const out = [...palabras];
  while (out.length > 1 && COLGANTES.has(out[out.length - 1].toLocaleLowerCase("es"))) out.pop();
  return out;
}

/** ¿El texto parece un enunciado de pregunta y no un rótulo? */
export function esEnunciado(texto: string): boolean {
  const t = texto.trim();
  return /[¿?]/.test(t) || t.split(/\s+/).length > 6;
}

/** El punto final de una oración no va en un rótulo ("Los espacios de estudio son suficientes."). */
function sinPuntoFinal(t: string): string {
  return t.replace(/(?<!\.)[.;:]+$/u, "").trim();
}

/** Palabras que solo gradúan lo que sigue: un rótulo que empieza por ellas no nombra nada ("Tan satisfecho"). */
const GRADUADORES = new Set(["tan", "muy", "más", "menos", "bastante", "poco"]);

/**
 * Rótulo corto de un enunciado. Un texto que ya es corto queda igual, sin el punto final.
 *
 * Si el recorte no sirve, va el enunciado entero (sin el punto final): cuando queda una sola palabra antes del verbo y
 * lo que nombra la pregunta viene después ("La Unidad cuenta con servicios de tutoría académica." daba "Unidad"), o
 * cuando el recorte empieza por una palabra que solo gradúa ("¿qué tan satisfecho está…?" daba "Tan satisfecho").
 */
export function rotuloCorto(enunciado: string, maximo = PALABRAS_DEL_ROTULO): string {
  const limpio = sinPuntoFinal(enunciado.replace(/\s+/g, " ").trim());
  if (!limpio) return "";
  // Una oración con punto final y varias palabras ("Los espacios de estudio son suficientes.") también se recorta.
  const oracion = /[.]\s*$/.test(enunciado.trim()) && limpio.split(" ").length >= 4;
  if (!esEnunciado(limpio) && !oracion) return limpio;
  let t = limpio.replace(SIGNOS, "").trim();
  // Cláusula de entrada: lo que va antes de la primera coma o dos puntos, si después queda una pregunta.
  const m = /^[^,:]{3,60}[,:]\s*(.+)$/.exec(t);
  if (m && m[1].split(" ").length >= 2) t = m[1];
  // Tras un interrogativo ("¿Cuánta confianza tiene…?") la palabra suelta es lo que se pregunta y sí nombra la pregunta.
  const preguntaPorAlgo = ENTRADA.test(t);
  t = t.replace(ENTRADA, "").replace(OPINION, "").replace(ARTICULO, "").trim();
  const palabras = t.split(" ").filter(Boolean);
  // "Sabe qué es ACNUR": tras un interrogativo el verbo es parte de la pregunta y no corta.
  const interrogativo = /^(?:qu[eé]|cu[aá]l(?:es)?|c[oó]mo|d[oó]nde|qui[eé]n(?:es)?)$/i;
  const corte = palabras.findIndex(
    (p, i) => i > 0 && CORTE.has(p.toLocaleLowerCase("es").replace(/[.,;:]$/, "")) && !interrogativo.test(palabras[i - 1]),
  );
  // Una oración corta solo se recorta antes de su verbo ("Los espacios de estudio son suficientes."); sin un verbo que la
  // corte va entera, porque el tope de palabras le quitaría lo que la distingue ("…la competencia: Tributación.").
  if (oracion && !esEnunciado(limpio) && corte <= 0) return limpio;
  const hasta = palabras.slice(0, corte > 0 ? corte : palabras.length).slice(0, maximo).map((p) => p.replace(/[.,;:]$/, ""));
  const final = sinColgantes(hasta);
  const sueltaAntesDelVerbo = !preguntaPorAlgo && final.length === 1 && corte === 1 && palabras.length - corte >= 3;
  const graduada = final.length > 0 && GRADUADORES.has(final[0].toLocaleLowerCase("es"));
  if (sueltaAntesDelVerbo || graduada) return limpio;
  return capitalizar(final.join(" ") || limpio.split(" ").slice(0, maximo).join(" "));
}

/** Interrogativo de lugar, tiempo o modo al inicio: lo que queda tras quitarlo empieza por el verbo ("Vives actualmente"). */
const ADVERBIAL = /^(?:(?:en|de|desde|hasta|hacia|para|por|con|a)\s+)?(?:d[oó]nde|ad[oó]nde|cu[aá]ndo|c[oó]mo|por\s+qu[eé])(?=\s|$)/i;

/**
 * El rótulo corto si se lee como una frase entera; `null` si deja la frase cortada (prueba con un estudio real, D5). Se
 * corta cuando:
 *
 * - el recorte llega al tope de palabras antes del verbo o de la subordinada ("Además de tus estudios universitarios
 *   ¿trabajas…?" daba "Además de tus estudios");
 * - termina en una preposición o un artículo que hubo que quitar ("Confío en que…" daba "Confío");
 * - lo que va antes del signo de pregunta es una entrada sin coma ("En el último mes ¿qué medios…?");
 * - el enunciado pregunta dónde, cuándo, cómo o por qué: sin el interrogativo queda el verbo ("Vives actualmente").
 *
 * Un texto que ya es un rótulo (no es enunciado) se devuelve tal cual. Lo usa el titular de una escena: ahí un rótulo
 * cortado no sirve y va el enunciado (`titularDeEnunciado`).
 */
export function rotuloCortoEntero(enunciado: string, maximo = PALABRAS_DEL_ROTULO): string | null {
  const limpio = enunciado.replace(/\s+/g, " ").trim();
  if (!limpio) return null;
  if (!esEnunciado(limpio)) return limpio;
  let t = limpio.replace(SIGNOS, "").trim();
  const m = /^[^,:]{3,60}[,:]\s*(.+)$/.exec(t);
  const conEntrada = !!(m && m[1].split(" ").length >= 2);
  if (conEntrada && m) t = m[1];
  // Una pregunta que empieza a media frase, tras una entrada sin coma.
  if (!conEntrada && limpio.indexOf("¿") > 0) return null;
  if (ADVERBIAL.test(t)) return null;
  t = t.replace(ENTRADA, "").replace(OPINION, "").replace(ARTICULO, "").trim();
  const palabras = t.split(" ").filter(Boolean);
  const interrogativo = /^(?:qu[eé]|cu[aá]l(?:es)?|c[oó]mo|d[oó]nde|qui[eé]n(?:es)?)$/i;
  const corte = palabras.findIndex((p, i) => i > 0 && CORTE.has(p.toLocaleLowerCase("es").replace(/[.,;:]$/, "")) && !interrogativo.test(palabras[i - 1]));
  const hastaElCorte = corte > 0 ? corte : palabras.length;
  if (hastaElCorte > maximo) return null;
  const hasta = palabras.slice(0, hastaElCorte).map((p) => p.replace(/[.,;:]$/, ""));
  if (sinColgantes(hasta).length !== hasta.length) return null;
  const corto = rotuloCorto(limpio, maximo);
  return corto || null;
}

/** Titular de una pregunta sin rótulo del analista: su rótulo corto si se lee entero; si no, el enunciado (D5). */
export function titularDeEnunciado(enunciado: string): string {
  return rotuloCortoEntero(enunciado) ?? enunciado.replace(/\s+/g, " ").trim();
}

/** Palabras con que un enunciado común no termina: lo que seguía se cortó. */
const COLGANTES_DEL_COMUN = new Set([...COLGANTES, "se"]);

/**
 * Lo que comparten al inicio los enunciados de varias preguntas, palabra a palabra, sin terminar en preposición, artículo
 * ni conjunción y sin signos al final; `null` si comparten menos de tres palabras. Es el título de partida de un bloque de
 * varias preguntas (D5); el motor usa la misma regla en la plantilla (`dashboard_tablero_secciones.R`).
 */
export function enunciadoComun(enunciados: readonly string[]): string | null {
  const textos = enunciados.map((e) => e.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (textos.length < 2) return null;
  const palabras = textos.map((t) => t.split(" "));
  const menor = Math.min(...palabras.map((p) => p.length));
  let k = 0;
  while (k < menor && new Set(palabras.map((p) => p[k].toLocaleLowerCase("es"))).size === 1) k += 1;
  const comun = palabras[0].slice(0, k);
  while (comun.length && COLGANTES_DEL_COMUN.has(comun[comun.length - 1].toLocaleLowerCase("es").replace(/[^\p{L}]+$/u, ""))) comun.pop();
  if (comun.length < 3) return null;
  return comun.join(" ").replace(/[\s\p{P}]+$/u, "");
}

/** Lo que hace falta de una pregunta de la fuente para nombrar un bloque de varias. */
export type PreguntaDeVarias = { etiqueta: string; seccion: { id: string; etiqueta: string } | null; contexto: string | null };

/**
 * Título de partida de un bloque de varias preguntas (D5), con la regla de la plantilla (`dashboard_tablero_secciones.R`,
 * `.tablero_titulo_de_bateria`): el nombre de la sección del instrumento si todas están en la misma; si no, la nota que
 * abre su batería; sin ninguno, el enunciado que comparten. `null` si nada las nombra: el bloque se llama por su tipo.
 * Es para quien arma el bloque con la fuente a mano (el inspector al sumar preguntas).
 */
export function tituloDeVariasPreguntas(preguntas: readonly PreguntaDeVarias[]): string | null {
  if (preguntas.length < 2) return null;
  const secciones = new Set(preguntas.map((p) => p.seccion?.id ?? ""));
  const seccion = secciones.size === 1 ? preguntas[0].seccion?.etiqueta?.trim() : "";
  if (seccion) return seccion;
  const notas = new Set(preguntas.map((p) => p.contexto?.trim() ?? ""));
  const nota = notas.size === 1 ? [...notas][0] : "";
  if (nota) return nota;
  return enunciadoComun(preguntas.map((p) => p.etiqueta));
}

/** Lo que se sabe de la batería de una pregunta: la nota que la abre y el grupo del cuestionario que la contiene. */
export type BateriaDePregunta = { contexto?: string | null; seccion?: { id: string; etiqueta: string } | null } | undefined;

/**
 * Título de partida de un bloque de varias preguntas que se dibuja sin título propio: la nota que abre su batería si
 * todas la comparten; si no, el enunciado que comparten; si no, el grupo del cuestionario que las contiene a todas.
 * `null` si nada las nombra. Nunca el nombre del tipo de gráfico: eso lo decide quien llama, como último recurso.
 */
export function tituloDeBateria(baterias: readonly BateriaDePregunta[], enunciados: readonly string[]): string | null {
  if (baterias.length < 2) return null;
  const notas = new Set(baterias.map((b) => b?.contexto?.trim() ?? ""));
  const nota = notas.size === 1 ? [...notas][0] : "";
  if (nota) return nota;
  const comun = enunciadoComun(enunciados);
  if (comun) return comun;
  const grupos = new Set(baterias.map((b) => b?.seccion?.id ?? ""));
  const grupo = grupos.size === 1 ? baterias[0]?.seccion?.etiqueta?.trim() : "";
  return grupo || null;
}

/** Enunciado sin signos ni fórmula de entrada, en palabras. Base del recorte largo. */
function palabrasDelEnunciado(enunciado: string): string[] {
  let t = enunciado.replace(/\s+/g, " ").replace(SIGNOS, "").trim();
  const m = /^[^,:]{3,60}[,:]\s*(.+)$/.exec(t);
  if (m && m[1].split(" ").length >= 2) t = m[1];
  t = t.replace(ENTRADA, "").replace(OPINION, "").replace(ARTICULO, "").trim();
  return t.split(" ").filter(Boolean).map((p) => p.replace(/[.,;:]$/, ""));
}

/** Recorte de `k` palabras sin cortar en el primer verbo: lo usa la desambiguación. */
function recorteLargo(enunciado: string, k: number): string {
  const palabras = palabrasDelEnunciado(enunciado);
  return capitalizar(sinColgantes(palabras.slice(0, k)).join(" "));
}

export type EntradaDeRotulo = {
  clave: string;
  /** Rótulo que puso el analista; manda y no se toca. */
  propio?: string | null;
  enunciado: string;
};

/**
 * Rótulos cortos sin repetidos, para un conjunto que se ve junto (los filtros
 * de una barra). Dos preguntas distintas nunca comparten rótulo: los que
 * coinciden se alargan palabra a palabra hasta distinguirse, y si el
 * enunciado entero coincide se le suma el nombre de la variable entre
 * paréntesis. Los rótulos del analista no se alargan.
 */
export function rotulosSinRepetir(entradas: readonly EntradaDeRotulo[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const e of entradas) out.set(e.clave, e.propio?.trim() || rotuloCorto(e.enunciado) || e.clave);
  const repetidos = () => {
    const vistos = new Map<string, string[]>();
    for (const e of entradas) {
      const r = (out.get(e.clave) ?? "").toLocaleLowerCase("es");
      vistos.set(r, [...(vistos.get(r) ?? []), e.clave]);
    }
    return new Set([...vistos.values()].filter((cs) => cs.length > 1).flat());
  };
  for (let k = PALABRAS_DEL_ROTULO + 1; k <= 24; k += 1) {
    const rep = repetidos();
    if (!rep.size) return out;
    for (const e of entradas) {
      if (rep.has(e.clave) && !e.propio?.trim()) out.set(e.clave, recorteLargo(e.enunciado, k) || e.clave);
    }
  }
  const rep = repetidos();
  for (const e of entradas) if (rep.has(e.clave)) out.set(e.clave, `${out.get(e.clave)} (${e.clave})`);
  return out;
}

/**
 * Título de un bloque con pregunta: el rótulo del documento si lo hay; si no,
 * el enunciado completo (la vista lo recorta a dos líneas por CSS y lo deja
 * entero en `title`). El recorte por palabras queda para los filtros: un
 * título recortado podía repetirse entre preguntas distintas o quedarse con el
 * sujeto sin predicado.
 */
export function tituloDePregunta(
  variable: string | null,
  enunciado: string,
  rotulos: Readonly<Record<string, string>>,
): { titulo: string; completo: string | null } {
  const texto = enunciado.replace(/\s+/g, " ").trim();
  const propio = variable ? rotulos[variable] : undefined;
  if (propio) return { titulo: propio, completo: texto && texto !== propio ? texto : null };
  return { titulo: texto || variable || "", completo: null };
}

/**
 * Rótulo de una pregunta: el corto del documento, o el recorte del enunciado.
 * Devuelve también el enunciado completo cuando el rótulo lo acorta.
 */
export function rotuloDePregunta(
  variable: string | null,
  enunciado: string | null,
  rotulos: Readonly<Record<string, string>>,
): { rotulo: string; completo: string | null } {
  const propio = variable ? rotulos[variable] : undefined;
  const texto = enunciado?.trim() || "";
  if (propio) return { rotulo: propio, completo: texto && texto !== propio ? texto : null };
  if (!texto) return { rotulo: variable ?? "", completo: null };
  const corto = rotuloCorto(texto);
  return { rotulo: corto, completo: corto !== texto ? texto : null };
}

/** Palabras con que una parte distintiva no empieza: artículos y la preposición que quedó del tronco común. */
const ENTRADA_DE_PARTE = new Set(["el", "la", "los", "las", "un", "una", "unos", "unas", "lo", "al", "del", "de", "en", "a", "con", "por", "para", "su", "sus"]);
/** Palabras que abren lo que sigue a la parte distintiva ("policía nacional para atender…"): el rótulo termina antes. */
const FIN_DE_PARTE = new Set([...CORTE, "para", "por", "sobre", "cuando", "como", "según", "durante", "desde", "hasta", "sin"]);

/**
 * La parte que distingue a cada pregunta de un conjunto que se lee junto y comparte el comienzo (los ejes de un radar,
 * las filas de una batería): "¿Cuánta confianza tiene usted en la policía nacional para atender…?" y "…en la
 * municipalidad de su distrito…" quedan en "Policía nacional" y "Municipalidad de su distrito". Se quita el tronco que
 * comparten palabra a palabra, el artículo con que empieza lo que queda, y se corta antes de lo que abre una
 * subordinada, hasta `maximo` palabras. Las entradas con rótulo del analista no cuentan y no se tocan.
 *
 * `null` si no hay tronco común de dos palabras o más, o si lo que queda se repite o se vacía: entonces cada quien
 * decide su recorte de siempre.
 */
export function partesQueDistinguen(entradas: readonly EntradaDeRotulo[], maximo = 5): Map<string, string> | null {
  const propias = entradas.filter((e) => !e.propio?.trim());
  if (propias.length < 2) return null;
  // `palabrasDelEnunciado` quita lo que va antes de dos puntos solo si lo que sigue tiene dos palabras o más: en una
  // batería con partes de una y de dos palabras ("…la competencia: Finanzas." y "…: Estados financieros.") el tronco
  // dejaba de ser común y el radar mostraba el enunciado entero en la mitad de sus ejes. Si así no hay tronco, se
  // busca sobre las palabras tal cual.
  return troncoQueDistingue(propias, propias.map((e) => palabrasDelEnunciado(e.enunciado)), maximo)
    ?? troncoQueDistingue(propias, propias.map((e) => palabrasTalCual(e.enunciado)), maximo);
}

/** Las palabras del enunciado sin signos de pregunta ni la puntuación que las cierra, sin quitar ningún comienzo. */
function palabrasTalCual(enunciado: string): string[] {
  return enunciado.replace(/\s+/g, " ").replace(SIGNOS, "").trim().split(" ").filter(Boolean).map((p) => p.replace(/[.,;:]$/, ""));
}

function troncoQueDistingue(propias: readonly EntradaDeRotulo[], palabras: readonly string[][], maximo: number): Map<string, string> | null {
  const baja = (p: string) => p.toLocaleLowerCase("es");
  const menor = Math.min(...palabras.map((p) => p.length));
  let tronco = 0;
  while (tronco < menor - 1 && palabras.every((p) => baja(p[tronco]) === baja(palabras[0][tronco]))) tronco += 1;
  if (tronco < 2) return null;
  const cortos = palabras.map((p) => {
    const resto = p.slice(tronco);
    while (resto.length > 1 && ENTRADA_DE_PARTE.has(baja(resto[0]))) resto.shift();
    const fin = resto.findIndex((w, i) => i > 0 && FIN_DE_PARTE.has(baja(w)));
    return capitalizar(sinColgantes(resto.slice(0, fin > 0 ? fin : resto.length).slice(0, maximo)).join(" "));
  });
  if (cortos.some((c) => !c) || new Set(cortos.map(baja)).size < cortos.length) return null;
  return new Map(propias.map((e, i) => [e.clave, cortos[i]]));
}

/**
 * Rótulos cortos sin repetidos para un conjunto que se lee junto: la parte que distingue a cada pregunta si comparten
 * el comienzo (`partesQueDistinguen`); si no, el rótulo corto de siempre (`rotulosSinRepetir`). Manda el del analista.
 */
export function rotulosQueDistinguen(entradas: readonly EntradaDeRotulo[], maximo = 5): Map<string, string> {
  const deSiempre = rotulosSinRepetir(entradas);
  const partes = partesQueDistinguen(entradas, maximo);
  if (!partes) return deSiempre;
  const salida = new Map(deSiempre);
  partes.forEach((t, clave) => salida.set(clave, t));
  return salida;
}
