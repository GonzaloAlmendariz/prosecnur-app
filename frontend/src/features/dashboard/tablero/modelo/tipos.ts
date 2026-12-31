/**
 * Tipos del documento `tablero/v1` y de lo que R devuelve al resolverlo (ADR 0151).
 *
 * Los nombres de campo son los de R (`api/R/dashboard_tablero_modelo.R`,
 * `dashboard_tablero_resolver.R`, `dashboard_tablero_paquete.R`): `posicion`
 * con `col, fila, ancho, alto`, tipos `fila_cifras`, `mapa_calor`,
 * `ficha_tecnica`. Lo marcado como "ampliación" es la forma propuesta en la
 * sección 2 de `docs/qa/plan-construccion-dashboard-2026-11-20.md`, que R
 * valida desde la etapa E0.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`. Lo
 * comparten la app y el visor publicado.
 */

import type { ClaseDeEscena, ColorDeForma, Composicion, Figura, FormaDeEntrada, Llegada, LugarDeElemento, VistaDeCifra } from "./composiciones";

// --- Valores libres ------------------------------------------------------------

/** Un valor JSON cualquiera. Lo usan los contenedores libres (aspecto, interacción, animación). */
import type { ZonasDelResultado, ZonasDelTerritorio } from "./zonas";

export type ValorJson = string | number | boolean | null | ValorJson[] | { [clave: string]: ValorJson };

/** Objeto cuyas claves pone el analista (aspecto, interacción, animación). */
export type ObjetoLibre = { [clave: string]: ValorJson };

/** Valores del tema: solo escalares, como valida `.tablero_norm_tema`. */
export type ValorDeTema = string | number | boolean | null;

/**
 * Animación al comparar (`tema.animacion_comparar`, contrato E3, 22.2): vuelo, división o fundido. La lista es
 * `TABLERO_ANIMACIONES_COMPARAR` de R; ausente o nula vale `"vuelo"` y el modelo no escribe la clave.
 */
export const ANIMACIONES_COMPARAR = ["vuelo", "division", "fundido"] as const;
export type AnimacionComparar = (typeof ANIMACIONES_COMPARAR)[number];
export const ANIMACION_COMPARAR_DE_PARTIDA: AnimacionComparar = "vuelo";

// --- Catálogos cerrados ----------------------------------------------------------

export const TABLERO_SCHEMA = "tablero/v1" as const;
export const PAQUETE_SCHEMA = "paquete/v1" as const;
export const TABLERO_COLUMNAS = 12 as const;

/** `TABLERO_TIPOS_BLOQUE` de R más los seis que suma la ampliación (fila 2 del plan). */
export const TIPOS_BLOQUE = [
  "cifra",
  "fila_cifras",
  "barras",
  "multiple",
  "escala",
  "ranking",
  "cruce",
  "mapa_calor",
  "radar",
  "texto",
  "hallazgo",
  "imagen",
  "tabla",
  "ficha_tecnica",
  "corte",
  "comparar",
  // ampliación
  "dona",
  "lineas",
  "dispersion",
  "mapa_cobertura",
  "mapa_resultado",
  "areas",
  // histograma de una numérica (`dashboard_tablero_histograma.R`)
  "histograma",
] as const;
export type TipoBloque = (typeof TIPOS_BLOQUE)[number];

/** `TABLERO_MEDIDAS` de R más `promedio` (fila 16 del plan). `orden`: pregunta de ordenamiento (`dashboard_tablero_orden.R`). */
export const MEDIDAS = ["frecuencia", "multiple", "media", "conteo", "cruce", "promedio", "tramos", "mediana", "orden"] as const;
export type Medida = (typeof MEDIDAS)[number];

/** Forma con que el lector ve un filtro (fila 5 del plan). */
export const FORMAS_DE_CORTE = ["fichas", "segmentado", "desplegable"] as const;
export type FormaDeCorte = (typeof FORMAS_DE_CORTE)[number];

/** Estados de publicación que R escribe en cada celda (ADR 0151 §7). */
export const ESTADOS_CELDA = ["publicable", "base_insuficiente", "suprimida"] as const;
export type EstadoPublicado = (typeof ESTADOS_CELDA)[number];
/**
 * `error` no lo escribe R: es lo que el normalizador pone cuando la celda trae
 * un estado que esta versión no conoce. Una celda en `error` no lleva cifra.
 */
export type EstadoCelda = EstadoPublicado | "error";

export const ESCALAS = ["proporcion", "media", "conteo"] as const;
export type Escala = (typeof ESCALAS)[number];

/**
 * Medida y escala con que R escribe el resultado del bloque Ficha técnica
 * (contrato E4, 10.1). No se piden en una consulta: el bloque no la tiene.
 */
export type MedidaDeResultado = Medida | "ficha";
export type EscalaDeResultado = Escala | "ficha";

/** Tipos de pregunta que da la fuente (`.tablero_tipo_variable` más `escala`, fila 31). */
export const TIPOS_PREGUNTA = ["unica", "multiple", "escala", "numerica", "orden"] as const;
export type TipoPregunta = (typeof TIPOS_PREGUNTA)[number];

// --- Piezas comunes ----------------------------------------------------------------

/**
 * Un par variable y código de categoría. Es la unidad de los filtros (corte en R). Varios pares de una misma variable
 * son varias opciones de un filtro y se suman (`modelo/filtroConVarias.ts`).
 */
export type Filtro = {
  variable: string;
  codigo: string;
  /**
   * Solo en el corte de un resultado del motor (`Resultado.corte`) con varias opciones de un filtro: todas, en el orden
   * del instrumento; `codigo` es la primera. Se lee con `paresDelCorte`.
   */
  codigos?: string[];
};

/** Posición en la rejilla de 12 columnas. `col` y `fila` desde 0. */
export type Posicion = {
  col: number;
  fila: number;
  ancho: number;
  alto: number;
};

// --- Documento ---------------------------------------------------------------------

/** Logo de la identidad (ampliación, fila 30). El archivo lo resuelve el paquete por su id. */
export type Logo = {
  id: string;
  alt: string;
};

export type Identidad = {
  titulo: string;
  subtitulo: string;
  /** Quién hizo el estudio ("Elaborado por"), como en la portada de los informes. Ausente vale "PULSO PUCP"
   *  (`ELABORADO_POR_DE_PARTIDA`, `creditosDeRecorrido.ts`); vacío no se muestra. */
  elaborado_por?: string;
  /** Para quién ("Por encargo de"), como en la portada de los informes. Ausente vale el cliente de la Ficha del
   *  estudio (al publicar lo escribe el paquete); vacío no se muestra. */
  por_encargo_de?: string;
  logos: Logo[];
};

export type Cortes = {
  /** Variables, por nombre, que el lector puede usar como filtro. */
  variables: string[];
  /** Si el lector puede cruzar dos filtros. */
  cruzar_dos: boolean;
  /**
   * Si el lector puede elegir varias opciones de un filtro a la vez (`modelo/opcionesALaVez.ts`). Sin la clave, una:
   * el tablero publicado lleva un estado más por cada combinación de opciones.
   */
  varias_opciones?: boolean;
  /** Forma de cada filtro (ampliación). Una variable sin forma usa la de partida del visor. */
  formas: Record<string, FormaDeCorte>;
  /**
   * De qué base es cada filtro, `{variable: base_datos}` (contrato E3, 15.1). Solo aparece si tiene
   * entradas; un filtro sin entrada es de la base predeterminada.
   */
  origen?: Record<string, string>;
  /**
   * Filtros declarados que el lector puede elegir en "Comparar por" (ADR 0151, enmienda del 2026-11-27, cuarta).
   * Sin la clave se ofrecen todos; una lista vacía no ofrece ninguno. No decide cifras y no viaja al paquete.
   */
  comparar?: string[];
};

/**
 * Bases del tablero (contrato E3, 15.1). Una base se identifica por su nombre interno, el de Analítica;
 * lo que lee el lector es su rótulo.
 */
export type BasesDelTablero = {
  /** Base que heredan las páginas. `null`: sin fijar, el motor calcula con la base activa de Analítica. */
  predeterminada: string | null;
  /** Rótulo visible de cada base, propio del tablero. */
  rotulos: Record<string, string>;
};

/** La misma pregunta en otra base: una parte de un bloque que compara bases (15.5). */
export type BaseComparada = {
  base_datos: string;
  variable: string;
  /**
   * Solo en un panorama de varios públicos (`dashboard_tablero_comparar_bases.R`): la batería de la base, de 2 a 12
   * preguntas, con `variable` como la primera.
   */
  variables?: string[];
};

