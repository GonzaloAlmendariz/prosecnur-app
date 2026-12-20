/**
 * Lectura de una escena y de un gráfico propio con las reglas del motor
 * (`.tablero_norm_escena` y `.tablero_norm_grafico_propio` en
 * `api/R/dashboard_tablero_escenas.R`; contrato de escenas, secciones 1 y 2.1).
 *
 * Valida la forma, las listas cerradas y las referencias dentro del documento (página,
 * bloque, ítem, logo). Un campo que no se conoce falla con su causa, como el resto del
 * documento. Lo que necesita la base (que un código exista, que "comparar por" se pueda
 * calcular) son avisos de la revisión, no errores de forma.
 *
 * Archivo puro: lo comparten la app y el visor publicado.
 */

import {
  CLASES_ESCENA,
  COLORES_FORMA,
  COMPOSICIONES,
  ELEMENTOS_ESCENA,
  ENTRADAS_POR_COMPOSICION,
  FIGURAS,
  FORMAS_ENTRADA,
  LLEGADAS,
  LUGARES_ELEMENTO,
  MAX_ELEMENTOS,
  TIPOS_MAPA,
  TIPOS_POR_FORMA_DE_CIFRA,
  TIPOS_SIN_DATOS,
  VISTAS_CIFRA,
  esComposicionConDivision,
  type Composicion,
  type FormaDeEntrada,
} from "./composiciones";
import {
  ErrorDeTablero,
  desenvolver,
  desplazamiento,
  enteroEnRango,
  esNulo,
  esObjeto,
  esTipoBloque,
  exigirPagina,
  exigirUnicos,
  filtrosDeclarados,
  id,
  idONulo,
  invalido,
  lista,
  logicoDocumento,
  normalizarConsulta,
  objeto,
  objetoLibre,
  opcion,
  opcionRequerida,
  rechazarAjenas,
  textoLibre,
  textoODefecto,
} from "./normalizar";
import {
  FORMAS_COMPARAR,
  GRUPOS_GUARDADOS,
  TIPOS_ANOTACION,
  type CajaDeElemento,
  type Consulta,
  type Cortes,
  type DiferenciasDeEscena,
  type ElementoDeEscena,
  type Encuadre,
  type EntradaDeEncuadre,
  type Escena,
  type EstadoDeEscena,
  type Filtro,
  type GraficoPropio,
  type MovimientoDeEscena,
  type TipoBloque,
} from "./tipos";

export const CLAVES_ESCENA = [
  "id",
  "clase",
  "encuadre",
  "composicion",
  "division",
  "antetitulo",
  "titular",
  "subtitulo",
  "apoyo",
  "puntos",
  "alinear",
  "lectura",
  "elementos",
  "estado",
  "movimiento",
  "saltar_sin_cifra",
  "nota",
] as const;
export const CLAVES_ENCUADRE = ["pagina", "bloques", "principal"] as const;
export const CLAVES_ENTRADA = ["bloque", "lado", "filtro", "forma", "item", "tramo", "comparar_forma", "comparar_grupos"] as const;
export const CLAVES_ESTADO = ["filtro", "resaltada", "comparar", "diferencias"] as const;
/** Tarjeta de diferencias de una escena (`.TABLERO_CLAVES_DIFERENCIAS`; contrato E3, 21.1). */
export const CLAVES_DIFERENCIAS = ["bloque", "lado", "variable", "codigo", "por", "otra"] as const;
/** `por` de la tarjeta que compara con cada filtro declarado (`TABLERO_DIFERENCIAS_TOTAL`). */
const POR_TOTAL = "total";
export const CLAVES_MOVIMIENTO = ["llegada", "por_partes", "segundos"] as const;
export const CLAVES_CAJA = ["x", "y", "ancho", "alto"] as const;
export const CLAVES_GRAFICO_PROPIO = ["id", "tipo", "consulta", "aspecto", "interaccion"] as const;
export const CLAVES_ELEMENTO = {
  cifra: ["id", "tipo", "bloque", "lado", "codigo", "item", "vista", "texto", "lugar"],
  anotacion: ["id", "tipo", "bloque", "lado", "estilo", "ancla", "ancla_fin", "texto", "dx", "dy"],
  cita: ["id", "tipo", "texto", "autor", "lugar"],
  imagen: ["id", "tipo", "imagen", "alt", "caja"],
  forma: ["id", "tipo", "figura", "color", "caja"],
} as const satisfies Record<(typeof ELEMENTOS_ESCENA)[number], readonly string[]>;

