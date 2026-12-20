// El mazo «Resumen ejecutivo» (ADR 0135; maqueta graficos-sintesis, Mazo): a partir del estudio propone, en orden, las
// láminas de resumen que el registro ofrece. Cada propuesta reutiliza la tarjeta del selector «¿Qué quieres contar?»
// (TARJETAS_CONTAR y su `porDefecto`), así que una lámina insertada desde el mazo es la misma que se inserta desde el
// selector, con la franja (públicos, indicador y referencia) y la regla del mazo escritas encima.
//
// El título no se propone: lo escribe siempre el analista (ADR 0135 §9), y la lámina nace también sin antetítulo (D1 de
// la oleada M): la tarjeta dice qué públicos lee, pero nombrar la lámina es del analista. Nada viene elegido: el analista
// marca las que quiere, las ordena y recién entonces inserta. La tendencia entre mediciones no existe aquí.
// Aperturas internas entra con su aviso: le falta la pregunta que divide, que se elige en Datos de la lámina, igual que
// cuando se inserta desde el selector. Pura: el diálogo la usa y los tests la prueban sola.

import type { GraficadorRef, Slide, SlideType, VarInfo } from "../../../../api/graficos";
import type { ReglaPreguntas } from "../../../../api/graficosRegla";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { NOMBRE_BASE_UNICA } from "../../../carga/pestanas/bases/basesModel";
import { payloadPorDefecto, SLIDE_LABELS } from "../../store";
import { CORTE_EN_CADENA } from "../argsDatosGrafico";
import { nombrePublico } from "../gruposPadron/modeloPadron";
import { leerRegla, reglaEnCorto } from "../reglaPreguntas/modeloReglaPreguntas";
import { conGraficoDePartida, tarjetaContar, tarjetaDisponible, todasDeLasBases, type ClaseTarjeta, type TarjetaConGrafico } from "../selectores/intencionesContar";
import { graficoConPreset, ranuraDePreset, type ClavePreset, type EstudioDelSelector } from "../selectores/opcionesLamina";

type Args = Record<string, unknown>;

export type ClasePropuesta =
  | "cobertura" | "panorama" | "contraste" | "escala_umbral" | "escala_sin_info" | "aperturas" | "fortalezas" | "cierre";

export type PropuestaMazo = {
  /** Estable entre renders: «panorama», «fortalezas:docentes». Con él se recuerdan la elección, el orden y la regla. */
  id: string;
  clase: ClasePropuesta;
  /** La tarjeta del selector de la que sale. */
  tarjeta: ClavePreset | null;
  tipo: SlideType;
  nombre: string;
  claseTarjeta: ClaseTarjeta;
  /** Los públicos que lee la lámina, en el orden de la franja. */
  publicos: readonly string[];
  graficador: string | null;
  slot: string | null;
  /** Args del gráfico con la franja y la regla del mazo. */
  args: Args;
  /** La regla dicha en palabras, para cuando el conteo en vivo no aplica o todavía no llega. */
  reglaEnPalabras: string;
  /** Lo que le falta a la lámina para dibujarse; se inserta igual y lo pide en Datos. */
  falta: string | null;
};

/** El indicador que suman los puntos: códigos de la escala dominante y su nombre para el pie. */
export type IndicadorMazo = { id: string; etiqueta: string; rotulo: string; codigos: string[] };

export type EntradaMazo = {
  estudio: EstudioDelSelector;
  /** Las bases que entran, en el orden que el analista eligió en la franja (el de las filas del panorama). */
  publicos: readonly string[];
  graficadores: ReadonlySet<string>;
  laminas: ReadonlySet<string>;
  /** Tipos de lámina que el editor sabe insertar (con payload de partida). */
  tiposInsertables: ReadonlySet<SlideType>;
  /** ¿El graficador declara ese arg (y, si se da, ese valor entre sus opciones)? */
  admiteArg: (graficador: string, arg: string, valor?: string) => boolean;
  indicador: IndicadorMazo | null;
  /** Referencia en %: la línea del panorama y el umbral de la escala bajo la referencia. */
  referencia: number;
  /** Reglas editadas en el mazo, por id de propuesta. */
  reglas?: Readonly<Record<string, ReglaPreguntas>>;
};