/** Una capa del documento que va por base: `{base_datos: <la capa>}`. Una base con la capa vacía no aparece. */
export type PorBase<T> = Record<string, T>;

/**
 * Regla de las cifras (contrato E3, sección 11). `aviso`, la de partida: no se oculta
 * ninguna cifra y una base con menos de `minimo_casos.insuficiente` casos lleva el
 * aviso de base pequeña. `estricta`: la protección de las secciones 1 a 9 (supresión,
 * complementaria, entre estados); no se ofrece en la interfaz.
 */
export const PROTECCIONES = ["aviso", "estricta"] as const;
export type Proteccion = (typeof PROTECCIONES)[number];

export type MinimoCasos = {
  suprimir: number;
  insuficiente: number;
};

/** Opciones que se suman en una sola fila, por código (ampliación, filas 13 y 14). */
export type Agrupacion = {
  id: string;
  etiqueta: string;
  codigos: string[];
};

export const NIVELES_TERRITORIO = ["departamento", "provincia", "distrito"] as const;
export type NivelTerritorio = (typeof NIVELES_TERRITORIO)[number];

/** Un área: la categoría de la variable territorial, por su código, con su ubigeo del INEI. */
export type Ambito = {
  codigo: string;
  /** 2, 4 o 6 dígitos según el nivel. */
  ubigeo: string;
};

/** Variable territorial del estudio (ampliación, fila 23). */
export type Territorio = {
  variable: string;
  nivel: NivelTerritorio;
  ambitos: Ambito[];
  /** Zonas que el mapa pinta por color (`zonas.ts`). Ausente si el territorio no las declara. */
  zonas?: ZonasDelTerritorio;
};

/** Una cifra de una fila de cifras (ampliación, fila 11). */
export type ItemDeCifra = {
  id: string;
  medida: Medida;
  variables: string[];
  /** Código de la opción cuya celda se muestra; `null` toma la cifra de la medida. */
  codigo: string | null;
};

export type Consulta = {
  medida: Medida;
  variables: string[];
  /** Variable de segmento del cruce. */
  cruce: string | null;
  /** `false`: el bloque no responde a los filtros del lector. */
  cortes: boolean;
  /** Filtro fijo del bloque (ampliación, fila 7). */
  filtro: Filtro | null;
  /** Cifras de una fila de cifras (ampliación). Vacío en los demás bloques. */
  items: ItemDeCifra[];
  /** R escribe `valor_total` y `diferencia` en cada celda (ampliación, fila 17). */
  comparar_total: boolean;
  /** Base del bloque; `null` hereda la de su página (15.1). */
  base_datos: string | null;
  /** La misma pregunta en varias bases, de 2 a 12 (15.5). Solo aparece si el bloque compara. */
  comparar_bases?: BaseComparada[];
  /**
   * Brecha entre grupos (`dashboard_tablero_brecha.R`): el motor publica la diferencia en puntos entre los grupos del
   * cruce. Solo aparece si se pide, y exige `cruce`.
   */
  brecha?: true;
  /** Pregunta filtro con su subpregunta (`dashboard_tablero_salto.R`). `variables` es solo la pregunta filtro. */
  salto?: SaltoDeConsulta;
  /** Panorama de públicos (`dashboard_tablero_panorama.R`): la batería de `variables` con su mediana y su referencia. */
  panorama?: PanoramaDeConsulta;
  /** Puntajes extremos (`dashboard_tablero_fortalezas.R`): las `n` preguntas más altas y las `n` más bajas. */
  extremos?: ExtremosDeConsulta;
  /** Total y línea por nivel (`dashboard_tablero_lineas_nivel.R`): una pregunta a lo largo de los niveles de `cruce`. */
  lineas_nivel?: LineasNivelDeConsulta;
  /** Cobertura y participación (`dashboard_tablero_cobertura.R`): las bases del estudio con su padrón. */
  cobertura?: true;
  /** Cortes del histograma (`dashboard_tablero_histograma.R`): solo con la medida `tramos`. Ausente es Sturges. */
  tramos?: TramosDeConsulta;
};

/** `TABLERO_TRAMOS_CRITERIOS` de R: cómo se arman los tramos de un histograma. */
export const CRITERIOS_DE_TRAMOS = ["sturges", "freedman", "amplitud"] as const;
export type CriterioDeTramos = (typeof CRITERIOS_DE_TRAMOS)[number];
/** `ancho` solo con el criterio `amplitud`. */
export type TramosDeConsulta = { criterio: CriterioDeTramos; ancho?: number };

/** `series`: ids de agrupación o códigos de opción, de 0 a 3; sin ninguna, el motor toma la primera agrupación. */
export type LineasNivelDeConsulta = { series: string[] };

/** `TABLERO_LINEAS_NIVEL_SERIES` de R. */
export const LINEAS_NIVEL_SERIES = 3;

/** `indicador`: id de una agrupación o código de una opción; sin él, la primera agrupación declarada que no es "Otros". */
export type PanoramaDeConsulta = { referencia: number; indicador?: string };
export type ExtremosDeConsulta = { n: number; indicador?: string };

/** `TABLERO_EXTREMOS_N` de R: de 1 a 6 preguntas por columna; 5 si falta. */
export const EXTREMOS_N = { defecto: 5, maximo: 6 } as const;
/** `TABLERO_PANORAMA_REFERENCIA` de R. */
export const PANORAMA_REFERENCIA = 60;

/** La subpregunta y la respuesta de la pregunta filtro que la habilita (una sola, por ahora). */
export type SaltoDeConsulta = {
  subpregunta: string;
  habilita: string[];
};

/** `TABLERO_BRECHA_GRUPOS` de R: la diferencia entre grupos se calcula con 2 a 4 grupos. */
export const BRECHA_GRUPOS = { minimo: 2, maximo: 4 } as const;

export type Bloque = {
  id: string;
  tipo: TipoBloque;
  posicion: Posicion;
  /** `null` en los bloques sin datos (texto, imagen). */
  consulta: Consulta | null;
  /** Incluye `formato` (fila 18). */
  aspecto: ObjetoLibre;
  interaccion: ObjetoLibre;
  animacion: ObjetoLibre;
};

export type Pagina = {
  id: string;
  nombre: string;
  icono: string;
  /** Base de la página; `null` hereda la predeterminada del tablero (15.1). */
  base_datos: string | null;
  /** Filtro fijo de la página (ampliación, fila 6). */
  filtro: Filtro | null;
  bloques: Bloque[];
};

/** Vista guardada: una página con un filtro (ampliación, fila 21). */
export type Vista = {
  id: string;
  nombre: string;
  /** Id de la página. */
  pagina: string;
  filtro: Filtro[];
};

export const MAQUETAS = [
  "portada",
  "separador",
  "cifra",
  "grafico",
  "grafico-texto",
  "comparacion",
  "mapa",
  "tres-cifras",
  "cita",
  "cierre",
  "texto",
  "imagen",
  "metodologia",
] as const;
export type Maqueta = (typeof MAQUETAS)[number];

/**
 * Estilos de lámina del recorrido. Los tres primeros son los de origen; los demás suman formatos de presentación:
 * informe (al modo de los informes de acreditación del equipo), banda de color, titulares grandes, blanco mínimo y alto
 * contraste. `TABLERO_ESTILOS_RECORRIDO` en R (`dashboard_tablero_modelo_capas.R`) lleva la misma lista.
 */
export const ESTILOS_RECORRIDO = ["editorial", "sala", "acento", "informe", "banda", "titular", "minimo", "contraste"] as const;
export type EstiloRecorrido = (typeof ESTILOS_RECORRIDO)[number];

/**
 * Paletas del recorrido: el color principal y el secundario de sus láminas (ceja, titular, marcas, banda, portada y las
 * barras de un solo tono). Tonos sobrios, de la línea de Pulso: "informe" es el marino y el coral de sus informes. No
 * cambian los colores por lista: una escala sigue con los suyos. "tablero" es la de partida
 * (el acento del tablero) y el documento no la escribe. `TABLERO_PALETAS_RECORRIDO` en R lleva la misma lista.
 */
export const PALETAS_RECORRIDO = ["tablero", "informe", "azul", "vino", "verde", "pizarra", "sepia", "grafito"] as const;
export type PaletaRecorrido = (typeof PALETAS_RECORRIDO)[number];
export const PALETA_DE_PARTIDA: PaletaRecorrido = "tablero";