/** Claves que solo tiene una lámina (`.TABLERO_CLAVES_SOLO_LAMINA`) o solo una escena. */
export const CLAVES_SOLO_LAMINA = [
  "maqueta",
  "pagina",
  "foco",
  "foco_b",
  "item",
  "filtro",
  "filtro_a",
  "filtro_b",
  "comparar",
  "enfasis",
  "anotaciones",
  "construir",
  "transicion",
  "duracion",
  "tramo",
  "imagen",
  "imagen_alt",
  "mapa_modo",
] as const;
export const CLAVES_SOLO_ESCENA = ["clase", "encuadre", "composicion", "lectura", "elementos", "estado", "movimiento"] as const;

/** Un bloque que una escena puede nombrar: de una página o gráfico propio de un recorrido. */
export type BloqueNombrable = { tipo: TipoBloque; consulta: Consulta | null; pagina: string | null; recorrido: string | null };

/** Referencias del documento para leer una escena. */
export type ReferenciasDeEscena = {
  indice: ReadonlyMap<string, BloqueNombrable>;
  idsPaginas: readonly string[];
  cortes: Cortes;
  idsLogos: readonly string[];
};

/** ¿El paso es una lámina? Falla si mezcla claves de lámina y de escena (`.tablero_paso_es_lamina`). */
export function pasoEsLamina(x: unknown): boolean {
  if (!esObjeto(x)) return false;
  const claves = Object.keys(x);
  const lamina = claves.filter((k) => (CLAVES_SOLO_LAMINA as readonly string[]).includes(k));
  const escena = claves.filter((k) => (CLAVES_SOLO_ESCENA as readonly string[]).includes(k));
  if (lamina.length && escena.length) {
    return invalido(`La escena mezcla campos de dos formatos: '${lamina[0]}' y '${escena[0]}'.`, lamina[0]);
  }
  return lamina.length > 0;
}

// --- Gráficos propios ------------------------------------------------------------------

export function normGraficoPropio(x: unknown): GraficoPropio {
  if (!esObjeto(x) || !Object.keys(x).length) {
    return invalido("Cada gráfico del recorrido debe ser un objeto con su id, tipo y consulta.", "graficos");
  }
  const gid = id(x.id, "un gráfico del recorrido");
  rechazarAjenas(x, CLAVES_GRAFICO_PROPIO, "Un gráfico del recorrido");
  const tipo = desenvolver(x.tipo);
  if (!esTipoBloque(tipo)) {
    throw new ErrorDeTablero("E_TABLERO_TIPO_BLOQUE", `El tipo de bloque '${textoODefecto(tipo)}' no existe en el tablero.`, "tipo");
  }
  if ((TIPOS_SIN_DATOS as readonly string[]).includes(tipo)) {
    throw new ErrorDeTablero("E_TABLERO_TIPO_BLOQUE", `Un gráfico del recorrido muestra datos: el tipo '${tipo}' no tiene cifras.`, "tipo");
  }
  const consulta = normalizarConsulta(x.consulta, gid);
  if (consulta === null) return invalido(`El gráfico '${gid}' del recorrido necesita su consulta.`, "consulta");
  return { id: gid, tipo, consulta, aspecto: objetoLibre(x.aspecto, "aspecto"), interaccion: objetoLibre(x.interaccion, "interaccion") };
}

// --- Partes de una escena -------------------------------------------------------------

function parte(x: unknown, claves: readonly string[], que: string): Record<string, unknown> {
  const o = objeto(x, que);
  rechazarAjenas(o, claves, que);
  return o;
}

/** `.tablero_escena_codigo`: el código de una opción, o `null`. */
function codigo(x: unknown, campo: string): string | null {
  const v = desenvolver(x);
  if (esNulo(v)) return null;
  const t = typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) ? String(v).trim() : "";
  if (t === "") return invalido(`'${campo}' debe ser el código de una opción.`, campo);
  return t;
}

function lado(x: unknown, campo = "lado"): "a" | "b" | null {
  return opcion(["a", "b"] as const, x, campo, true);
}