export const REFERENCIA_POR_DEFECTO = 60;
export const N_CONTRASTE = 13;
export const N_SIN_INFO = 12;
/** El cierre con hallazgos (ADR 0135 §6): último paso del mazo cuando el registro lo trae. */
export const TIPO_CIERRE: SlideType = "p_slide_cierre_hallazgos";
export const ORIGEN_RESUMEN = "resumen";
export const FALTA_DIVIDE = "Falta elegir la pregunta que divide";

const TARJETA = {
  cobertura: "p_slide_1_grafico:cobertura",
  panorama: "p_slide_1_grafico:panorama",
  contraste: "p_slide_1_grafico:contraste",
  escala: "p_slide_1_grafico:escala",
  aperturas: "p_slide_1_grafico:aperturas",
  fortalezas: "p_slide_1_grafico:fortalezas",
  cierre: "p_slide_cierre_hallazgos:cierre",
} as const;

// ---------------------------------------------------------------------------
// Públicos en palabras
// ---------------------------------------------------------------------------

/** Un público dentro de una frase: sin guiones bajos, como está escrito. */
export function publicoEnFrase(base: string): string {
  // La base principal no tiene nombre de público: su identificador (`default`) no se muestra (P8, 2026-12-08).
  if (base === NOMBRE_BASE_UNICA) return "base principal";
  return base.replace(/[_-]+/g, " ").trim();
}

/** Un estudio de una sola base no tiene públicos que nombrar: "Default" se leía en la franja y en el subtítulo. */
export function soloLaBasePrincipal(bases: readonly string[]): boolean {
  return bases.length === 1 && bases[0] === NOMBRE_BASE_UNICA;
}

/** "de docentes y estudiantes" o, con la sola base principal, "del estudio". */
export function dePublicos(bases: readonly string[]): string {
  return soloLaBasePrincipal(bases) ? "del estudio" : `de ${unirPublicos(bases)}`;
}