/**
 * Forma del recorrido: la composición de su portada, sus separadores y su cierre (`vista/maquetas/aperturas.tsx`).
 * "clasica" es la de partida y el documento no la escribe. `TABLERO_FORMAS_RECORRIDO` en R lleva la misma lista.
 */
export const FORMAS_RECORRIDO = ["clasica", "institucional", "centrada", "bloque", "indice", "cifras", "revista"] as const;
export type FormaRecorrido = (typeof FORMAS_RECORRIDO)[number];
export const FORMA_DE_PARTIDA: FormaRecorrido = "clasica";

export const TRANSICIONES = ["transformar", "fundido", "desplazar"] as const;
export type Transicion = (typeof TRANSICIONES)[number];

export const TIPOS_ANOTACION = ["llamada", "corchete", "referencia"] as const;
export type TipoAnotacion = (typeof TIPOS_ANOTACION)[number];

/** Nota anclada a una opción del bloque, por su código. */
export type Anotacion = {
  id: string;
  tipo: TipoAnotacion;
  ancla: string;
  /** Segundo código, en un corchete. */
  ancla_fin: string | null;
  /** Lado de una comparación. */
  lado: "a" | "b" | null;
  nota: string;
  dx: number;
  dy: number;
};

/**
 * Lámina de un recorrido (ampliación, fila 22; `.tablero_norm_paso` en
 * `api/R/dashboard_tablero_modelo_capas.R`). Todas las claves están siempre;
 * la página, los bloques, el ítem y los filtros apuntan al mismo documento.
 */
export type Paso = {
  id: string;
  maqueta: Maqueta;
  pagina: string | null;
  /** Bloque que la lámina muestra, en `pagina`. */
  foco: string | null;
  /** Segundo bloque, en una comparación de gráficos. */
  foco_b: string | null;
  /** Id de una cifra de `foco` (fila de cifras). */
  item: string | null;
  filtro: Filtro[];
  filtro_a: Filtro[];
  filtro_b: Filtro[];
  comparar: "filtros" | "graficos" | null;
  titular: string;
  apoyo: string;
  /** Nota del expositor. */
  nota: string;
  puntos: string[];
  alinear: "izquierda" | "centro" | null;
  /** Código de la opción que se destaca. */
  enfasis: string | null;
  anotaciones: Anotacion[];
  construir: boolean | null;
  transicion: Transicion | null;
  /** Segundos, de 2 a 120. */
  duracion: number | null;
  /** Rango de filas `[desde, hasta]`. */
  tramo: [number, number] | null;
  /** Id de la imagen. */
  imagen: string | null;
  imagen_alt: string;
  /** Proporción del gráfico en una lámina partida, de 0.3 a 0.75. */
  division: number | null;
  mapa_modo: "coropleta" | "burbujas" | null;
  saltar_sin_cifra: boolean;
  /**
   * La escena que el motor guarda, cuando el paso se leyó del documento. La lámina es lo que
   * la vista de hoy sabe dibujar; al guardar, `escenaDePaso` (`modelo/escenas.ts`) parte de esta
   * escena y solo cambia lo que el editor de láminas tocó, así no se pierde nada que la lámina
   * no muestre (más bloques, otros elementos, gráficos propios, comparar). Un paso nuevo no la tiene.
   */
  escena?: Escena;
};

/**
 * Formas de un gráfico comparado que una entrada guarda (`TABLERO_FORMAS_COMPARAR`; contrato comparar-guardar-publicar,
 * 2.1): las que ofrece "Ver como". El mapa de calor girado se guarda como `calor` (la orientación sale del lugar).
 */
export const FORMAS_COMPARAR = ["donas", "pegadas", "puntos", "apiladas", "calor", "tabla", "cifras", "lista", "superpuestas", "paneles"] as const;
export type FormaGuardadaDeComparar = (typeof FORMAS_COMPARAR)[number];

/** Grupos que una entrada guarda para comparar: de 2 a 12. */
export const GRUPOS_GUARDADOS = { minimo: 2, maximo: 12 } as const;

/** Una entrada del encuadre de una escena (contrato de escenas, 1.3). */
export type EntradaDeEncuadre = {
  bloque: string;
  lado: "a" | "b" | null;
  filtro: Filtro[];
  forma: FormaDeEntrada | null;
  item: string | null;
  tramo: [number, number] | null;
  /**
   * La forma elegida para el gráfico comparado (contrato comparar-guardar-publicar, 2.1). Ausente o `null`: la
   * automática. Un documento anterior no la trae y se lee igual que antes.
   */
  comparar_forma?: FormaGuardadaDeComparar | null;
  /** Los grupos elegidos, en el orden del cuestionario, de 2 a 12 códigos de `estado.comparar`. Ausente o `null`: los de partida. */
  comparar_grupos?: string[] | null;
};

export type Encuadre = {
  pagina: string | null;
  bloques: EntradaDeEncuadre[];
  principal: string | null;
};

/** Lugar libre en fracciones de 0 a 1 del área segura de la escena. */
export type CajaDeElemento = { x: number; y: number; ancho: number; alto: number };

export type ElementoCifra = {
  id: string;
  tipo: "cifra";
  bloque: string;
  lado: "a" | "b" | null;
  codigo: string | null;
  item: string | null;
  vista: VistaDeCifra;
  texto: string;
  lugar: LugarDeElemento | null;
};

export type ElementoAnotacion = {
  id: string;
  tipo: "anotacion";
  bloque: string;
  lado: "a" | "b" | null;
  estilo: TipoAnotacion;
  ancla: string;
  ancla_fin: string | null;
  texto: string;
  dx: number;
  dy: number;
};

export type ElementoCita = { id: string; tipo: "cita"; texto: string; autor: string; lugar: LugarDeElemento | null };
export type ElementoImagen = { id: string; tipo: "imagen"; imagen: string; alt: string; caja: CajaDeElemento | null };
export type ElementoForma = { id: string; tipo: "forma"; figura: Figura; color: ColorDeForma; caja: CajaDeElemento };

/** Capa de presentación de una escena (contrato de escenas, 1.5). */
export type ElementoDeEscena = ElementoCifra | ElementoAnotacion | ElementoCita | ElementoImagen | ElementoForma;

/**
 * Tarjeta de diferencias guardada en una escena (contrato E3, 21.1): la opción `codigo` de `variable`, pulsada en la
 * entrada `bloque` (y `lado`, en una comparación) del encuadre, comparada por la pregunta `por` o con el total
 * (`"total"`); `otra` es otra respuesta de la misma pregunta, solo con un grupo.
 */
export type DiferenciasDeEscena = { bloque: string; lado: "a" | "b" | null; variable: string; codigo: string; por: string; otra: string | null };

export type EstadoDeEscena = { filtro: Filtro[]; resaltada: string | null; comparar: string | null; diferencias: DiferenciasDeEscena | null };
export type MovimientoDeEscena = { llegada: Llegada | null; por_partes: boolean | null; segundos: number | null };

/**
 * Paso de un recorrido tal como lo guarda el motor (`.tablero_norm_escena` en
 * `api/R/dashboard_tablero_escenas.R`). Todas las claves están siempre.
 */
export type Escena = {
  id: string;
  clase: ClaseDeEscena | null;
  encuadre: Encuadre;
  composicion: Composicion | null;
  division: number | null;
  /** Antetítulo libre sobre el título (decisión R6); vacío: la ceja de la escena dice la página. */
  antetitulo: string;
  /** Título de la escena. */
  titular: string;
  /** Subtítulo libre bajo el título (R6). */
  subtitulo: string;
  /** Texto de la escena: al lado o debajo del gráfico, o la bajada de una portada. */
  apoyo: string;
  puntos: string[];
  alinear: "izquierda" | "centro" | null;
  lectura: string;
  elementos: ElementoDeEscena[];
  estado: EstadoDeEscena;
  movimiento: MovimientoDeEscena;
  saltar_sin_cifra: boolean;
  /** Nota del expositor; no viaja al paquete. */
  nota: string;
};

/** Gráfico propio de un recorrido: un bloque sin posición ni animación, siempre con consulta. */
export type GraficoPropio = {
  id: string;
  tipo: TipoBloque;
  consulta: Consulta;
  aspecto: ObjetoLibre;
  interaccion: ObjetoLibre;
};

/** Patrón de lámina: lo que se fija una vez y vale para todo el recorrido. */
export type PatronDeLamina = {
  logo: "arriba" | "abajo" | "ninguno";
  estudio: boolean;
  fecha: boolean;
  numero: boolean;
  margen: "normal" | "amplio";
};