function caja(x: unknown, campo: string, nulo: boolean): CajaDeElemento | null {
  if (esNulo(x)) {
    if (nulo) return null;
    return invalido(`'${campo}' necesita su lugar en la escena (x, y, ancho y alto).`, campo);
  }
  if (!esObjeto(x)) return invalido(`'${campo}' debe ser un objeto.`, campo);
  rechazarAjenas(x, CLAVES_CAJA, `'${campo}'`);
  const v = (k: (typeof CLAVES_CAJA)[number]): number => {
    const n = desenvolver(x[k]);
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 1) {
      return invalido(`'${campo}.${k}' debe ser una fracción entre 0 y 1.`, `${campo}.${k}`);
    }
    return n;
  };
  return { x: v("x"), y: v("y"), ancho: v("ancho"), alto: v("alto") };
}

function tramo(x: unknown): [number, number] | null {
  if (esNulo(x)) return null;
  const t = lista(x, "tramo");
  const desde = t.length === 2 ? enteroEnRango(t[0], "tramo", 0, 10000) : null;
  const hasta = t.length === 2 ? enteroEnRango(t[1], "tramo", 1, 10000) : null;
  if (desde === null || hasta === null || hasta <= desde) {
    return invalido("'tramo' debe ser [desde, hasta], con hasta mayor que desde.", "tramo");
  }
  return [desde, hasta];
}

const CAMPO_GRUPOS = "encuadre.bloques.comparar_grupos";

/** `comparar_grupos` de una entrada: `null` o de 2 a 12 códigos distintos, cada uno con la regla de `codigo`. */
function gruposDeComparar(x: unknown): string[] | null {
  const v = desenvolver(x);
  if (esNulo(v)) return null;
  if (!Array.isArray(v)) return invalido("'comparar_grupos' debe ser una lista de códigos de la pregunta de comparar.", CAMPO_GRUPOS);
  const codigos = v.map((c) => {
    const d = desenvolver(c);
    const t = typeof d === "string" || (typeof d === "number" && Number.isFinite(d)) ? String(d).trim() : "";
    return t === "" ? invalido("'comparar_grupos' lleva un código vacío.", CAMPO_GRUPOS) : t;
  });
  if (new Set(codigos).size !== codigos.length) return invalido("'comparar_grupos' repite un código.", CAMPO_GRUPOS);
  if (codigos.length < GRUPOS_GUARDADOS.minimo || codigos.length > GRUPOS_GUARDADOS.maximo) {
    return invalido(`'comparar_grupos' lleva de ${GRUPOS_GUARDADOS.minimo} a ${GRUPOS_GUARDADOS.maximo} códigos.`, CAMPO_GRUPOS);
  }
  return codigos;
}

function tiposDeForma(forma: FormaDeEntrada): readonly string[] {
  if (forma === "cifra") return TIPOS_POR_FORMA_DE_CIFRA;
  if (forma === "cifras") return ["fila_cifras"];
  return TIPOS_MAPA;
}

/** Filtros de una entrada: los de la escena más los propios; uno propio reemplaza al de la escena en la misma pregunta. */
export function filtrosDelLado(comunes: readonly Filtro[], propios: readonly Filtro[]): Filtro[] {
  const vars = new Set(propios.map((f) => f.variable));
  return [...comunes.filter((f) => !vars.has(f.variable)), ...propios];
}

