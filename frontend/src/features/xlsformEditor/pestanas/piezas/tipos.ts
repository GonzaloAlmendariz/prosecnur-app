// =============================================================================
// pestanas/piezas/tipos.ts — contrato del armador por piezas (Restricciones y Cálculos)
// =============================================================================
// Contrato congelado el 2026-12-03 para dos implementadores en paralelo:
//   - modelo/ (lógica pura: catálogo, árbol, XLSForm, lectura en llano, lector de reglas existentes, ayuda)
//   - ui/     (React: lienzo, siluetas SVG, paleta, controles, ayuda animada)
// La especificación de comportamiento y de aspecto es el prototipo aprobado
// `tmp/revamp-armador-piezas/index.html` y su checklist `docs/qa/checklist-armador-piezas-2026-12-03.md`.
// Cambiar este archivo exige avisar al lead: los dos lados dependen de él.
//
// Brújula (Gonzalo, 2026-12-03): 1) la regla queda escrita en el lienzo como frases que se leen; 2) el analista
// decide cada pieza, nada viene preparado (sin sugeridas, sin "Para empezar", sin texto de mensaje sugerido, sin
// galería de formatos); 3) lo que se agrupa se arma con las mismas piezas.
// =============================================================================

import type { CompareOp } from "../../logic/ast";

/** Forma de la pieza: hexágono (condición, sí o no) o píldora (valor). Decide en qué hueco encaja. */
export type Forma = "condicion" | "valor";

/** Para qué se arma: la columna `constraint` de una pregunta o la `calculation` de un cálculo. */
export type ModoArmador = "restriccion" | "calculo";

/** Grupo de la paleta. Cada uno tiene su tono (`--pulso-tipo-*` o del módulo) y su título en la paleta. */
export type Categoria =
  | "comparar" | "formato" | "opciones" | "unir" | "valor" | "pregunta"
  | "decidir" | "operar" | "repeticion" | "fecha" | "texto";

/** Clave de cada pieza. Coinciden con las del prototipo (`P` en index.html). */
export type ClavePieza =
  // valores
  | "resp" | "preg" | "num" | "txt" | "hoy" | "anio" | "ahora" | "azar" | "uuid" | "vuelta"
  // condiciones
  | "entre" | "cmp" | "llena" | "formato" | "y" | "o" | "no" | "sola" | "exacto" | "max" | "min"
  | "distinta" | "sumaIgual" | "esOpcion" | "esEntero" | "decimales" | "incluye" | "marcada"
  // cálculos
  | "si" | "arit" | "redondear" | "primero" | "entero" | "comoNumero" | "unaVez"
  | "sumaDe" | "promedioDe" | "promedio" | "sumaP" | "equivale" | "contar" | "contarEn" | "opcionN" | "textoOp"
  | "sumaV" | "cuantasV" | "cuentaDonde" | "mayorV" | "menorV" | "enVuelta" | "donde" | "juntarV"
  | "edad" | "dias" | "minutos" | "fechaComo" | "unir" | "largo" | "tabla"
  // agregadas el 2026-12-06 (capacitación): substr, date-time, format-date-time y valor único entre vueltas
  | "parte" | "fechaHora" | "fechaHoraComo" | "unica"
  // agregadas el 2026-12-06 (inventario del editor): hace N días, contiene, empieza con, el mayor y el menor de varios
  // valores, como máximo N vueltas cumplen, y la suma, el mayor y el menor de las vueltas que cumplen
  | "haceDias" | "contiene" | "empiezaCon" | "mayorDe" | "menorDe" | "maxVueltas" | "sumaDonde" | "mayorDonde" | "menorDonde"
  // bloques que cubren las tarjetas del cálculo guiado (Gonzalo, 2026-12-07: los bloques son la forma principal)
  | "unirTextos" | "promedioV" | "sorteo";

/** Operación de "operar dos valores". */
export type OpAritmetica = "+" | "-" | "*" | "div" | "mod";

/** Una parte de "tiene la forma": cuántos caracteres de una clase, o un texto fijo. */
export type ClaseParte = "dig" | "dig19" | "mayus" | "minus" | "letra" | "espacio" | "sinEspacio" | "fijo" | "correo";
export type ParteFormato = {
  cl: ClaseParte;
  /** Cantidad (o mínimo con `q: "min"`, o desde con `q: "entre"`). */
  n: number;
  /** Hasta, con `q: "entre"`. */
  m?: number;
  q?: "exacto" | "min" | "entre";
  /** Texto de una parte fija. */
  t?: string;
  /**
   * Fragmento de la expresión regular tal como venía en la regla abierta (un correo escrito de otra forma, `[/]` en
   * lugar de `/`). Se vuelve a escribir igual mientras la parte siga diciendo lo mismo. Agregado el 2026-12-03 (E13).
   */
  re?: string;
};

/** Una fila de equivalencia: estas categorías equivalen a este valor. */
export type Equivalencia = { ops: string[]; v: number };

/** Un caso de "según el caso". */
export type Caso = { c: Nodo | null; v: Nodo | null };

