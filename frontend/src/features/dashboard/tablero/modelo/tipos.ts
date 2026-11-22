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

// --- Valores libres ------------------------------------------------------------

/** Un valor JSON cualquiera. Lo usan los contenedores libres (aspecto, interacción, animación). */
export type ValorJson = string | number | boolean | null | ValorJson[] | { [clave: string]: ValorJson };

/** Objeto cuyas claves pone el analista (aspecto, interacción, animación). */
export type ObjetoLibre = { [clave: string]: ValorJson };

/** Valores del tema: solo escalares, como valida `.tablero_norm_tema`. */
export type ValorDeTema = string | number | boolean | null;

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
] as const;
export type TipoBloque = (typeof TIPOS_BLOQUE)[number];

/** `TABLERO_MEDIDAS` de R más `promedio` (fila 16 del plan). */
export const MEDIDAS = ["frecuencia", "multiple", "media", "conteo", "cruce", "promedio"] as const;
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
export const TIPOS_PREGUNTA = ["unica", "multiple", "escala", "numerica"] as const;
export type TipoPregunta = (typeof TIPOS_PREGUNTA)[number];

// --- Piezas comunes ----------------------------------------------------------------

/** Un par variable y código de categoría. Es la unidad de los filtros (corte en R). */
export type Filtro = {
  variable: string;
  codigo: string;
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
  logos: Logo[];
};

export type Cortes = {
  /** Variables, por nombre, que el lector puede usar como filtro. */
  variables: string[];
  /** Si el lector puede cruzar dos filtros. */
  cruzar_dos: boolean;
  /** Forma de cada filtro (ampliación). Una variable sin forma usa la de partida del visor. */
  formas: Record<string, FormaDeCorte>;
};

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
};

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

export const ESTILOS_RECORRIDO = ["editorial", "sala", "acento"] as const;
export type EstiloRecorrido = (typeof ESTILOS_RECORRIDO)[number];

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
  patron: PatronDeLamina;
  pasos: Paso[];
};

export type Tablero = {
  schema: typeof TABLERO_SCHEMA;
  revision: number;
  identidad: Identidad;
  tema: Record<string, ValorDeTema>;
  /** Colores por lista de opciones: lista, código y color (ampliación, fila 20). */
  paletas: Record<string, Record<string, string>>;
  /** Rótulo corto de cada variable (ampliación, fila 4). */
  rotulos: Record<string, string>;
  /** Variables que el tablero no ofrece (ampliación, fila 4). */
  excluidas: string[];
  cortes: Cortes;
  minimo_casos: MinimoCasos;
  /** Regla de las cifras; ausente o `null` en el documento se lee `aviso` (sección 11 del contrato E3). */
  proteccion: Proteccion;
  /** Si cada opción muestra además sus casos (también en el tablero publicado). De partida, `false`. */
  mostrar_casos: boolean;
  agrupaciones: Record<string, Agrupacion[]>;
  territorio: Territorio | null;
  paginas: Pagina[];
  vistas: Vista[];
  recorridos: Recorrido[];
  /**
   * Escalas que el analista confirmó o descartó en Datos, por nombre de la lista de opciones (contrato E3,
   * sección 8). La app solo propone (`escala_detectada`); solo las confirmadas admiten promedio y extremos.
   */
  escalas: Escalas;
};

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
  /** Solo en la Ficha técnica (`medida: "ficha"`, E4): el estudio completo, sin filtros. */
  ficha?: FichaDelEstudio;
  /** Solo en los bloques de mapa (`mapa_cobertura`, `mapa_resultado`, contrato E6, 12.3): la cifra de cada área. */
  territorio?: TerritorioDelResultado;
};

/** Qué cifra ubica un mapa en cada área (contrato E6, 12.3). `null`: el mapa de resultado no tiene la opción elegida. */
export type CifraDelMapa = { tipo: "cobertura" } | { tipo: "codigo"; codigo: string } | { tipo: "promedio"; codigo: "promedio" } | null;

/** Estado de un área: el de su celda, `sin_casos` con base 0, o `null` si el mapa no tiene cifra elegida. */
export type EstadoDelArea = EstadoCelda | "sin_casos" | null;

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
};

export type TerritorioDelResultado = {
  variable: string;
  nivel: NivelTerritorio;
  cifra: CifraDelMapa;
  areas: AreaDelResultado[];
  sin_area: { codigo: string; etiqueta: string | null; ubigeo: string | null; motivo: string }[];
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
  ponderado: boolean;
  ponderacion: PonderacionDeLaFicha;
  /** Tipo declarado en la Ficha del estudio: territorial, aulas, telefonico o acreditacion. */
  tipo: string | null;
  campo: { inicio: string | null; fin: string | null } | null;
  universo: { nivel: string | null; etiqueta: string | null; poblacion: number | null } | null;
  minimo_casos: MinimoCasos;
  faltan: string[];
};

export type ParteDeResultado = {
  clave: string;
  resultado: Resultado;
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
};

// --- Fuente --------------------------------------------------------------------------

export type OpcionDeVariable = {
  codigo: string;
  etiqueta: string;
};

export type CategoriaDeCorte = {
  codigo: string;
  etiqueta: string | null;
  n: number;
  menos_del_minimo: boolean;
};

/** Sección del cuestionario de una pregunta, por su id (`GET /fuente`, etapa E1). */
export type SeccionDeFuente = { id: string; etiqueta: string };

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
  omitidos: OmitidoDelPaquete[];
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
};

export type CategoriasDeFiltro = {
  variable: string;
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
  };
  carpetas: string[];
  recursos: RecursoDelPaquete[];
  archivos: ArchivoDelPaquete[];
  peso_total_bytes: number;
};

/** Un archivo `datos/<pagina>/<estado>.json` del paquete. */
export type EstadoDelPaquete = {
  pagina: string;
  corte: Filtro[];
  resultados: ResultadosPorBloque;
};
