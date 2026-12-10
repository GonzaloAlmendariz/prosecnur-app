// Estructura del informe como documento (F6.1; dirección F6 §4.1 «Estructura», principio 6).
//
// El plan es una lista plana de láminas. El analista lo piensa como documento: un bloque de apertura sin número, los
// capítulos que abren los separadores (`p_slide_seccion`), sus subcapítulos (`meta.nivel = "subcapitulo"`) y un cierre.
// Este módulo deriva ese árbol, la numeración (1, 1.1…) y el antetítulo que cada lámina hereda, sin tocar el plan.
// La dirección de una lámina es su id (`foco=<slide.id>[:gK]`), no su posición: ver `../focoLamina.ts`.

import { formatoConteo } from "../../../lib/formatoNumero";
import type { Slide, SlideType } from "../../../api/graficos";
import { SLIDE_GRAF_SLOTS, SLIDE_LABELS } from "../store";
import { leerSlideMeta } from "../slideMeta";
import { parseVarRef, type VarWithSource } from "../useVariables";
import { ranurasDeMaqueta } from "./modeloMaqueta";
import { esRefIndicador } from "../refIndicador";
import { ROTULO_INDICADOR } from "./indicadoresComoVariables";
import { rolDeEstructura } from "./rolEstructura";

export type LaminaEnEstructura = {
  id: string;
  /** Posición 1-based en el plan (la que se ve y se anuncia; el `foco` nombra el id). */
  posicion: number;
  tipo: SlideType;
  /** Título visible: el que escribió el analista o, sin él, el nombre del tipo. */
  titulo: string;
  /** Nombre humano del tipo de lámina. */
  tipoLabel: string;
  /** Cuántas ranuras de gráfico tiene y cuántas están llenas. */
  ranuras: number;
  ranurasLlenas: number;
  /** Antetítulo que hereda del separador vigente (null si no hay o si es el separador). */
  antetituloHeredado: string | null;
  /** Subtítulo en la Estructura: la primera pregunta de sus gráficos y cuántas más (hallazgo 5); null sin preguntas. */
  subtitulo?: SubtituloLamina | null;
};

export type PreguntaDeLamina = { nombre: string; etiqueta: string | null };
export type SubtituloLamina = { texto: string; mas: number };
/** Las preguntas de una lámina (las da `preguntasDeLamina` con las variables del estudio). */
export type PreguntasDe = (slide: Slide) => readonly PreguntaDeLamina[];

export type NodoEstructura =
  | { clase: "bloque"; id: string; titulo: string; laminas: LaminaEnEstructura[] }
  | {
      clase: "capitulo";
      id: string;
      numero: string;
      titulo: string;
      /** El separador que abre el capítulo, también editable como lámina. */
      separador: LaminaEnEstructura;
      laminas: LaminaEnEstructura[];
      subcapitulos: SubcapituloEstructura[];
    };

export type SubcapituloEstructura = {
  id: string;
  numero: string;
  titulo: string;
  separador: LaminaEnEstructura;
  laminas: LaminaEnEstructura[];
};

export type EstructuraInforme = {
  nodos: NodoEstructura[];
  /** Todas las láminas en orden del plan. */
  laminas: LaminaEnEstructura[];
};

// Láminas metodológicas del capítulo «Cómo leer este informe» del recetario (Top Two Box p19, redondeo p20–21).
const COMO_LEER: ReadonlySet<SlideType> = new Set<SlideType>(["p_slide_top_two_box", "p_slide_redondeo"]);
// Láminas de apertura del recetario: detrás de «Cómo leer» no se vuelven parte de él (G15/U11: el índice quedaba dentro).
const APERTURA: ReadonlySet<SlideType> = new Set<SlideType>(["p_slide_portada", "p_slide_indice", "p_slide_objetivo_icono", "p_slide_tabla_tecnica"]);

const texto = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** El título que va a salir cuando la lámina de gráfico no tiene uno escrito (G15/U13: la tira y el visor decían «Un gráfico»). */
export type TituloDeLamina = (slide: Slide, tipoLabel: string) => string;