export type Recorrido = {
  id: string;
  nombre: string;
  estilo: EstiloRecorrido;
  /** Paleta de las láminas; ausente vale `PALETA_DE_PARTIDA` y el modelo no la escribe. */
  paleta?: PaletaRecorrido;
  /** Forma de la portada, los separadores y el cierre; ausente vale `FORMA_DE_PARTIDA` y el modelo no la escribe. */
  forma?: FormaRecorrido;
  /** "Elaborado por" de la portada. Ausente hereda el del tablero y luego "PULSO PUCP"; "" lo oculta
   *  (`creditosDeRecorrido.ts`). */
  elaborado_por?: string;
  /** "Por encargo de" de la portada. Ausente hereda el del tablero y luego el cliente de la Ficha; "" lo oculta. */
  por_encargo_de?: string;
  patron: PatronDeLamina;
  /**
   * Si viaja con el tablero publicado (verdadero por defecto). Uno que no viaja sigue en la app para presentarlo;
   * en R, `.tablero_documento_a_publicar` (dashboard_tablero_paquete.R).
   */
  publicar: boolean;
  /** Gráficos propios del recorrido; su id es único en todo el documento. */
  graficos: GraficoPropio[];
  pasos: Paso[];
};

export type Tablero = {
  schema: typeof TABLERO_SCHEMA;
  revision: number;
  identidad: Identidad;
  bases: BasesDelTablero;
  tema: Record<string, ValorDeTema>;
  /** Colores por lista de opciones: lista, código y color (ampliación, fila 20). Por base. */
  paletas: PorBase<PaletasDeBase>;
  /** Rótulo corto de cada variable (ampliación, fila 4). Por base. */
  rotulos: PorBase<Record<string, string>>;
  /** Variables que el tablero no ofrece (ampliación, fila 4). Por base. */
  excluidas: PorBase<string[]>;
  cortes: Cortes;
  minimo_casos: MinimoCasos;
  /** Regla de las cifras; ausente o `null` en el documento se lee `aviso` (sección 11 del contrato E3). */
  proteccion: Proteccion;
  /** Si cada opción muestra además sus casos (también en el tablero publicado). De partida, `false`. */
  mostrar_casos: boolean;
  agrupaciones: PorBase<Record<string, Agrupacion[]>>;
  /** Variable territorial de cada base. Una base sin territorio no aparece. */
  territorio: PorBase<Territorio>;
  paginas: Pagina[];
  vistas: Vista[];
  recorridos: Recorrido[];
  /**
   * Escalas que el analista confirmó o descartó en Datos, por nombre de la lista de opciones (contrato E3,
   * sección 8). La app solo propone (`escala_detectada`); solo las confirmadas admiten promedio y extremos.
   */
  escalas: PorBase<Escalas>;
};

/** Rótulo corto de cada pregunta de una base. */
export type RotulosDeBase = Readonly<Record<string, string>>;

/** Colores de una base: lista de opciones, código y color. */
export type PaletasDeBase = Record<string, Record<string, string>>;

/** Listas de opciones confirmadas o descartadas como escala. Una lista que no está en ninguna queda por decidir. */
export type Escalas = {
  confirmadas: string[];
  descartadas: string[];
};

// --- Resultado de una consulta -----------------------------------------------------

export type Aviso = {
  codigo: string;
  mensaje: string;
  etiquetas: string[];
  codigos: string[];
  casos: number | null;
  /** E3 (aditivos, solo cuando el aviso los trae): variables que nombra, filtro quitado y base usada (`sin_su_propio_filtro`). */
  variables?: string[];
  filtro?: Filtro | null;
  base?: number | null;
  /** `base_pequena` (sección 11): el umbral con que se comparó la base. */
  umbral?: number | null;
  /** `filtro_no_aplica` (15.4): `lector` o `pagina`, según de dónde venía el filtro que no se aplicó. */
  campo?: string | null;
  /** Base que nombra el aviso (en `filtro_no_aplica`, la del filtro) y su rótulo visible. */
  base_datos?: string | null;
  rotulo_base?: string | null;
  /**
   * `grupos_sobre_otra_base` (contrato E3, 22.1): base de la pregunta sin comparar (la del Total), suma de las bases de
   * los grupos del cruce y casos que respondieron la pregunta y no la de los grupos. Se escriben tal cual: no se resta.
   */
  base_total?: number | null;
  base_grupos?: number | null;
  sin_respuesta?: number | null;
  /**
   * Aviso de dos bases de la consulta por grupo (revisión metodológica del 2026-11-24, M2; lo construye el motor): la
   * base del grupo pedido por su cuenta y la de las tablas de Cruces. Ausentes mientras el motor no los mande.
   */
  base_analitica?: number | null;
  base_cruces?: number | null;
};

export type Celda = {
  /** `null` cuando la fila no tiene un código único en el instrumento (aviso `fila_sin_codigo`). */
  codigo: string | null;
  etiqueta: string;
  segmento_codigo: string | null;
  segmento_etiqueta: string | null;
  /** Solo en `publicable`. */
  valor: number | null;
  /** Casos sin ponderar. `null` en `suprimida`. */
  n: number | null;
  /** Base del porcentaje. `null` en `suprimida`. */
  denominador: number | null;
  estado: EstadoCelda;
  /** El estado tal como vino, solo cuando `estado` es `error`. */
  estado_crudo: string | null;
  /** Con `comparar_total` (ampliación). */
  valor_total: number | null;
  diferencia: number | null;
  /** Solo en una celda de grupo (E3): los códigos de las opciones que suma. */
  codigos?: string[];
  /** Solo en la suma que arma el tablero (`bloques/cifraDePartida.ts`): suma porcentajes enteros y se escribe sin decimales. */
  suma_de_enteros?: true;
};

export type Resultado = {
  medida: MedidaDeResultado;
  variables: string[];
  cruce: string | null;
  corte: Filtro[];
  ponderado: boolean;
  escala: EscalaDeResultado;
  /** `"cuestionario"` o el orden de Cruces (`"cruces_<orden>"`). */
  orden_filas: string;
  /** `null` en media y conteo. */
  proporciones_suman_uno: boolean | null;
  /** `null` cuando la base no llega al mínimo de supresión. */
  base: number | null;
  avisos: Aviso[];
  celdas: Celda[];
  /** Una parte por variable o por cifra (ampliación, filas 10 y 11). */
  partes: ParteDeResultado[];
  /** Agrupaciones de la pregunta ya sumadas por R (E3): "Otros", uniones y extremos. Vacío si no tiene. */
  grupos: Celda[];
  /** Con `comparar_total`: la misma consulta sin ningún filtro (E3). `null` si no se pidió. */
  total: Resultado | null;
  /** En un promedio, los códigos que entraron (E3). Vacío en las demás medidas. */
  codigos: string[];
  /** Solo en un bloque que compara bases (15.5): la pregunta de cada base. Cada una va en `partes`. */
  comparar_bases?: BaseComparada[];
  /** Solo en la Ficha técnica (`medida: "ficha"`, E4): el estudio completo, sin filtros. */
  ficha?: FichaDelEstudio;
  /** Solo en los bloques de mapa (`mapa_cobertura`, `mapa_resultado`, contrato E6, 12.3): la cifra de cada área. */
  territorio?: TerritorioDelResultado;
  /**
   * Solo en un cruce (revisión del tablero publicado, F3; `dashboard_tablero_sin_respuesta.R`): los casos que
   * respondieron la pregunta y no la que parte el cruce, contados por el motor con la regla de protección. Ausente en
   * un resultado anterior.
   */
  sin_respuesta_en_cruce?: SinRespuestaEnCruce;
  /**
   * Con `brecha` en la consulta (`dashboard_tablero_brecha.R`). En un cruce de una pregunta (o en cada parte), los
   * grupos y las filas con su diferencia; arriba de un resultado con partes, solo `orden`. Ausente si no se pidió.
   */
  brecha?: BrechaDelResultado;
  /** Con `salto` en la consulta (`dashboard_tablero_salto.R`): quiénes habilitan la subpregunta y los casos fuera del salto. */
  salto?: SaltoDelResultado;
  /** Con `panorama` en la consulta (`dashboard_tablero_panorama.R`). */
  panorama?: PanoramaDelResultado;
  /**
   * Solo en una fila de cifras que el motor no pudo calcular entera (`errores_por_bloque`): la causa en llano de cada
   * cifra que falló, por id de ítem, y el nombre de su pregunta (sin la parte del motor no llega su enunciado). Las demás
   * llegan en `partes`, pedidas sin las que fallan (`estado/cifrasQueFallan.ts`). Lo pone la app, no el motor.
   */
  partes_sin_calcular?: Readonly<Record<string, { causa: string; etiqueta?: string }>>;
  /** Con `extremos` en la consulta (`dashboard_tablero_fortalezas.R`). */
  extremos?: ExtremosDelResultado;
  /** Con `lineas_nivel` en la consulta (`dashboard_tablero_lineas_nivel.R`). */
  lineas_nivel?: LineasNivelDelResultado;
  /** Con `cobertura` en la consulta (`dashboard_tablero_cobertura.R`). */
  cobertura?: CoberturaDelResultado;
  /** Solo con la medida `orden` (`dashboard_tablero_orden.R`): las opciones en el orden del ranking. */
  orden?: OrdenDelResultado;
};