/** «docentes», «docentes y estudiantes», «estudiantes, docentes y administrativos» (como están escritos). */
export function unirPublicos(bases: readonly string[]): string {
  if (soloLaBasePrincipal(bases)) return "";
  const nombres = bases.map(publicoEnFrase);
  if (nombres.length <= 1) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** La misma lista con la primera letra en mayúscula («Docentes y estudiantes»): la cabeza de la tarjeta. */
export function listaPublicos(bases: readonly string[]): string {
  return nombrePublico(unirPublicos(bases));
}

/** La base que leen las láminas de un solo público: la activa si entra, si no la primera. */
export function basePrincipal(publicos: readonly string[], baseActiva: string | null): string | null {
  return baseActiva && publicos.includes(baseActiva) ? baseActiva : publicos[0] ?? null;
}

/**
 * R13-6b (ADR 0139): la línea chica de la tarjeta, el tipo de lámina («Un gráfico»); el nombre grande es el gráfico que
 * va dentro. El cierre no lleva gráfico: su nombre ya es el tipo de lámina, y la línea chica lo dice.
 */
export function tipoLaminaDeTarjeta(p: Pick<PropuestaMazo, "tipo" | "claseTarjeta">): string {
  return p.claseTarjeta === "grafico" ? SLIDE_LABELS[p.tipo] : "Lámina sin gráfico";
}

/** El nombre accesible de una tarjeta: el de la lámina con sus públicos («Fortalezas y alertas, Docentes»). */
export function nombreAccesible(p: Pick<PropuestaMazo, "nombre" | "publicos">): string {
  const lista = listaPublicos(p.publicos);
  return lista ? `${p.nombre}, ${lista}` : p.nombre;
}

// ---------------------------------------------------------------------------
// La regla en palabras
// ---------------------------------------------------------------------------

/** La regla dicha en una línea, sin pedir nada al motor: «Las 13 de mayor diferencia, de docentes y estudiantes». */
export function reglaEnPalabras(regla: ReglaPreguntas | null, publicos: readonly string[]): string {
  const de = publicos.length && !soloLaBasePrincipal(publicos) ? `, ${dePublicos(publicos)}` : "";
  return `${regla ? reglaEnCorto(regla, publicos.length) : "Las preguntas declaradas"}${de}`;
}

// ---------------------------------------------------------------------------
// La escala del estudio y el indicador
// ---------------------------------------------------------------------------

/** Lo que no es una opción sustantiva de la escala (mismo criterio que el editor: top2boxSeleccion.ts). */
const NO_SUSTANTIVA = /^(sin inf|sin información|no sabe|no sé|no se\b|ns\/nr|ns\/no|no responde|no opina|no aplica|ninguno de los anteriores|no utilic|no us[eé]|no he usado)/i;

type Opcion = { name: string; label: string };

const sustantivas = (v: Pick<VarInfo, "choices">): Opcion[] =>
  (v.choices ?? []).filter((c) => (c.label ?? c.name ?? "").trim() !== "" && !NO_SUSTANTIVA.test((c.label ?? c.name).trim()));

/** ¿Pregunta de escala? `select_one` con al menos cuatro opciones sustantivas (ADR 0135 §5; el motor decide al final). */
export function esPreguntaDeEscala(v: Pick<VarInfo, "tipo" | "choices">): boolean {
  return v.tipo.startsWith("select_one") && sustantivas(v).length >= 4;
}

type Fuente = { name: string; variables: readonly VarInfo[] };

/** Cuántas preguntas de escala tiene cada público (estimación del editor; el conteo del motor manda). */
export function escalasPorPublico(fuentes: readonly Fuente[], publicos: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of publicos) out[b] = fuentes.find((f) => f.name === b)?.variables.filter(esPreguntaDeEscala).length ?? 0;
  return out;
}

/** La escala más repetida entre las preguntas de escala de los públicos: sus opciones sustantivas, en orden. */
export function escalaDominante(fuentes: readonly Fuente[], publicos: readonly string[]): Opcion[] {
  const cuenta = new Map<string, { n: number; opciones: Opcion[] }>();
  for (const f of fuentes) {
    if (!publicos.includes(f.name)) continue;
    for (const v of f.variables) {
      if (!esPreguntaDeEscala(v)) continue;
      const opciones = sustantivas(v);
      const firma = opciones.map((o) => `${o.name}=${o.label}`).join("|");
      const previo = cuenta.get(firma);
      cuenta.set(firma, { n: (previo?.n ?? 0) + 1, opciones });
    }
  }
  let mejor: { n: number; opciones: Opcion[] } | null = null;
  for (const c of cuenta.values()) if (!mejor || c.n > mejor.n) mejor = c;
  return mejor?.opciones ?? [];
}

const rotuloDe = (ops: readonly Opcion[]) => ops.map((o) => o.label || o.name).join(" + ");