function normEntrada(x: unknown, pagina: string | null, ref: ReferenciasDeEscena, recorrido: string): EntradaDeEncuadre {
  if (!esObjeto(x) || !Object.keys(x).length) return invalido("Cada bloque del encuadre debe ser un objeto con su id.", "encuadre.bloques");
  rechazarAjenas(x, CLAVES_ENTRADA, "Un bloque del encuadre");
  const bloque = id(x.bloque, "el bloque del encuadre");
  const info = ref.indice.get(bloque);
  const propio = info !== undefined && info.recorrido === recorrido;
  const enPagina = info !== undefined && info.recorrido === null && pagina !== null && info.pagina === pagina;
  if (info === undefined || (!propio && !enPagina)) {
    const donde =
      info === undefined
        ? "no existe en el tablero"
        : info.recorrido !== null
          ? `es un gráfico del recorrido '${info.recorrido}'`
          : pagina === null
            ? `está en la página '${info.pagina ?? ""}' y la escena no tiene página`
            : `está en la página '${info.pagina ?? ""}', no en '${pagina}'`;
    return invalido(`El bloque '${bloque}' ${donde}.`, "bloque");
  }
  const forma = opcion(FORMAS_ENTRADA, x.forma, "forma", true);
  if (forma !== null && !tiposDeForma(forma).includes(info.tipo)) {
    return invalido(`El bloque '${bloque}' es de tipo '${info.tipo}' y no se puede mostrar como '${forma}'.`, "forma");
  }
  const item = idONulo(x.item, "el ítem del encuadre");
  const items = (info.consulta?.items ?? []).map((it) => it.id);
  if (item !== null && !(forma === "cifra" && info.tipo === "fila_cifras" && items.includes(item))) {
    return invalido(`El ítem '${item}' no es una cifra del bloque '${bloque}' mostrado como cifra.`, "item");
  }
  const t = tramo(x.tramo);
  if (t !== null && info.tipo !== "escala") {
    return invalido(`'tramo' solo se usa en una escala y '${bloque}' es de tipo '${info.tipo}'.`, "tramo");
  }
  // La forma y los grupos de comparar (contrato comparar-guardar-publicar, 2.2). Sin la clave se leen null, como el GET
  // del motor: un documento anterior se lee igual que antes.
  const compararForma = opcion(FORMAS_COMPARAR, x.comparar_forma, "encuadre.bloques.comparar_forma", true);
  const compararGrupos = gruposDeComparar(x.comparar_grupos);
  return {
    bloque,
    lado: lado(x.lado),
    filtro: filtrosDeclarados(x.filtro, "filtro", ref.cortes),
    forma,
    item,
    tramo: t,
    comparar_forma: compararForma,
    comparar_grupos: compararGrupos,
  };
}

function normEncuadre(x: unknown, ref: ReferenciasDeEscena, recorrido: string): Encuadre {
  const o = parte(x, CLAVES_ENCUADRE, "El encuadre de la escena");
  const pagina = idONulo(o.pagina, "la página del encuadre");
  exigirPagina(pagina, ref.idsPaginas);
  const bloques = lista(o.bloques, "encuadre.bloques").map((e) => normEntrada(e, pagina, ref, recorrido));
  const principal = idONulo(o.principal, "el bloque principal");
  if (principal !== null && !bloques.some((e) => e.bloque === principal)) {
    return invalido(`El bloque principal '${principal}' no está en el encuadre.`, "principal");
  }
  return { pagina, bloques, principal };
}

/** Reglas entre clase, composición y entradas (`.tablero_exigir_composicion`). */
function exigirComposicion(clase: string | null, composicion: Composicion | null, encuadre: Encuadre, division: number | null): void {
  const n = encuadre.bloques.length;
  if (clase !== null && (n > 0 || composicion !== null)) invalido(`Una escena de clase '${clase}' no lleva bloques ni composición.`, "clase");
  if (clase === null && composicion === null) invalido("La escena necesita su clase o la composición de sus bloques.", "composicion");
  if (division !== null && !esComposicionConDivision(composicion)) invalido("'division' solo se usa en las composiciones con un gráfico principal y texto.", "division");
  if (composicion === null) return;
  const esperadas = ENTRADAS_POR_COMPOSICION[composicion];
  if (composicion === "pagina") {
    if (encuadre.pagina === null) invalido("La vista general de una página necesita la página del encuadre.", "composicion");
  } else if (n !== esperadas) {
    invalido(`La composición '${composicion}' lleva ${esperadas} ${esperadas === 1 ? "bloque" : "bloques"} y el encuadre tiene ${n}.`, "composicion");
  }
  const ids = encuadre.bloques.map((e) => e.bloque);
  const lados = encuadre.bloques.map((e) => e.lado);
  if (composicion === "comparacion") {
    if (lados.includes(null) || !(lados.includes("a") && lados.includes("b"))) {
      invalido("Una comparación lleva un bloque en el lado 'a' y otro en el lado 'b'.", "lado");
    }
    return;
  }
  const repetido = ids.find((v, i) => ids.indexOf(v) !== i);
  if (repetido !== undefined) invalido(`El bloque '${repetido}' está dos veces en el encuadre: solo una comparación repite un bloque.`, "bloque");
  if (lados.some((l) => l !== null)) invalido("Solo una comparación tiene lados.", "lado");
  if (encuadre.bloques.some((e) => e.filtro.length > 0)) invalido("Solo una comparación lleva un filtro por bloque; usa el filtro de la escena.", "filtro");
}