/**
 * Una opción de una pregunta de ordenamiento, con las cifras de la lámina de Gráficos (`.ranking_resumen`). `promedio` y
 * `mediana` son `null` cuando una celda de su fila no se publica: con ellas se despejaría la cifra oculta.
 */
export type OpcionDeOrden = {
  codigo: string;
  etiqueta: string;
  puesto: number;
  promedio: number | null;
  mediana: number | null;
  /** Primer y tercer cuartil de sus lugares (la banda de la posición mediana). */
  q1: number | null;
  q3: number | null;
  /** A cuántas otras opciones les gana en la preferencia por pares; `null` si un par de su fila no se publica. */
  gana: number | null;
};

/** Un par de la preferencia por pares: la parte de la base que puso `fila` antes que `columna`. */
export type ParDeOrden = { fila: string; columna: string; valor: number | null; estado: EstadoCelda };

/** Lugares de la pregunta (el ancho del ordenamiento) y si cada persona ordenó todas las opciones. */
export type OrdenDelResultado = { lugares: number; completo: boolean; opciones: OpcionDeOrden[]; pares: ParDeOrden[] };

/** El indicador que leyó el motor en cada pregunta: una agrupación por código o una opción. */
export type IndicadorDelResultado = { codigo: string; etiqueta: string; tipo: "opcion" | "agrupacion" };

/**
 * Un punto por pregunta, en el orden de la consulta. `valor`: porcentaje de 0 a 100 ya redondeado, solo si su celda es
 * publicable; `estado`: el de la celda o `sin_indicador`; `error` lo pone el normalizador ante un estado desconocido.
 */
export type PuntoDeIndicador = {
  clave: string;
  etiqueta: string;
  valor: number | null;
  /** `grupo_chico` (base de `suprimir` a `insuficiente` - 1) lleva valor con trama; `base_pequena_grupo` va sin valor. */
  estado: EstadoCelda | "grupo_chico" | "base_pequena_grupo" | "sin_indicador" | "error";
  base: number | null;
};

/** Un público del panorama de varios públicos: su base, su rótulo y sus cifras, como el panorama de un público. */
export type PublicoDelPanorama = {
  base_datos: string;
  rotulo_base: string;
  mediana: number | null;
  bajo: number | null;
  preguntas: number;
  puntos: PuntoDeIndicador[];
};

export type PanoramaDelResultado = {
  indicador: IndicadorDelResultado | null;
  referencia: number;
  /** Mediana de los valores publicados, ya redondeada; `null` sin ninguno. */
  mediana: number | null;
  /** Preguntas bajo la referencia, sobre `preguntas` (las que tienen valor). */
  bajo: number | null;
  preguntas: number;
  puntos: PuntoDeIndicador[];
  /** Con varios públicos (bases comparadas): uno por base, en el orden de la consulta. Arriba quedan vacíos. */
  publicos?: PublicoDelPanorama[];
};

/** Estado de un punto de la línea por nivel: el de su celda y, después, el de la base de su nivel (como la brecha). */
export type EstadoDePuntoDeNivel = EstadoCelda | "grupo_chico" | "base_pequena_grupo" | "sin_casos" | "error";

export type PuntoDeNivel = { nivel: string; valor: number | null; estado: EstadoDePuntoDeNivel };

export type SerieDeNivel = {
  codigo: string;
  etiqueta: string;
  tipo: "opcion" | "agrupacion";
  /** La barra del total: la columna Total de Cruces, de 0 a 100 ya redondeada; `null` si el motor no la publica. */
  total: number | null;
  estado: EstadoDePuntoDeNivel;
  puntos: PuntoDeNivel[];
};

export type LineasNivelDelResultado = {
  niveles: { codigo: string; etiqueta: string; base: number | null }[];
  series: SerieDeNivel[];
};

/** Estado de un público de la cobertura: sin padrón o con más casos que padrón no hay tasa; suprimido, ni casos. */
export type EstadoDePublico = "publicable" | "suprimida" | "sin_padron" | "sobre_padron" | "error";

export type PublicoDeCobertura = {
  clave: string;
  rotulo_base: string;
  casos: number | null;
  padron: number | null;
  padron_origen: string;
  /** Tasa de respuesta, de 0 a 100 ya redondeada. */
  tasa: number | null;
  /** Meta en porcentaje del padrón, ya calculada por el motor. */
  meta: number | null;
  meta_origen: string;
  estado: EstadoDePublico;
  motivo: string;
};

export type CoberturaDelResultado = { con_tasa: boolean; con_meta: boolean; publicos: PublicoDeCobertura[] };

export type ExtremosDelResultado = {
  indicador: IndicadorDelResultado | null;
  n: number;
  /** Claves de las preguntas de cada columna, en el orden en que se leen (las altas de mayor a menor, las bajas de menor a mayor). */
  altas: string[];
  bajas: string[];
  /** Preguntas con valor que no van en ninguna columna. */
  intermedias: number;
  puntos: PuntoDeIndicador[];
};

/** Cómo resta el motor: dos grupos, el primero menos el segundo (con signo); tres o cuatro, el mayor menos el menor. */
export type CalculoDeBrecha = "primero_menos_segundo" | "mayor_menos_menor";

/**
 * Estado de una fila de la brecha: el peor de sus celdas y, después, el de la base de sus grupos. Solo `publicable` y
 * `grupo_chico` (el grupo más chico tiene de `suprimir` a `insuficiente` - 1 casos: la diferencia va con trama) llevan
 * `puntos`; `base_pequena_grupo` (algún grupo con menos de `suprimir`) va sin diferencia. `error` lo pone el
 * normalizador ante un estado que esta versión no conoce.
 */
export type EstadoDeBrecha = "publicable" | "grupo_chico" | "base_pequena_grupo" | "suprimida" | "base_insuficiente" | "sin_casos" | "error";

/**
 * Una fila de la brecha: una opción o una agrupación de la pregunta. `porcentajes` (de 0 a 100, ya redondeados a un
 * decimal, uno por grupo en el orden de `grupos`) y `puntos` (diferencia en puntos porcentuales, ya redondeada) son
 * los que restó el motor: se escriben tal como llegan. No es la escala de `Celda.valor` (de 0 a 1), y `puntos` no es
 * la `diferencia` de una celda frente al total.
 */
export type FilaDeBrecha = {
  codigo: string | null;
  etiqueta: string;
  tipo: "opcion" | "agrupacion";
  porcentajes: (number | null)[];
  puntos: number | null;
  /**
   * La raya del total: la columna Total de la misma tabla de Cruces (de 0 a 100, ya redondeada). `null` si el motor no
   * la publica (su protección) o si el paquete es anterior.
   */
  total: number | null;
  estado: EstadoDeBrecha;
};

/** Por cada fila (opción o agrupación), las claves de las partes de mayor a menor diferencia absoluta. */
export type OrdenDeBrecha = {
  tipo: "opcion" | "agrupacion";
  codigo: string | null;
  etiqueta: string;
  claves: string[];
};

export type BrechaDelResultado = {
  /** Los grupos del cruce, en su orden. Vacío arriba de un resultado con partes. */
  grupos: { codigo: string; etiqueta: string }[];
  /** `null`: un cálculo que esta versión no conoce (las cifras se escriben igual, con `sentido`). */
  calculo: CalculoDeBrecha | null;
  /** Qué se resta, en palabras: "Sí menos No", "El grupo mayor menos el menor". */
  sentido: string;
  filas: FilaDeBrecha[];
  /** Solo arriba de un resultado con partes. */
  orden: OrdenDeBrecha[];
};