/** Polo negativo de una escala, como `.PALETA_ESCALA_NEGATIVO` del motor (graficador_paleta.R). */
const POLO_NEGATIVO = /desacuerdo|insatisf|nada|malo|mala|nunca|improbable|ningun/;
const normal = (o: Opcion) => (o.label || o.name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** ¿La escala va de lo positivo a lo negativo? Solo si el último extremo nombra el polo negativo y el primero no. */
export function positivoPrimero(escala: readonly Opcion[]): boolean {
  if (escala.length < 2) return false;
  return !POLO_NEGATIVO.test(normal(escala[0])) && POLO_NEGATIVO.test(normal(escala[escala.length - 1]));
}

/**
 * Los indicadores que el estudio permite elegir, desde su escala dominante. El primero, Top Two Box (las dos últimas
 * opciones sustantivas), es el de partida; el rótulo nombra las respuestas para que se vea qué suma cada uno.
 */
export function indicadoresDelEstudio(escalaDeclarada: readonly Opcion[]): IndicadorMazo[] {
  if (escalaDeclarada.length < 4) return [];
  // Una escala escrita de lo positivo a lo negativo (1 = Muy satisfecho ... 5 = Muy insatisfecho) tiene sus mejores
  // opciones al principio; se lee al derecho para que el Top Two Box no sume la insatisfacción (prueba DCI, 2026-12-20).
  const escala = positivoPrimero(escalaDeclarada) ? [...escalaDeclarada].reverse() : escalaDeclarada;
  const ultimas = escala.slice(-2);
  const ultima = escala.slice(-1);
  const primeras = escala.slice(0, 2);
  return [
    { id: "top2box", etiqueta: "Top Two Box", rotulo: `${rotuloDe(ultimas)} (Top Two Box)`, codigos: ultimas.map((o) => o.name) },
    { id: "topbox", etiqueta: "Top Box", rotulo: `${rotuloDe(ultima)} (Top Box)`, codigos: ultima.map((o) => o.name) },
    { id: "bottom2box", etiqueta: "Bottom Two Box", rotulo: `${rotuloDe(primeras)} (Bottom Two Box)`, codigos: primeras.map((o) => o.name) },
  ];
}

// ---------------------------------------------------------------------------
// Las propuestas
// ---------------------------------------------------------------------------

function argsDeTarjeta(t: TarjetaConGrafico, estudio: EstudioDelSelector): Args {
  return { ...graficoConPreset(undefined, t.grafico, estudio).args };
}

function conIndicador(e: EntradaMazo, graficador: string, args: Args): Args {
  if (!e.indicador || !e.admiteArg(graficador, "corte")) return args;
  const out: Args = { ...args, corte: CORTE_EN_CADENA.has(graficador) ? e.indicador.codigos.join(",") : [...e.indicador.codigos] };
  if (e.admiteArg(graficador, "corte_etiqueta")) out.corte_etiqueta = e.indicador.etiqueta;
  return out;
}

function conRegla(e: EntradaMazo, id: string, args: Args): Args {
  const editada = e.reglas?.[id];
  return editada ? { ...args, regla: { ...editada } } : args;
}

type Borrador = Omit<PropuestaMazo, "reglaEnPalabras" | "graficador" | "slot" | "nombre" | "claseTarjeta" | "tipo" | "falta" | "publicos"> & {
  t: TarjetaConGrafico;
  nombre?: string;
  falta?: string | null;
  publicosRegla: readonly string[];
  palabras?: string;
};

function cerrar(e: EntradaMazo, b: Borrador): PropuestaMazo {
  const graficador = b.t.grafico.graficador;
  const args = conRegla(e, b.id, conIndicador(e, graficador, b.args));
  const regla = leerRegla(args.regla);
  return {
    id: b.id,
    clase: b.clase,
    tarjeta: b.tarjeta,
    tipo: b.t.tipo,
    nombre: b.nombre ?? b.t.nombre,
    claseTarjeta: b.t.clase,
    publicos: [...b.publicosRegla],
    graficador,
    slot: ranuraDePreset(b.t),
    args,
    reglaEnPalabras: b.palabras ?? reglaEnPalabras(regla ?? (graficador === "p_fortalezas" ? { tipo: "extremos", n: typeof args.n === "number" ? args.n : 5 } : null), b.publicosRegla),
    falta: b.falta ?? null,
  };
}

/** Las láminas que el mazo propone, en orden. Sin públicos, ninguna. */
export function proponerMazo(e: EntradaMazo): PropuestaMazo[] {
  const publicos = e.publicos.filter((b, i) => e.estudio.bases.includes(b) && e.publicos.indexOf(b) === i);
  if (!publicos.length) return [];
  const principal = basePrincipal(publicos, e.estudio.baseActiva) as string;
  const varios = publicos.length > 1;
  const estudio: EstudioDelSelector = { ...e.estudio, bases: publicos, baseActiva: principal };
  const disponible = (clave: string): TarjetaConGrafico | null => {
    const t = tarjetaContar(clave);
    return t && conGraficoDePartida(t) && tarjetaDisponible(t, e.graficadores, e.laminas) ? t : null;
  };
  const out: PropuestaMazo[] = [];

  const cobertura = disponible(TARJETA.cobertura);
  if (cobertura) {
    out.push(cerrar(e, {
      id: "cobertura", clase: "cobertura", tarjeta: cobertura.clave, t: cobertura,
      args: argsDeTarjeta(cobertura, estudio), publicosRegla: publicos,
      palabras: `Casos, padrón, cobertura y meta ${dePublicos(publicos)}`,
    }));
  }

  // El panorama compara públicos: con uno solo no tiene con qué (mapa de módulos, 2026-12-10).
  const panorama = varios ? disponible(TARJETA.panorama) : null;
  if (panorama) {
    const args = argsDeTarjeta(panorama, estudio);
    if (e.admiteArg(panorama.grafico.graficador, "referencia")) args.referencia = e.referencia;
    out.push(cerrar(e, { id: "panorama", clase: "panorama", tarjeta: panorama.clave, t: panorama, args, publicosRegla: publicos }));
  }

  // El contraste compara UN par (graficos_dumbbell_auto.R): los dos primeros públicos de la franja. Para cambiarlo se
  // reordena la franja o se elige en la tarjeta, «Públicos que se comparan».
  const contraste = disponible(TARJETA.contraste);
  if (contraste && varios) {
    const par = publicos.slice(0, 2);
    const args = argsDeTarjeta(contraste, { ...estudio, bases: par });
    args.bases = par;
    args.regla = { tipo: "mayor_diferencia", n: N_CONTRASTE };
    out.push(cerrar(e, {
      id: "contraste", clase: "contraste", tarjeta: contraste.clave, t: contraste, args, publicosRegla: par,
    }));
  }

  // Con varios públicos la escala es UNA lámina sobre todos (graficos_divergentes_publicos.R): `base$*` de cada público en
  // el orden de la franja, y el motor rotula cada fila con su público. Con uno, la del público.
  const escala = disponible(TARJETA.escala);
  if (escala) {
    const leen = varios ? publicos : [principal];
    const deEscala = (): Args => {
      const args = argsDeTarjeta(escala, estudio);
      if (e.admiteArg(escala.grafico.graficador, "vars")) args.vars = todasDeLasBases(leen);
      return args;
    };
    const args = deEscala();
    args.regla = { tipo: "bajo_umbral", umbral: e.referencia };
    out.push(cerrar(e, {
      id: "escala_umbral", clase: "escala_umbral", tarjeta: escala.clave, t: escala,
      nombre: `Escala bajo ${formatoConteo(e.referencia)}%`, args, publicosRegla: leen,
    }));
    const sinInfo = deEscala();
    sinInfo.regla = { tipo: "mayor_sin_info", n: N_SIN_INFO };
    if (e.admiteArg(escala.grafico.graficador, "orden", "sin_informacion")) sinInfo.orden = "sin_informacion";
    out.push(cerrar(e, {
      id: "escala_sin_info", clase: "escala_sin_info", tarjeta: escala.clave, t: escala,
      nombre: "Escala ordenada por Sin información", args: sinInfo, publicosRegla: leen,
    }));
  }

  const aperturas = disponible(TARJETA.aperturas);
  if (aperturas) {
    const args = argsDeTarjeta(aperturas, estudio);
    if (e.admiteArg(aperturas.grafico.graficador, "vars") && args.vars === undefined) args.vars = [`${principal}$*`];
    out.push(cerrar(e, {
      id: "aperturas", clase: "aperturas", tarjeta: aperturas.clave, t: aperturas, args, publicosRegla: [principal], falta: FALTA_DIVIDE,
    }));
  }

  const fortalezas = disponible(TARJETA.fortalezas);
  if (fortalezas) {
    for (const base of publicos) {
      out.push(cerrar(e, {
        id: `fortalezas:${base}`, clase: "fortalezas", tarjeta: fortalezas.clave, t: fortalezas,
        args: argsDeTarjeta(fortalezas, { ...estudio, bases: [base], baseActiva: base }),
        publicosRegla: [base],
      }));
    }
  }

  if (e.tiposInsertables.has(TIPO_CIERRE) && e.laminas.has(TIPO_CIERRE)) {
    out.push({
      id: "cierre", clase: "cierre", tarjeta: TARJETA.cierre, tipo: TIPO_CIERRE, nombre: "Cierre con hallazgos", claseTarjeta: "lamina",
      publicos, graficador: null, slot: null, args: {}, reglaEnPalabras: "Una cifra de cada lámina anterior", falta: null,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Insertar
// ---------------------------------------------------------------------------

/** La clave de `payload.meta` con el nombre de la propuesta. El motor no la imprime (conserva las claves que no lee). */
export const META_NOMBRE = "nombre";

/** Las láminas del mazo que nacen con su nombre como título (no tienen pregunta de la que tomarlo). */
const CON_TITULO_DE_PARTIDA: ReadonlySet<string> = new Set(["cobertura", "panorama"]);

/**
 * La lámina de una propuesta: payload de partida del tipo, su gráfico y el origen «resumen». Sin título ni antetítulo.
 * M2: el nombre de la propuesta («Escala bajo 60%») va en `meta.nombre`, para que el editor la nombre como el mazo y no
 * por el tipo de su gráfico («Escala con Sin información aparte»). No es un título: no sale en la lámina.
 * M8: con su público (`nombreAccesible`), para que las tres «Fortalezas y alertas» no se llamen igual en la Estructura
 * ni en «Elegir cifra» del cierre («Fortalezas y alertas, Docentes»).
 */
export function laminaDePropuesta(p: PropuestaMazo, id: string): Slide {
  const payload: Args = payloadPorDefecto(p.tipo);
  if (p.graficador && p.slot) {
    const g: GraficadorRef = { graficador: p.graficador, args: { ...p.args } };
    payload[p.slot] = g;
  }
  const meta = payload.meta && typeof payload.meta === "object" && !Array.isArray(payload.meta) ? (payload.meta as Args) : {};
  payload.meta = { ...meta, [META_NOMBRE]: nombreAccesible(p) };
  // Cobertura y Panorama no tienen pregunta de la que tomar un título: salen con su nombre en vez de "Sin título"; el
  // analista lo cambia (mapa de módulos, 2026-12-10). Las demás toman el de su pregunta.
  if (CON_TITULO_DE_PARTIDA.has(p.clase) && !(typeof payload.titulo === "string" && payload.titulo.trim())) payload.titulo = p.nombre;
  return { id, tipo: p.tipo, payload, origen: ORIGEN_RESUMEN };
}

/** Las elegidas, en el orden de las propuestas, como láminas nuevas. */
export function laminasDelMazo(
  propuestas: readonly PropuestaMazo[], elegidas: Readonly<Record<string, true>>, nuevoId: () => string,
): Slide[] {
  return propuestas.filter((p) => elegidas[p.id]).map((p) => laminaDePropuesta(p, nuevoId()));
}

/** Cuántas de las propuestas están elegidas (una elección de una propuesta que ya no está no cuenta). */
export function contarElegidas(propuestas: readonly PropuestaMazo[], elegidas: Readonly<Record<string, true>>): number {
  return propuestas.filter((p) => elegidas[p.id]).length;
}

/** Las propuestas en el orden que el analista dejó; las que el orden no nombra (un público nuevo), detrás en su lugar. */
export function ordenarPropuestas(propuestas: readonly PropuestaMazo[], orden: readonly string[] | null): PropuestaMazo[] {
  if (!orden?.length) return [...propuestas];
  const pos = new Map(orden.map((id, i) => [id, i]));
  const nombradas = propuestas.filter((p) => pos.has(p.id)).sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0));
  return [...nombradas, ...propuestas.filter((p) => !pos.has(p.id))];
}

/** «4 de 10 elegidas», «1 de 10 elegida», «Ninguna de 10 elegida». */
/**
 * Lo que marca «Elegir todas»: las propuestas que se dibujan solas. Una que pide un dato (Aperturas internas, sin la
 * pregunta que divide) entraba al informe con error y bloqueaba exportar (hallazgo del flujo entre módulos, 09-12):
 * se elige a mano, sabiendo que después hay que completarla en Datos.
 */
export function idsParaElegirTodas(propuestas: readonly Pick<PropuestaMazo, "id" | "falta">[]): string[] {
  return propuestas.filter((p) => !p.falta).map((p) => p.id);
}

export function textoElegidas(n: number, total: number): string {
  if (n === 0) return `Ninguna de ${formatoConteo(total)} elegida`;
  return `${formatoConteo(n)} de ${formatoConteo(total)} ${n === 1 ? "elegida" : "elegidas"}`;
}

/** El aviso al insertar: «Se insertaron 8 láminas», «Se insertó 1 lámina». */
export function mensajeInsertadas(n: number): string {
  return n === 1 ? "Se insertó 1 lámina" : `Se insertaron ${formatoConteo(n)} láminas`;
}

/** Láminas de apertura que abren el informe (portada, objetivo, ficha técnica, índice). */
const APERTURA_DEL_INFORME: ReadonlySet<string> = new Set(["p_slide_portada", "p_slide_objetivo_icono", "p_slide_tabla_tecnica", "p_slide_indice"]);

/**
 * El plan con las nuevas detrás de la lámina `posicion` (1-based); sin posición, al final. Una posición dentro de las
 * láminas de apertura del comienzo (entre la portada y el índice) se corre al final de ellas: el resumen va después del
 * índice y la Apertura no queda partida en dos (mapa de módulos, 2026-12-10).
 */
export function insertarTras(slides: readonly Slide[], nuevas: readonly Slide[], posicion: number | null): Slide[] {
  let i = posicion === null ? slides.length : Math.max(0, Math.min(slides.length, Math.floor(posicion)));
  let finApertura = 0;
  while (finApertura < slides.length && APERTURA_DEL_INFORME.has(slides[finApertura].tipo)) finApertura += 1;
  if (i > 0 && i < finApertura) i = finApertura;
  return [...slides.slice(0, i), ...nuevas, ...slides.slice(i)];
}

/** «Insertar 8 láminas», «Insertar 1 lámina»; sin ninguna elegida, «Insertar láminas» (el botón queda deshabilitado). */
export function rotuloInsertar(n: number): string {
  if (n <= 0) return "Insertar láminas";
  return `Insertar ${formatoConteo(n)} ${n === 1 ? "lámina" : "láminas"}`;
}

/**
 * Todas las bases en el orden elegido: las de `orden` que siguen en el estudio y, detrás, las que el orden no nombra (una
 * base nueva). Sin orden, el del estudio.
 */
export function ordenPublicos(orden: readonly string[] | null, todas: readonly string[]): string[] {
  if (!orden) return [...todas];
  const vistas = orden.filter((b, i) => todas.includes(b) && orden.indexOf(b) === i);
  return [...vistas, ...todas.filter((b) => !vistas.includes(b))];
}

/** El orden con `desde` en el lugar que ocupaba `hasta` (lo que hace un arrastre); los demás se corren. */
export function moverA(orden: readonly string[], desde: string, hasta: string): string[] {
  const i = orden.indexOf(desde);
  const j = orden.indexOf(hasta);
  if (i < 0 || j < 0 || i === j) return [...orden];
  const out = [...orden];
  out.splice(i, 1);
  out.splice(j, 0, desde);
  return out;
}

/** Los públicos al encender o apagar uno, en el orden de `todas` (el elegido); el último no se apaga. */
export function alternarPublico(actuales: readonly string[], base: string, todas: readonly string[]): string[] {
  const set = new Set(actuales);
  if (set.has(base)) {
    if (set.size === 1) return [...actuales];
    set.delete(base);
  } else set.add(base);
  return todas.filter((b) => set.has(b));
}