/** `.tablero_es_nombre_variable`: texto sin espacios de 128 caracteres o menos (ya sin bordes), o `null`. */
function nombreDeVariable(x: unknown): string | null {
  const v = desenvolver(x);
  const t = typeof v === "string" ? v.trim() : "";
  return t === "" || t.length > 128 || /\s/.test(t) ? null : t;
}

/** `.tablero_es_codigo_opcion`: texto o número no vacío (ya sin bordes), o `null`. */
function codigoDeOpcion(x: unknown): string | null {
  const v = desenvolver(x);
  const t = typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) ? String(v).trim() : "";
  return t === "" ? null : t;
}

const ID_DE_BLOQUE = /^[A-Za-z0-9_-]{1,64}$/;

/** Falla con el campo de la tarjeta, como `.tablero_dif_escena_falla`. */
const fallaDeDiferencias = (campo: string, que: string): never => invalido(`'diferencias.${campo}' debe ser ${que}.`, `estado.diferencias.${campo}`);

/**
 * `.tablero_norm_diferencias` (`api/R/dashboard_tablero_escenas_diferencias.R`): la forma de la tarjeta de diferencias,
 * con los mensajes y el campo del motor. Lo que depende del encuadre lo comprueba `exigirDiferencias`.
 */
function normDiferencias(x: unknown): DiferenciasDeEscena | null {
  if (esNulo(x)) return null;
  if (!esObjeto(x)) return invalido("La tarjeta de diferencias de la escena debe ser un objeto.", "estado.diferencias");
  rechazarAjenas(x, CLAVES_DIFERENCIAS, "La tarjeta de diferencias");
  const b = desenvolver(x.bloque);
  if (typeof b !== "string" || !ID_DE_BLOQUE.test(b)) return fallaDeDiferencias("bloque", "el id de un bloque del encuadre");
  const l = desenvolver(x.lado);
  let lado: "a" | "b" | null = null;
  if (!esNulo(l)) {
    if (l !== "a" && l !== "b") return fallaDeDiferencias("lado", '"a", "b" o null');
    lado = l;
  }
  const variable = nombreDeVariable(x.variable);
  if (variable === null) return fallaDeDiferencias("variable", "el nombre de una variable");
  const cod = codigoDeOpcion(x.codigo);
  if (cod === null) return fallaDeDiferencias("codigo", "el código de una opción");
  const por = nombreDeVariable(x.por);
  if (por === null) return fallaDeDiferencias("por", 'el nombre de una variable o "total"');
  let otra: string | null = null;
  if (!esNulo(desenvolver(x.otra))) {
    otra = codigoDeOpcion(x.otra);
    if (otra === null) return fallaDeDiferencias("otra", "el código de una opción");
  }
  if (por === variable) return invalido("La pregunta no se compara por sí misma: elige otro grupo.", "estado.diferencias.por");
  if (otra !== null && por === POR_TOTAL) {
    return invalido("'Con otra respuesta' se compara por un grupo: 'otra' no va con 'por' igual a 'total'.", "estado.diferencias.otra");
  }
  if (otra !== null && otra === cod) return invalido("'otra' tiene que ser otra respuesta de la pregunta, no la misma.", "estado.diferencias.otra");
  return { bloque: b, lado, variable, codigo: cod, por, otra };
}

/**
 * `.tablero_exigir_diferencias`: la tarjeta no convive con "comparar por" (decisión D1); en una comparación dice de
 * qué lado sale y fuera de ella no lleva lado; su bloque es una entrada del encuadre (D2).
 */
function exigirDiferencias(estado: EstadoDeEscena, encuadre: Encuadre, composicion: Composicion | null): void {
  const d = estado.diferencias;
  if (d === null) return;
  if (estado.comparar !== null) invalido("La escena compara por una pregunta o muestra una tarjeta de diferencias, no las dos.", "estado.diferencias");
  const comparacion = composicion === "comparacion";
  if (comparacion && d.lado === null) invalido("En una comparación la tarjeta dice de qué lado sale.", "estado.diferencias.lado");
  if (!comparacion && d.lado !== null) invalido("Solo una comparación tiene lados.", "estado.diferencias.lado");
  if (!encuadre.bloques.some((e) => e.bloque === d.bloque && (!comparacion || e.lado === d.lado))) {
    invalido(`La tarjeta de diferencias sale del bloque '${d.bloque}', que no está en el encuadre de la escena.`, "estado.diferencias.bloque");
  }
}