/**
 * Nodo del árbol de piezas. Los campos son los del prototipo; cada pieza usa los suyos (ver `PIEZAS[k].plantilla`).
 * Un hijo `null` es un hueco vacío. El árbol es inmutable: toda operación devuelve uno nuevo.
 */
export interface Nodo {
  k: ClavePieza;
  // Piezas hijas (huecos).
  a?: Nodo | null;
  b?: Nodo | null;
  /** Condición dentro de "en cuántas vueltas se cumple" y "un dato de la vuelta en la que". */
  c?: Nodo | null;
  /** Condición dentro de "no se cumple que". */
  x?: Nodo | null;
  lo?: Nodo | null;
  hi?: Nodo | null;
  /** Lugar en "una de las opciones marcadas" y "un dato de la vuelta número" (en el prototipo era `n`). */
  lugar?: Nodo | null;
  items?: (Nodo | null)[];
  casos?: Caso[];
  sino?: Nodo | null;
  // Datos que el analista elige en la propia pieza.
  op?: CompareOp;
  aop?: OpAritmetica;
  /** Cantidad: decimales, opciones (exacto, max, min). */
  n?: number;
  /** Valor de "un número" o "un texto". */
  v?: number | string;
  /** Pregunta referida ("preg"). */
  id?: string;
  p1?: string | null;
  ps?: string[];
  ops?: string[];
  pm?: string | null;
  opm?: string | null;
  pc?: string | null;
  pr?: string | null;
  pf?: string | null;
  rep?: string | null;
  ff?: string;
  sep?: string;
  opcion?: string | null;
  tabla?: string;
  col?: string;
  clave?: string;
  fmt?: "propio";
  partes?: ParteFormato[];
  eq?: Equivalencia[];
  resto?: "no" | "cero";
  /**
   * La regla abierta citaba a la pregunta actual por su nombre (`${p}`) en lugar de `.`: "la respuesta" y "es distinta
   * de" lo conservan al volver a escribir. Agregado el 2026-12-03 (E13).
   */
  propia?: string;
  /** "No se marcan junto con otras" escrita con la cuenta primero, como venía en la regla abierta (E13). */
  cuentaAntes?: boolean;
}

/** Camino a un hueco o a una pieza dentro del árbol, como en el prototipo (`["a"]`, `["casos", 0, "v"]`). */
export type Ruta = (string | number)[];

/** Una opción de una lista de la hoja choices. */
export type OpcionPregunta = { nombre: string; rotulo: string };

/** Lo que el armador necesita saber de cada pregunta del formulario. */
export type PreguntaArmador = {
  /** `name` de la fila. Nunca se muestra como rótulo principal: se muestra el enunciado. */
  nombre: string;
  /** Enunciado en texto plano (sin markdown). */
  enunciado: string;
  /** Tipo base: integer, decimal, text, select_one, select_multiple, date, datetime, calculate, etc. */
  tipo: string;
  /** Nombre de la lista de opciones, si es de selección. */
  lista?: string;
  /** Repetición (`begin_repeat` name) a la que pertenece, o null. */
  repeticion: string | null;
};

/** Contexto con el que se arma, se escribe y se lee una regla. */
export type ContextoArmador = {
  modo: ModoArmador;
  /** La pregunta cuya restricción se arma, o el cálculo que se arma. */
  actual: PreguntaArmador;
  /** Todas las demás preguntas del formulario, en orden. */
  preguntas: PreguntaArmador[];
  /** Opciones de cada lista. */
  opcionesDe: (lista: string) => OpcionPregunta[];
  /** Nombre visible de cada repetición (`begin_repeat` name → etiqueta). */
  repeticiones: Record<string, string>;
  /**
   * Raíz de la instancia para las rutas con filtro de una repetición (`/raiz/miembros[...]`): la columna `name` de la
   * hoja settings; sin ella, "data", la raíz por defecto de pyxform y Kobo. Agregado el 2026-12-03 al integrar.
   */
  raiz?: string;
  /**
   * Camino de cada repetición desde la raíz, con los grupos y repeticiones que la contienen (`Part1/miembros`). Sin
   * entrada, la repetición cuelga de la raíz. Kobo resuelve `/raiz/miembros[...]` solo si el camino está completo.
   */
  rutasRepeticion?: Record<string, string>;
};

/** Especificación de una pieza (el `P` del prototipo). */
export type SpecPieza = {
  forma: Forma;
  categoria: Categoria;
  /**
   * Frase de la pieza, en tokens como en el prototipo: texto literal; `$x` hueco de valor en el campo x; `?x` hueco
   * de condición; `#x` cifra; `&x` texto libre; `@x` selector; `%x` texto que depende de la pieza.
   * Las piezas con `pila`, `casos`, `eqv` o `lista` se pintan con su propio marco.
   */
  plantilla: string[];
  /** Nombre corto en la paleta (el `CORTO` del prototipo). */
  nombre: string;
  /** Palabras para el buscador de la paleta (el `SIN` del prototipo). */
  sinonimos: string;
  pila?: boolean;
  casos?: boolean;
  eqv?: boolean;
  lista?: boolean;
  /**
   * En una pieza con `lista`: lo que se lee antes de las filas ("la suma de") y entre una fila y otra ("más"). Con
   * `pie`, la pieza tiene además el hueco de valor `a`, que va al final con ese texto delante ("según").
   */
  frase?: { cabecera: string; con: string; pie?: string };
  /** En qué modo aparece en la paleta. */
  modos: ModoArmador[];
};