function aLamina(slide: Slide, posicion: number, antetitulo: string | null, tituloDe?: TituloDeLamina, preguntasDe?: PreguntasDe): LaminaEnEstructura {
  const payload = (slide.payload ?? {}) as Record<string, unknown>;
  const slots = SLIDE_GRAF_SLOTS[slide.tipo] ?? [];
  const llenas = slots.filter((s) => {
    const v = payload[s];
    return !!v && typeof v === "object" && typeof (v as { graficador?: unknown }).graficador === "string"
      && !!(v as { graficador: string }).graficador;
  }).length;
  const tipoLabel = SLIDE_LABELS[slide.tipo] ?? slide.tipo;
  const titulo = texto(payload.titulo) || (tituloDe && slots.length > 0 ? tituloDe(slide, tipoLabel) || "Sin título" : tipoLabel);
  return {
    id: slide.id,
    posicion,
    tipo: slide.tipo,
    titulo,
    tipoLabel,
    ranuras: slots.length,
    ranurasLlenas: llenas,
    antetituloHeredado: slide.tipo === "p_slide_seccion" ? null : antetitulo,
    subtitulo: preguntasDe && slots.length > 0 ? subtituloDeLamina(preguntasDe(slide), titulo) : null,
  };
}

/**
 * Las preguntas que dibujan los gráficos de la lámina, en orden y sin repetir, contadas como las cuenta la maqueta
 * (`ranurasDeMaqueta`): un tema o un bloque es una pregunta aunque junte variables equivalentes de varias bases.
 */
export function preguntasDeLamina(slide: Slide, variables: readonly VarWithSource[]): PreguntaDeLamina[] {
  const vistas = new Map<string, PreguntaDeLamina>();
  for (const r of ranurasDeMaqueta(slide, variables)) {
    if (!r.graficador) continue;
    r.preguntas.forEach((q, i) => {
      const etiqueta = q.titulo.trim();
      if (!etiqueta) return;
      const clave = comparable(etiqueta);
      if (vistas.has(clave)) return;
      // El nombre de la variable sólo se conoce de la primera pregunta del gráfico; las demás se nombran por su rótulo.
      // Un indicador no tiene nombre de columna: su id no se muestra, se dice que es un indicador.
      const nombre = i === 0 && r.variable
        ? (esRefIndicador(r.variable) ? ROTULO_INDICADOR : parseVarRef(r.variable).name || etiqueta)
        : etiqueta;
      vistas.set(clave, { nombre, etiqueta: etiqueta === nombre ? null : etiqueta });
    });
  }
  return [...vistas.values()];
}

/**
 * El subtítulo de la fila: la etiqueta de la primera pregunta, más cuántas preguntas más dibuja la lámina. Si el título
 * ya la dice (título tomado de la pregunta) no hay subtítulo: antes caía al nombre de la variable y la Estructura y la
 * tira mostraban el identificador ("tutoria", "satisf_general"; P9, 2026-12-08). Una pregunta sin etiqueta se nombra
 * por su variable, que es lo único que hay.
 */
export function subtituloDeLamina(preguntas: readonly PreguntaDeLamina[], titulo: string): SubtituloLamina | null {
  const primera = preguntas[0];
  if (!primera) return null;
  if (!primera.etiqueta) return { texto: primera.nombre, mas: preguntas.length - 1 };
  if (comparable(primera.etiqueta) === comparable(titulo)) {
    return preguntas.length > 1 ? { texto: `${formatoConteo(preguntas.length)} preguntas`, mas: 0 } : null;
  }
  return { texto: primera.etiqueta, mas: preguntas.length - 1 };
}

const esSubcapitulo = (slide: Slide) => leerSlideMeta(slide).nivel === "subcapitulo";

type Bloque = Extract<NodoEstructura, { clase: "bloque" }>;
type ClaseBloque = "apertura" | "como-leer" | "sin-capitulo" | "cierre";
const TITULO_BLOQUE: Record<ClaseBloque, string> = {
  apertura: "Apertura", "como-leer": "Cómo leer este informe", "sin-capitulo": "Sin capítulo", cierre: "Cierre",
};