function normEstado(x: unknown, cortes: Cortes): EstadoDeEscena {
  const o = parte(x, CLAVES_ESTADO, "El estado de la escena");
  let comparar: string | null = null;
  if (!esNulo(desenvolver(o.comparar))) {
    comparar = nombreDeVariable(o.comparar);
    if (comparar === null) return invalido("'comparar' debe ser el nombre de una variable.", "estado.comparar");
  }
  return {
    filtro: filtrosDeclarados(o.filtro, "estado.filtro", cortes),
    resaltada: codigo(o.resaltada, "estado.resaltada"),
    comparar,
    // Sin la clave se lee null: un documento anterior no migra (contrato E3, 21.1).
    diferencias: normDiferencias(o.diferencias),
  };
}

function normMovimiento(x: unknown): MovimientoDeEscena {
  const o = parte(x, CLAVES_MOVIMIENTO, "El movimiento de la escena");
  const porPartes = desenvolver(o.por_partes);
  if (!esNulo(porPartes) && typeof porPartes !== "boolean") invalido("'movimiento.por_partes' debe ser verdadero o falso.", "movimiento.por_partes");
  return {
    llegada: opcion(LLEGADAS, o.llegada, "movimiento.llegada", true),
    por_partes: typeof porPartes === "boolean" ? porPartes : null,
    segundos: enteroEnRango(o.segundos, "movimiento.segundos", 2, 120),
  };
}

/** Bloque y lado de un elemento cifra o anotación: una entrada del encuadre. */
function entradaDelElemento(x: Record<string, unknown>, encuadre: Encuadre, comparacion: boolean): { bloque: string; lado: "a" | "b" | null } {
  const bloque = id(x.bloque, "el bloque del elemento");
  const l = lado(x.lado);
  const hay = encuadre.bloques.some((e) => e.bloque === bloque && (!comparacion || e.lado === l));
  if (!hay || (!comparacion && l !== null) || (comparacion && l === null)) {
    return invalido(`El elemento se ancla en el bloque '${bloque}'${l === null ? "" : ` del lado '${l}'`}, que no está en el encuadre de la escena.`, "bloque");
  }
  return { bloque, lado: l };
}

function normElemento(x: unknown, encuadre: Encuadre, comparacion: boolean, ref: ReferenciasDeEscena): ElementoDeEscena {
  if (!esObjeto(x) || !Object.keys(x).length) return invalido("Cada elemento de la escena debe ser un objeto con su id y su tipo.", "elementos");
  const eid = id(x.id, "un elemento de la escena");
  const tipo = opcionRequerida(ELEMENTOS_ESCENA, x.tipo, "elementos.tipo");
  rechazarAjenas(x, CLAVES_ELEMENTO[tipo], `Un elemento '${tipo}'`);
  const lugar = () => opcion(LUGARES_ELEMENTO, x.lugar, "lugar", true);
  switch (tipo) {
    case "cifra": {
      const en = entradaDelElemento(x, encuadre, comparacion);
      const item = idONulo(x.item, "el ítem de la cifra");
      const items = (ref.indice.get(en.bloque)?.consulta?.items ?? []).map((it) => it.id);
      if (item !== null && !items.includes(item)) return invalido(`El ítem '${item}' no es una cifra del bloque '${en.bloque}'.`, "item");
      return {
        id: eid,
        tipo,
        bloque: en.bloque,
        lado: en.lado,
        codigo: codigo(x.codigo, "codigo"),
        item,
        vista: opcionRequerida(VISTAS_CIFRA, x.vista, "vista"),
        texto: textoLibre(x.texto, 300),
        lugar: lugar(),
      };
    }
    case "anotacion": {
      const en = entradaDelElemento(x, encuadre, comparacion);
      const ancla = codigo(x.ancla, "ancla");
      if (ancla === null) return invalido("La anotación necesita el código de la opción donde se ancla.", "ancla");
      return {
        id: eid,
        tipo,
        bloque: en.bloque,
        lado: en.lado,
        estilo: opcionRequerida(TIPOS_ANOTACION, x.estilo, "estilo"),
        ancla,
        ancla_fin: codigo(x.ancla_fin, "ancla_fin"),
        texto: textoLibre(x.texto, 300),
        dx: desplazamiento(x.dx, "dx"),
        dy: desplazamiento(x.dy, "dy"),
      };
    }
    case "cita":
      return { id: eid, tipo, texto: textoLibre(x.texto, 500), autor: textoLibre(x.autor, 120), lugar: lugar() };
    case "imagen": {
      const imagen = id(x.imagen, "la imagen del elemento");
      if (!ref.idsLogos.includes(imagen)) return invalido(`La imagen '${imagen}' de la escena no es uno de los logos del tablero.`, "imagen");
      return { id: eid, tipo, imagen, alt: textoLibre(x.alt, 300), caja: caja(x.caja, "caja", true) };
    }
    case "forma":
      return {
        id: eid,
        tipo,
        figura: opcionRequerida(FIGURAS, x.figura, "figura"),
        color: opcionRequerida(COLORES_FORMA, x.color, "color"),
        caja: caja(x.caja, "caja", false) as CajaDeElemento,
      };
  }
}