/** Resultado de escribir el árbol en XLSForm. */
export type Escritura = {
  /** Expresión para la columna constraint o calculation. Vacía si no hay pieza. */
  texto: string;
  /** false si queda algún hueco vacío (la expresión no se debe guardar). */
  completa: boolean;
};

/** Restricción completa: la regla, la condición de "Se exige solo cuando" y el mensaje. */
export type Restriccion = {
  regla: Nodo | null;
  cuando: Nodo | null;
  /**
   * La regla traía comillas tipográficas (‘ ’ “ ”) y se abrió con comillas rectas. La fila no cambia al abrir: solo
   * si el analista edita se escribe la versión rectificada. Agregado el 2026-12-03 (E13).
   */
  comillasRectificadas?: boolean;
};

/** Texto de la ayuda de una pieza y su ejemplo (el `AYUDA` del prototipo). */
export type AyudaPieza = {
  descripcion: string;
  /** Ejemplo por modo; si falta el del modo, se usa el otro. */
  ejemplo: Partial<Record<ModoArmador, (ctx: ContextoArmador) => Nodo | null>>;
  /** Respuestas de ejemplo por modo, para la tabla "Ejemplo con datos". `"."` es la respuesta actual. */
  datos?: Partial<Record<ModoArmador, Record<string, string | string[]>>>;
};

/** Un paso de la animación de la ayuda: el árbol en ese momento y qué parte acaba de entrar. */
export type PasoEjemplo = { nodo: Nodo; nuevo: Ruta | null; antes: Ruta | null };

/**
 * API del modelo (la implementa `modelo/index.ts`; la consume `ui/`). Todas las funciones son puras.
 */
export interface ApiModelo {
  PIEZAS: Record<ClavePieza, SpecPieza>;
  AYUDA: Partial<Record<ClavePieza, AyudaPieza>>;
  /** Grupos de la paleta para el modo y, en Restricciones, el tipo de la pregunta (reglas del prototipo `renderPaleta`). */
  gruposDePaleta: (ctx: ContextoArmador) => { categoria: Categoria; titulo: string; piezas: ClavePieza[] }[];
  /** Pieza nueva con sus valores iniciales (el `nodoMuestra`/`N` del prototipo). */
  crear: (k: ClavePieza, ctx: ContextoArmador) => Nodo;
  /** Pieza de "otra pregunta". */
  crearPregunta: (nombre: string) => Nodo;
  obtener: (raiz: Nodo | null, ruta: Ruta) => Nodo | null | undefined;
  /** Devuelve un árbol nuevo con `valor` en `ruta` (ruta vacía reemplaza la raíz). */
  poner: (raiz: Nodo | null, ruta: Ruta, valor: unknown) => Nodo | null;
  /** Huecos vacíos en orden de lectura, con la forma que reciben. */
  huecos: (raiz: Nodo | null) => { ruta: Ruta; forma: Forma }[];
  /** Coloca una pieza en un hueco (o en la raíz vacía) y dice cuál es el siguiente hueco a elegir. */
  colocar: (raiz: Nodo | null, destino: Ruta | null, pieza: Nodo) => { raiz: Nodo | null; siguiente: Ruta | null } | null;
  /** Quita una pieza; en una pila o lista, la saca y cierra el hueco; un grupo de uno se deshace. */
  retirar: (raiz: Nodo | null, ruta: Ruta) => Nodo | null;
  /**
   * Escribe en XLSForm. Restricción con "cuando": `if(cuando, regla, true())`, igual que el prototipo. Ojo: el
   * serializador de la app escribe hoy `true()` como `true` (hallazgo del verificador, 2026-12-03); esta escritura no
   * pasa por él, y `deXlsform` debe aceptar las dos formas.
   */
  aXlsform: (n: Nodo | null, ctx: ContextoArmador) => Escritura;
  escribirRestriccion: (r: Restriccion, ctx: ContextoArmador) => Escritura;
  /** Lectura en llano (el `leer` del prototipo, con comillas, paréntesis y concordancia). */
  leer: (n: Nodo | null, ctx: ContextoArmador) => string;
  /** Lee una expresión existente como piezas. null si no se puede (la pestaña ofrece entonces el editor de texto). */
  deXlsform: (texto: string, ctx: ContextoArmador) => Nodo | null;
  leerRestriccion: (texto: string, ctx: ContextoArmador) => Restriccion | null;
  /** Evalúa con el evaluador de la app (`logic/evaluate`), sobre la expresión escrita. undefined si no se puede. */
  probar: (n: Nodo | null, ctx: ContextoArmador, respuestas: Record<string, string | string[]>) => string | number | boolean | undefined;
  /** Pasos de la animación de la ayuda (el `ayPasos` del prototipo). */
  pasosEjemplo: (fin: Nodo) => PasoEjemplo[];
}