/**
 * El árbol del informe a partir de las láminas del plan, en su orden.
 *
 * Invariante: cada nodo es un tramo CONTIGUO del plan y los nodos van en el orden del plan, así que recorrer los nodos
 * (separador, láminas, subcapítulos) da exactamente el orden del plan. Antes los bloques se armaban por tipo —una lámina
 * de apertura detrás de «Cómo leer» volvía a la fila Apertura— y el clasificador pintaba un orden que el plan no tenía
 * (QA de la Vista general, F1). Por eso una lámina se suma al nodo abierto: el capítulo (o subcapítulo) vigente, el
 * bloque «Cómo leer» o el «Cierre», que siguen abiertos hasta el próximo separador. Sólo antes de todo lo demás hay
 * Apertura; una lámina de cierre corta el capítulo vigente.
 */
export function construirEstructura(slides: readonly Slide[], tituloDe?: TituloDeLamina, preguntasDe?: PreguntasDe): EstructuraInforme {
  const nodos: NodoEstructura[] = [];
  const laminas: LaminaEnEstructura[] = [];
  let bloque: { clase: ClaseBloque; nodo: Bloque } | null = null;
  let capitulo: Extract<NodoEstructura, { clase: "capitulo" }> | null = null;
  let sub: SubcapituloEstructura | null = null;
  let nCap = 0;
  const vecesBloque: Record<ClaseBloque, number> = { apertura: 0, "como-leer": 0, "sin-capitulo": 0, cierre: 0 };
  let antetitulo: string | null = null;

  const abrirBloque = (clase: ClaseBloque): Bloque => {
    vecesBloque[clase] += 1;
    const n = vecesBloque[clase];
    const nodo: Bloque = { clase: "bloque", id: n === 1 ? `bloque-${clase}` : `bloque-${clase}-${n}`, titulo: TITULO_BLOQUE[clase], laminas: [] };
    nodos.push(nodo);
    bloque = { clase, nodo };
    capitulo = null;
    sub = null;
    return nodo;
  };
  const enBloque = (clase: ClaseBloque): Bloque => (bloque && bloque.clase === clase ? bloque.nodo : abrirBloque(clase));

  slides.forEach((slide, i) => {
    const posicion = i + 1;
    if (slide.tipo === "p_slide_seccion") {
      const t = texto((slide.payload as Record<string, unknown>)?.titulo);
      if (t) antetitulo = t;
      const lam = aLamina(slide, posicion, antetitulo, tituloDe, preguntasDe);
      laminas.push(lam);
      if (esSubcapitulo(slide) && capitulo) {
        const cap: Extract<NodoEstructura, { clase: "capitulo" }> = capitulo;
        sub = {
          id: `sub-${slide.id}`,
          numero: `${cap.numero}.${cap.subcapitulos.length + 1}`,
          titulo: lam.titulo,
          separador: lam,
          laminas: [],
        };
        cap.subcapitulos.push(sub);
        return;
      }
      nCap += 1;
      sub = null;
      bloque = null;
      capitulo = { clase: "capitulo", id: `cap-${slide.id}`, numero: String(nCap), titulo: lam.titulo, separador: lam, laminas: [], subcapitulos: [] };
      nodos.push(capitulo);
      return;
    }

    const lam = aLamina(slide, posicion, antetitulo, tituloDe, preguntasDe);
    laminas.push(lam);
    if (slide.tipo === "p_slide_cierre") {
      enBloque("cierre").laminas.push(lam);
      return;
    }
    const cap = capitulo as Extract<NodoEstructura, { clase: "capitulo" }> | null;
    if (cap) {
      const s = sub as SubcapituloEstructura | null;
      if (s) s.laminas.push(lam);
      else cap.laminas.push(lam);
      return;
    }
    const abierto = bloque as { clase: ClaseBloque; nodo: Bloque } | null;
    // Una lámina de gráficos detrás de «Cómo leer» y sin separador no es de «Cómo leer»: en el mazo de Arte y Diseño
    // (2026-10-13) las 17 láminas de resultados quedaban colgadas de ese bloque. Van a «Sin capítulo», contiguas.
    if (abierto && (abierto.clase === "como-leer" || abierto.clase === "sin-capitulo") && APERTURA.has(slide.tipo)) {
      enBloque("apertura").laminas.push(lam);
      return;
    }
    if (abierto && abierto.clase === "como-leer" && !COMO_LEER.has(slide.tipo) && (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).length > 0) {
      enBloque("sin-capitulo").laminas.push(lam);
      return;
    }
    // Un gráfico de resultados nunca es Apertura (D7, Arte 2026-10-13: «¿Cuál es su género?» antes del objetivo quedaba en
    // «Apertura»; y U11: la Apertura reabierta tras «Cómo leer» se tragaba los resultados). Sin capítulo va a «Sin capítulo».
    // Las láminas del resumen ejecutivo (las nombra el mazo al insertarlas) antes del primer capítulo son parte de la
    // Apertura, no resultados sueltos (mapa de módulos, 2026-12-10).
    if (leerSlideMeta(slide).nombre && (!abierto || abierto.clase === "apertura")) { enBloque("apertura").laminas.push(lam); return; }
    const esResultado = !APERTURA.has(slide.tipo) && !COMO_LEER.has(slide.tipo) && (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).length > 0;
    if (esResultado && (!abierto || abierto.clase === "apertura")) { enBloque("sin-capitulo").laminas.push(lam); return; }
    if (abierto && abierto.clase !== "apertura") { abierto.nodo.laminas.push(lam); return; }
    enBloque(COMO_LEER.has(slide.tipo) ? "como-leer" : "apertura").laminas.push(lam);
  });

  return { nodos, laminas };
}