/** `.tablero_norm_escena`: forma de la escena y sus referencias al documento. */
export function normEscena(x: unknown, ref: ReferenciasDeEscena, recorrido: string): Escena {
  if (!esObjeto(x) || !Object.keys(x).length) return invalido("Cada escena del recorrido debe ser un objeto con su id.", "pasos");
  const sid = id(x.id, "una escena");
  rechazarAjenas(x, CLAVES_ESCENA, "Una escena del recorrido");
  const clase = opcion(CLASES_ESCENA, x.clase, "clase", true);
  const composicion = opcion(COMPOSICIONES, x.composicion, "composicion", true);
  const encuadre = normEncuadre(x.encuadre, ref, recorrido);
  let division: number | null = null;
  const d = desenvolver(x.division);
  if (!esNulo(d)) {
    if (typeof d !== "number" || !Number.isFinite(d) || d < 0.3 || d > 0.75) return invalido("'division' debe ser una proporción entre 0.3 y 0.75.", "division");
    division = d;
  }
  exigirComposicion(clase, composicion, encuadre, division);
  const estado = normEstado(x.estado, ref.cortes);
  // La tarjeta de diferencias sale de una entrada del encuadre y no convive con "comparar por".
  exigirDiferencias(estado, encuadre, composicion);
  // La forma y los grupos de comparar solo van si la escena compara (contrato comparar-guardar-publicar, 2.2).
  if (estado.comparar === null) {
    const conClave = encuadre.bloques.find((e) => (e.comparar_forma ?? null) !== null || (e.comparar_grupos ?? null) !== null);
    if (conClave) {
      invalido("La forma y los grupos de comparar solo van en una escena que compara por una pregunta.", (conClave.comparar_forma ?? null) !== null ? "encuadre.bloques.comparar_forma" : CAMPO_GRUPOS);
    }
  }
  for (const e of encuadre.bloques) {
    if (e.filtro.length) filtrosDeclarados(filtrosDelLado(estado.filtro, e.filtro), "encuadre.filtro", ref.cortes);
  }
  const puntos = lista(x.puntos, "puntos").map((p) => {
    if (typeof p !== "string") return invalido("'puntos' debe ser una lista de textos.", "puntos");
    return textoLibre(p, 300);
  });
  const crudos = lista(x.elementos, "elementos");
  if (crudos.length > MAX_ELEMENTOS) invalido(`La escena tiene ${crudos.length} elementos y el tope es ${MAX_ELEMENTOS}.`, "elementos");
  const elementos = crudos.map((el) => normElemento(el, encuadre, composicion === "comparacion", ref));
  exigirUnicos(
    elementos.map((el) => el.id),
    "elementos de la escena",
  );
  return {
    id: sid,
    clase,
    encuadre,
    composicion,
    division,
    antetitulo: textoLibre(x.antetitulo, 200),
    titular: textoLibre(x.titular, 300),
    subtitulo: textoLibre(x.subtitulo, 300),
    apoyo: textoLibre(x.apoyo, 1000),
    puntos,
    alinear: opcion(["izquierda", "centro"] as const, x.alinear, "alinear", true),
    lectura: textoLibre(x.lectura, 2000),
    elementos,
    estado,
    movimiento: normMovimiento(x.movimiento),
    saltar_sin_cifra: logicoDocumento(x.saltar_sin_cifra, "saltar_sin_cifra", false),
    nota: textoLibre(x.nota, 4000),
  };
}