/** Una celda de la pregunta filtro con la respuesta que habilita, con la base de la subpregunta escrita por el motor. */
export type CeldaQueHabilita = Celda & {
  /** Quienes dieron la respuesta que habilita: "Respondieron "Sí": 37 (2.9 % del total)"; con grupos, "del grupo". */
  texto: string;
  /** La base de la subpregunta en ese grupo: "Base de la subpregunta: 31 que la respondieron". Vacío en un paquete anterior. */
  texto_base: string;
};

export type SaltoDelResultado = {
  /** La pregunta filtro. */
  variable: string;
  subpregunta: string;
  /** Las respuestas que habilitan la subpregunta y sus rótulos. */
  codigos: string[];
  etiquetas: string[];
  /** Una celda por grupo (o una sola sin cruce). */
  habilitan: CeldaQueHabilita[];
  /** Casos que respondieron la subpregunta sin haberla habilitado: no se cuentan. `null` si no llegó. */
  fuera_del_salto: number | null;
};

/** Estado de `sin_respuesta_en_cruce`: solo `publicable` trae `casos`. */
export type EstadoDeSinRespuesta = "publicable" | "suprimida" | "no_se_cuenta";

export type SinRespuestaEnCruce = {
  /** La pregunta que parte el cruce. */
  variable: string;
  /** Casos sin ponderar; `null` si no se publica. */
  casos: number | null;
  estado: EstadoDeSinRespuesta;
  /**
   * `base_suprimida` o `comparar_multiple`; `null` si es publicable. `menos_del_minimo` solo llega en paquetes
   * publicados antes del 2026-11-25.
   */
  motivo: string | null;
};

/** Qué cifra ubica un mapa en cada área (contrato E6, 12.3). `null`: el mapa de resultado no tiene la opción elegida. */
export type CifraDelMapa = { tipo: "cobertura" } | { tipo: "codigo"; codigo: string } | { tipo: "promedio"; codigo: "promedio" } | null;

/**
 * Estado de un área: el de su celda, `sin_casos` con base 0, `excluida` si su columna la excluyó Cruces (tiene casos,
 * pero no entra en los cruces; M4, lo construye el motor) o `null` si el mapa no tiene cifra elegida.
 */
export type EstadoDelArea = EstadoCelda | "sin_casos" | "excluida" | null;

/** Una categoría territorial con su área, su cifra y su base, tal como la publica R. */
export type AreaDelResultado = {
  codigo: string;
  etiqueta: string | null;
  ubigeo: string;
  /** Proporción (cobertura y resultado) o promedio; `null` si la celda no se publica. */
  valor: number | null;
  /** Casos de la celda, solo con `mostrar_casos` (o en modo estricto). */
  n: number | null;
  /** Cobertura: la base de la tabla. Resultado: los casos del área con respuesta. */
  base: number | null;
  estado: EstadoDelArea;
  /** Modo aviso: base mayor que 0 y menor que el umbral del aviso. */
  base_pequena: boolean;
  centro: [number, number] | null;
  /**
   * Opciones de la pregunta que el área reúne (enmienda P20): varias cuando el territorio declara el mismo ubigeo para
   * dos o más; `codigo` es el de la primera y `etiqueta` ya llega unida ("Chorrillos y Ate (Vitarte)"). Ausente en un
   * resultado anterior.
   */
  opciones?: { codigo: string; etiqueta: string | null }[];
  /** Lugar en la lista (1 es el primero), del motor. Ausente en un resultado anterior. */
  orden?: number | null;
};

/** Cuentas del territorio, las mismas en todos los bloques de una variable (`dashboard_tablero_geo_areas.R`). */
export type CuentasDelTerritorio = {
  opciones: number;
  opciones_en_mapa: number;
  opciones_fuera: number;
  areas_territorio: number;
  areas_dibujadas: number;
  areas_con_casos: number;
  areas_con_cifra: number;
  areas_base_pequena: number;
  /** Áreas cuya columna excluyó Cruces (M4; 0 en cobertura). Ausente en un motor anterior. */
  areas_excluidas?: number;
  /**
   * Umbral con que el motor marcó `base_pequena`, en los dos modos (en estricto, `minimo_casos.insuficiente`; distinto
   * de `territorio.umbral`, nulo en estricto). Ausente en un motor anterior.
   */
  umbral_base_pequena?: number | null;
  /**
   * Casos de la base del mapa con su filtro vigente, sin ponderar, y cuántos de ellos están en el mapa y fuera de él
   * (los mismos en cobertura, resultado y áreas ordenadas). `null`: el motor no publica el número (protección
   * estricta). Ausentes en un motor o un paquete anterior.
   */
  casos_total?: number | null;
  casos_en_mapa?: number | null;
  casos_fuera?: number | null;
  /** Los casos fuera del mapa por su causa, siempre en este orden: sin respuesta, sin ubigeo y sin polígono. */
  casos_fuera_por_motivo?: CasosFueraDelMapa[];
};

/**
 * Por qué un caso no está en el mapa: no respondió la pregunta del territorio (`sin_respuesta`), respondió una opción
 * que no tiene área (`sin_ubigeo`) o un área que el contorno no trae (`sin_poligono`). `otro`: una causa que este
 * frontend no conoce; se dice, no se descarta.
 */
export const MOTIVOS_FUERA_DEL_MAPA = ["sin_respuesta", "sin_ubigeo", "sin_poligono"] as const;
export type MotivoFueraDelMapa = (typeof MOTIVOS_FUERA_DEL_MAPA)[number] | "otro";
/** `suprimida`: el motor no publica el número de esa causa (`casos` nulo). */
export type CasosFueraDelMapa = { motivo: MotivoFueraDelMapa; casos: number | null; estado: "publicable" | "suprimida" };

export type TerritorioDelResultado = {
  variable: string;
  nivel: NivelTerritorio;
  cifra: CifraDelMapa;
  areas: AreaDelResultado[];
  sin_area: { codigo: string; etiqueta: string | null; ubigeo: string | null; motivo: string }[];
  /** Umbral con que el motor marcó `base_pequena`; `null` en modo estricto. Ausente en un resultado anterior. */
  umbral?: number | null;
  /** Ausente en un resultado anterior: entonces se cuentan las áreas que llegan. */
  cuentas?: CuentasDelTerritorio;
  /** Solo en un mapa de cobertura de un territorio con zonas: la cifra de cada zona (`zonas.ts`). */
  zonas?: ZonasDelResultado;
};

/** Estado de la ponderación de Analítica, como datos (contrato E4, 10.1). Cada campo `null` si no aplica. */
export type PonderacionDeLaFicha = {
  estado: "aplicada" | "no_aplicada" | "sin_config" | null;
  modo: string | null;
  columna: string | null;
  n_efectivo: number | null;
  deff: number | null;
};

/**
 * Ficha técnica del estudio (`api/R/dashboard_tablero_ficha.R`). Lo que el
 * estudio no declara llega `null` y no se muestra; `faltan` lo nombra para el editor.
 */
export type FichaDelEstudio = {
  /** Casos con peso de la base analítica; `null` bajo el mínimo de supresión. */
  casos: number | null;
  /** Nombre interno de la base activa: no se muestra. */
  base: string;
  /** Base de la ficha (15.6) y su rótulo visible. Ausentes en un motor anterior a las varias bases. */
  base_datos?: string | null;
  rotulo_base?: string | null;
  /** Con `aspecto.todas_las_bases`: una ficha por base que usa el tablero, la predeterminada primero. */
  bases?: FichaDelEstudio[];
  ponderado: boolean;
  ponderacion: PonderacionDeLaFicha;
  /** Tipo declarado en la Ficha del estudio: territorial, aulas, telefonico o acreditacion. */
  tipo: string | null;
  campo: { inicio: string | null; fin: string | null } | null;
  universo: { nivel: string | null; etiqueta: string | null; poblacion: number | null } | null;
  /** Encuestas programadas (Hojas de ruta o, si no, muestra objetivo de Cálculo); nunca 0. Contrato 17.2. */
  n_programado: number | null;
  /** Margen de error de diseño de cada componente de Cálculo de muestra, como proporción. */
  margen_diseno: MargenDeDiseno[] | null;
  /** Margen de error con la muestra lograda (p = 0.5, sobre la muestra efectiva), como proporción. */
  margen_logrado: number | null;
  /** Nivel de confianza como proporción (0.95). */
  confianza: number | null;
  minimo_casos: MinimoCasos;
  faltan: string[];
  /** Piezas que viajan deducidas, sin declarar en la Ficha del estudio: el editor las marca para confirmarlas. */
  deducidos: string[];
};

/** Un componente del diseño muestral y su margen de error (proporción; de la media si `media`). */
export type MargenDeDiseno = { componente: string | null; valor: number; media?: true };