/**
 * La segunda línea de la fila en la Estructura. Con ranuras vacías avisa cuántas tienen gráfico (dice algo que falta);
 * con preguntas, la primera y cuántas más (hallazgo 5: 41 de 43 filas de Arte decían "Un gráfico" y dos títulos iguales
 * no se distinguían); sin ellas, el tipo o, si el tipo ya es el título, su papel en el informe. `conTipo`: el texto no
 * nombra el tipo y el lector de pantalla lo oye aparte.
 */
export function detalleDeFila(lamina: LaminaEnEstructura): { texto: string; mas: number; conTipo: boolean } {
  if (lamina.ranuras > 0 && lamina.ranurasLlenas < lamina.ranuras) {
    return { texto: `${lamina.tipoLabel}, ${lamina.ranurasLlenas} de ${lamina.ranuras} con gráfico`, mas: 0, conTipo: false };
  }
  if (lamina.subtitulo) return { texto: lamina.subtitulo.texto, mas: lamina.subtitulo.mas, conTipo: true };
  if (lamina.ranuras === 0 && lamina.titulo === lamina.tipoLabel) return { texto: rolDeEstructura(lamina.tipo), mas: 0, conTipo: false };
  return { texto: lamina.tipoLabel, mas: 0, conTipo: false };
}

/** Cuántas láminas cuelgan de un nodo, contando el separador del capítulo y de sus subcapítulos. */
export function contarLaminas(nodo: NodoEstructura): number {
  if (nodo.clase === "bloque") return nodo.laminas.length;
  return 1 + nodo.laminas.length + nodo.subcapitulos.reduce((n, s) => n + 1 + s.laminas.length, 0);
}

/** Filtra la estructura por texto (título o tipo); un capítulo queda si él o alguna de sus láminas coincide. */
export function filtrarEstructura(estructura: EstructuraInforme, consulta: string): NodoEstructura[] {
  const q = normalizar(consulta);
  if (!q) return estructura.nodos;
  const coincide = (l: LaminaEnEstructura) => normalizar(`${l.titulo} ${l.tipoLabel} ${l.subtitulo?.texto ?? ""}`).includes(q);
  const salida: NodoEstructura[] = [];
  for (const nodo of estructura.nodos) {
    if (nodo.clase === "bloque") {
      const laminas = nodo.laminas.filter(coincide);
      if (laminas.length) salida.push({ ...nodo, laminas });
      continue;
    }
    const capCoincide = coincide(nodo.separador);
    const laminas = capCoincide ? nodo.laminas : nodo.laminas.filter(coincide);
    const subcapitulos = nodo.subcapitulos
      .map((s) => (capCoincide || coincide(s.separador) ? s : { ...s, laminas: s.laminas.filter(coincide) }))
      .filter((s) => capCoincide || coincide(s.separador) || s.laminas.length > 0);
    if (capCoincide || laminas.length || subcapitulos.length) salida.push({ ...nodo, laminas, subcapitulos });
  }
  return salida;
}

function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Para comparar un título con una pregunta: sin tildes, mayúsculas ni signos ("¿Cuál es su sexo?" = "CUAL ES SU SEXO"). */
function comparable(s: string): string {
  return normalizar(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