export type ParteDeResultado = {
  clave: string;
  resultado: Resultado;
  /** Texto de la parte que entrega el motor (el enunciado del ítem o de la pregunta), si lo trae. */
  etiqueta?: string;
  /** En una cifra de la fila con código: el rótulo de su opción o agrupación que entrega el motor, si lo trae. */
  etiqueta_opcion?: string;
  /** En un bloque que compara bases (15.5): la base de la parte, su rótulo visible y su pregunta. */
  base_datos?: string;
  rotulo_base?: string;
  variable?: string;
};

/** Un bloque que no se pudo calcular en un pedido con `errores_por_bloque` (15.4). */
export type ErrorDeBloque = {
  codigo: string;
  mensaje: string;
  status: number | null;
  details: Record<string, unknown>;
};

/** Resultados por id de bloque; `null` en un bloque sin consulta. */
export type ResultadosPorBloque = Record<string, Resultado | null>;

/** Respuesta de `POST /api/dashboard/tablero/resolver`. */
export type RespuestaResolver = {
  revision: number;
  resultados: ResultadosPorBloque;
  consultas: Record<string, Resultado>;
  /** Con `ficha: true` en el pedido (contrato E4, 10.1): la Ficha técnica como resultado `medida: "ficha"`. */
  ficha?: Resultado | null;
  /** Con `errores_por_bloque` (15.4): la causa de cada bloque que falló; su resultado llega `null`. */
  errores?: Record<string, ErrorDeBloque>;
};

// --- Fuente --------------------------------------------------------------------------

export type OpcionDeVariable = {
  codigo: string;
  etiqueta: string;
  /**
   * La opción queda fuera de la escala ("No sabe", "No responde"; contrato E3, 14.1). `null`: la lista
   * no se pinta como escala. Ausente en una fuente anterior.
   */
  no_sustantiva?: boolean | null;
};

export type CategoriaDeCorte = {
  codigo: string;
  etiqueta: string | null;
  n: number;
  menos_del_minimo: boolean;
};

/** Sección del cuestionario de una pregunta, por su id (`GET /fuente`, etapa E1). */
export type SeccionDeFuente = { id: string; etiqueta: string };

/** Lo que el motor reconoce de una pregunta territorial por los nombres de sus opciones. */
export type TerritorialDeFuente = { nivel: NivelTerritorio; coinciden: number; opciones: number };

export type VariableDeFuente = {
  variable: string;
  etiqueta: string;
  tipo: TipoPregunta;
  opciones: OpcionDeVariable[];
  sirve_como_corte: boolean;
  categorias: CategoriaDeCorte[];
  /** El grupo más cercano que contiene la pregunta (fila 31). `null`: fuera de todo grupo. */
  seccion: SeccionDeFuente | null;
  /** El grupo de primer nivel que la contiene: la sección del cuestionario. `null`: fuera de todo grupo. */
  seccion_raiz: SeccionDeFuente | null;
  /**
   * Las opciones nombran áreas del INEI: el nivel con que se armaría su mapa y cuántas opciones lo llevan
   * (`dashboard_tablero_fuente_territorial.R`). `null`: no es territorial. Ausente en fuentes anteriores.
   */
  territorial?: TerritorialDeFuente | null;
  lista: string | null;
  /** `null`: la lista no declara si es ordenada. */
  ordinal: boolean | null;
  contexto: string | null;
  /** Largo de la racha de preguntas seguidas con la misma lista en su grupo; 1 si va sola. */
  bateria: number;
  /** El motor calcula su promedio: una opción con lista ordinal (E3, decisión C). Ausente en fuentes anteriores. */
  admite_promedio?: boolean;
  /** La app propone esta lista como escala (Analítica la detecta como ordenada). `null` sin lista; ausente en fuentes anteriores. */
  escala_detectada?: boolean | null;
  /** El analista confirmó la lista como escala en Datos. `null` sin lista; ausente en fuentes anteriores. */
  escala_confirmada?: boolean | null;
};

/** Respuesta de `GET /api/dashboard/tablero/fuente`. */
export type FuenteDelTablero = {
  base: string;
  bases: string[];
  casos: { cuentan: number; con_peso: number };
  ponderado: boolean;
  variables: VariableDeFuente[];
  avisos: Aviso[];
  /** La base predeterminada del tablero o, sin fijar, la activa (15.3). Ausente en un motor anterior. */
  base_predeterminada?: string | null;
  /** El estudio tiene más de una base y el tablero no fija la suya. */
  base_sin_fijar?: boolean;
  /** Todas las bases del estudio, sin prepararlas. Vacío en un motor anterior a las varias bases. */
  bases_estudio: BaseDelEstudio[];
  /** La fuente de cada base pedida, calculada con su configuración de Analítica. */
  por_base: Record<string, FuenteDeBase>;
  /** Con `?filtro=`: el corte con que se contó `n` de cada categoría. Ausente sin filtro. */
  filtro?: Filtro[];
};

export type OrigenDelRotuloDeBase = "tablero" | "graficos" | "carga" | "nombre";

/** Una base del estudio (15.3). `grano`: `instancia` en una hija de repeats, `persona` en las demás. */
export type BaseDelEstudio = {
  base_datos: string;
  rotulo: string;
  rotulo_origen: OrigenDelRotuloDeBase | null;
  madre: string | null;
  grano: "persona" | "instancia" | null;
};

/** La fuente de una base (`por_base` de `GET /fuente`). */
export type FuenteDeBase = Omit<BaseDelEstudio, "base_datos"> & {
  /** `false`: la base no se puede preparar; `motivo` dice por qué y `variables` llega vacío. */
  preparada: boolean;
  /** `false`: la base no tiene configuración propia de Analítica y se lee con la de partida. */
  configurada: boolean;
  motivo: string | null;
  mensaje: string | null;
  casos: { cuentan: number; con_peso: number };
  ponderado: boolean;
  variables: VariableDeFuente[];
  avisos: Aviso[];
};

/** Respuesta de `GET /api/dashboard/tablero` (15.2): el documento y el estado de su base. */
export type TableroLeido = {
  documento: Tablero;
  /** La base del documento o, sin fijar, la activa. `null` en un motor anterior a las varias bases. */
  base_predeterminada: string | null;
  base_sin_fijar: boolean;
  /** Bases que el documento nombra y el estudio ya no tiene. */
  bases_faltantes: string[];
};

/** Una pregunta equivalente en otra base (`GET /equivalencias`, 15.5). */
export type EquivalenteEnBase = {
  base_datos: string;
  variable: string;
  rotulo_base: string;
  mismas_opciones: boolean;
  /** `listas_distintas`, `sin_lista`, `variable_no_esta`, `base_no_preparada`, o `null` si se puede comparar. */
  motivo: string | null;
};

export type EquivalenciasDePregunta = {
  base_datos: string;
  variable: string;
  rotulo_base: string;
  sugerencias: { fila: number | null; etiqueta: string | null; bases: EquivalenteEnBase[] }[];
};

/** Envoltura del tablero publicado: la carpeta comprimida o el archivo HTML único (contrato del HTML único, 5). */
export type FormatoDelPaquete = "zip" | "html";

/** Un paquete armado en esta sesión (`GET /publicados`, 14.4). */
export type PaquetePublicado = {
  file_id: string;
  archivo: string;
  /** `zip` si el motor no lo dice (un motor anterior al HTML único). */
  formato: FormatoDelPaquete;
  fecha: string;
  peso_bytes: number | null;
  /** `false`: el zip ya no está o su índice no se lee; los conteos llegan `null`. */
  disponible: boolean;
  paginas: number | null;
  bloques: number | null;
  combinaciones: number | null;
  /** La copia junto al proyecto, o `null` si el proyecto no está guardado. */
  guardado_en: string | null;
  /** `sesion`: armado en esta sesión; `carpeta`: leído de Entregables/Dashboard al volver a abrir. */
  origen: "sesion" | "carpeta";
  /** Título del tablero dentro del archivo; `null` si no se lee. */
  titulo: string | null;
  /** Revisión del tablero con que se armó; `null` si no se lee. */
  revision: number | null;
  /** El tablero tiene una revisión posterior a la del archivo. */
  desactualizado: boolean;
};

export type ListaDePublicados = {
  alcance: string;
  publicados: PaquetePublicado[];
  avisos: { codigo: string; mensaje: string; file_id: string | null; archivo: string | null }[];
};

/** Bases del resumen previo del paquete (15.7): con `sin_fijar` o `faltantes` el armado fallaría. */
export type BasesDelPaquete = {
  usadas: string[];
  sin_fijar: boolean;
  faltantes: string[];
  predeterminada: string | null;
};

/** La lista de opciones de una pregunta que usa el tablero (`indice.listas`, 14.2). */
export type ListaDelIndice = {
  variable: string;
  /** Enunciado de la pregunta; `null` si el paquete no lo trae (paquete anterior o pregunta sin etiqueta). */
  etiqueta: string | null;
  lista: string;
  escala: boolean;
  confirmada: boolean;
  /** Código de la base en el paquete (`b1`, `b2`); `null` en un paquete anterior a las varias bases. */
  base_datos: string | null;
  opciones: { codigo: string; etiqueta: string; no_sustantiva: boolean | null }[];
};

// --- Paquete -------------------------------------------------------------------------

/** Qué lleva el paquete (contrato E8, 13.7, `viaja`). */
export type ViajaEnElPaquete = {
  paginas: number;
  bloques: number;
  recorridos: number;
  pasos: number;
  /** Imágenes citadas por el documento (logos y bloques Imagen). */
  imagenes: number;
  /** Si va `recursos/geo.json` con los contornos de los mapas. */
  geo: boolean;
  /** Si hay visor compilado para copiar dentro del paquete. */
  visor: boolean;
};

/**
 * "Efecto en el estudio" (contrato E8, 13.7, `efecto`): por cada combinación de filtros del paquete, sus casos
 * sin ponderar. Solo conteos, nada se publica. En modo aviso traen `base_pequena` y `sin_casos`; en estricto,
 * `completas`, `base_insuficiente` y `sin_publicar`. Los del otro modo llegan `null`.
 */
export type EfectoEnElEstudio = {
  modo: Proteccion;
  /** Combinaciones con al menos un filtro (cada categoría y, si se cruzan dos, cada par). */
  grupos: number;
  /** Umbral de base pequeña (`minimo_casos.insuficiente`). */
  umbral: number;
  suprimir: number | null;
  base_pequena: number | null;
  sin_casos: number | null;
  completas: number | null;
  base_insuficiente: number | null;
  sin_publicar: number | null;
};

/** Un bloque que no viaja en el archivo de un corte porque pediría más filtros de los que se calculan (13.3). */
export type OmitidoDelPaquete = { pagina: string; bloque: string; corte: Filtro[] };

/** Bytes de cada parte del archivo HTML único (contrato del HTML único, 3.2). */
export type PartesDelHtml = { visor: number; cifras: number; imagenes: number; mapas: number };

/** `aviso` desde el umbral de R; el frontend lee el nivel y no vuelve a comparar. */
export type NivelDelHtml = "normal" | "aviso";

/** Lo que pesaría el archivo HTML único antes de armarlo (`html` del resumen previo, 3.2). */
export type HtmlDelPaquete = {
  /** Hay página de lectura instalada para incrustar. */
  disponible: boolean;
  peso_estimado_bytes: number;
  partes: PartesDelHtml;
  imagenes: number;
  umbral_aviso_bytes: number;
  nivel: NivelDelHtml;
  imagenes_sin_archivo: number;
};

/** Peso real del archivo HTML armado (`html` del resultado del job). */
export type PesoDelHtml = {
  peso_bytes: number;
  nivel: NivelDelHtml;
  umbral_aviso_bytes: number;
  partes: PartesDelHtml;
  imagenes: number;
};

/** Lo que el resultado del job dice del formato armado; `zip` y sin `html` en un motor anterior. */
export type ResultadoDelPaquete = { formato: FormatoDelPaquete; html: PesoDelHtml | null };

/** Estimación del tablero con dos filtros a la vez. Sobre el tope, el motor solo cuenta las combinaciones. */
export type ConDosFiltros = {
  combinaciones: number;
  /** Menos casos que `umbral` es base pequeña. */
  umbral: number;
  con_base_pequena: number | null;
  peso_estimado_bytes: number | null;
  pasa_tope: boolean;
};

/** Respuesta de `GET /api/dashboard/tablero/paquete/resumen`: lo que tendría el paquete. */
export type ResumenDelPaquete = {
  paginas: number;
  bloques: number;
  filtros: { variables: string[]; cruzar_dos: boolean };
  estados: number;
  tope: number;
  pasa_tope: boolean;
  archivos_de_datos: number;
  archivos_js: number;
  peso_estimado_bytes: number;
  segundos_estimados: number;
  viaja: ViajaEnElPaquete;
  /** `null` sin páginas. */
  efecto: EfectoEnElEstudio | null;
  /**
   * Revisión de los recorridos (13.1): con `total > 0` el armado falla con `E_TABLERO_RECORRIDO`. `cuerpo` es la
   * respuesta tal cual, que lee `normalizarRevisionDeRecorridos` (modelo/revisionDeRecorridos.ts).
   */
  recorridos: { total: number; cuerpo: unknown };
  /** Opciones a la vez de cada filtro en el tablero publicado (`modelo/opcionesALaVez.ts`); vacío si no hay filtros. */
  opciones_a_la_vez?: Record<string, number>;
  /** Lo que costaría combinar dos filtros; `null` si ya combina dos o declara menos de dos. */
  con_dos_filtros?: ConDosFiltros | null;
  omitidos: OmitidoDelPaquete[];
  /** `null` en un motor anterior a las varias bases. */
  bases: BasesDelPaquete | null;
  /**
   * El archivo HTML único: `null` cuando el resumen corta antes (sin páginas, sin base fijada, bases faltantes o
   * sobre el tope) o en un motor anterior. Opcional para los resúmenes armados a mano.
   */
  html?: HtmlDelPaquete | null;
};

/** Respuesta de `POST /api/dashboard/tablero/paquete`. El progreso se lee en `/api/jobs/<job_id>`. */
export type PaqueteLanzado = {
  job_id: string;
  kind: string;
};

export type ArchivoDelPaquete = {
  ruta: string;
  clase: string;
  bytes: number;
};

/**
 * Un recurso del paquete (`indice.recursos`, contrato E4 10.5 y E6 12.4): un logo o una imagen en
 * `recursos/<id>.<png|jpg>`, o los contornos de los mapas (`id: "geo"`, `recursos/geo.json`).
 */
export type RecursoDelPaquete = {
  id: string;
  /** Ruta relativa a la carpeta del paquete. */
  archivo: string;
  tipo: string | null;
  ext: string | null;
  ancho: number | null;
  alto: number | null;
  /** En un recurso de contornos (`geo`, `geo_<código>`): el código de su base (15.7). */
  base_datos?: string | null;
};

export type CategoriasDeFiltro = {
  variable: string;
  /** Código de la base de origen del filtro en el paquete (15.7). */
  base_datos?: string | null;
  /** Enunciado de la pregunta del filtro; `null` si el instrumento no lo trae. */
  etiqueta: string | null;
  categorias: { codigo: string; etiqueta: string | null }[];
};

/** `indice.json` del paquete armado. */
export type IndiceDelPaquete = {
  schema: typeof PAQUETE_SCHEMA;
  generado: string;
  visor: boolean;
  resumen: {
    paginas: number;
    bloques: number;
    filtros: { variables: string[]; cruzar_dos: boolean };
    estados: number;
    completos: number;
    base_insuficiente: number;
    sin_publicar: number;
    /** Categorías de cada filtro declarado, para la barra de filtros del visor (sin su número de casos). */
    categorias: CategoriasDeFiltro[];
    /**
     * Opciones a la vez de cada filtro (`modelo/opcionesALaVez.ts`): el paquete trae los estados de hasta ese número
     * de opciones elegidas juntas. Un paquete anterior no lo trae: una opción por filtro.
     */
    opciones_a_la_vez?: Record<string, number>;
  };
  carpetas: string[];
  recursos: RecursoDelPaquete[];
  /** Lista de opciones de cada pregunta que usa el tablero (14.2). Vacío en un paquete anterior. */
  listas: ListaDelIndice[];
  archivos: ArchivoDelPaquete[];
  peso_total_bytes: number;
  /**
   * Un recorrido publicado aparte (dos entregables, 2026-12-18): el visor abre ese recorrido sin el tablero alrededor.
   * Sin él, el paquete es el dashboard.
   */
  entrega?: { tipo: "recorrido"; recorrido: string };
};

/** Un archivo `datos/<pagina>/<estado>.json` del paquete. */
export type EstadoDelPaquete = {
  pagina: string;
  corte: Filtro[];
  resultados: ResultadosPorBloque;
};
