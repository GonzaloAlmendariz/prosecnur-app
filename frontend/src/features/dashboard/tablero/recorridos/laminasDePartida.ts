/**
 * Láminas de partida y recorridos listos (prototipo aprobado, `laminas.js`:
 * `L.completar`, `L.titularDe`, `L.LISTOS`; capturas `22-v14-rec-listos`,
 * `22-v16-rec-listos`).
 *
 * - `completarPaso` elige, sin pisar lo que ya calza, el bloque que una maqueta
 *   necesita: el de la misma página si hay uno, si no el primero del tablero (X5: cada
 *   maqueta toma un bloque de su clase, nunca todas el mismo mapa).
 * - `titularDePartida` es el titular que se propone y luego se edita.
 * - `recorridosListos` propone recorridos armados con los bloques del tablero:
 *   Resumen ejecutivo, Resultados por sección (con su lámina de contenido), Territorio (solo si
 *   el tablero tiene un mapa), Hallazgos clave (la conclusión primero: los hallazgos se anuncian
 *   en una lámina y después se muestran uno por uno) e Informe al cliente (contexto, hallazgos y recomendaciones:
 *   el orden de un informe).
 *
 * Archivo puro: lo prueba `laminasDePartida.test.ts`.
 */

import { tituloCompletoDelBloque } from "../bloques/BloqueMarco";
import { rotuloDeItem } from "../bloques/FilaCifras";
import { bloquesParaFuente, buscarBloque, encaja, MAQUETAS_DE_LAMINA, type BloqueDelTablero, type FuenteDeMaqueta } from "../modelo/maquetas";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { esEnunciado, titularDeEnunciado } from "../modelo/rotulos";
import type { Bloque, Filtro, FuenteDelTablero, Maqueta, Paso, Recorrido, Tablero, TipoBloque, RotulosDeBase } from "../modelo/tipos";
import { rotulosDelBloque, territorioDePagina } from "../modelo/bases";
import { PUNTOS_A_LA_VISTA } from "../modelo/tiempoDeLectura";

/** Lo que el editor sabe de la base para proponer: las categorías de cada filtro, por código. */
export type DatosParaProponer = {
  /** Códigos de las categorías de un filtro declarado, con casos, en orden. */
  categorias: (variable: string) => readonly { codigo: string; etiqueta: string }[];
  /** Sección del cuestionario de una pregunta, para agrupar por sección. */
  seccion: (variable: string) => string | null;
  /** Enunciado de la pregunta en el instrumento: un titular nunca muestra el nombre de la columna. */
  enunciado?: (variable: string) => string | undefined;
};

export function datosDeLaFuente(fuente: FuenteDelTablero | null): DatosParaProponer {
  const porVariable = new Map((fuente?.variables ?? []).map((v) => [v.variable, v]));
  return {
    categorias: (variable) =>
      (porVariable.get(variable)?.categorias ?? [])
        .filter((c) => c.n > 0 && !c.menos_del_minimo)
        .map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? c.codigo })),
    seccion: (variable) => porVariable.get(variable)?.seccion_raiz?.etiqueta ?? null,
    enunciado: (variable) => porVariable.get(variable)?.etiqueta?.trim() || undefined,
  };
}

const categoriaDe = (datos: DatosParaProponer, f: Filtro) => datos.categorias(f.variable).find((c) => c.codigo === f.codigo)?.etiqueta ?? f.codigo;

/** Dos categorías del primer filtro declarado que tenga dos o más con casos, para comparar. */
export function dosCategorias(t: Pick<Tablero, "cortes">, datos: DatosParaProponer, bloque?: Bloque): [Filtro, Filtro] | null {
  const propias = new Set(bloque?.consulta?.variables ?? []);
  for (const variable of t.cortes.variables) {
    if (propias.has(variable)) continue;
    const cats = datos.categorias(variable);
    if (cats.length >= 2) return [{ variable, codigo: cats[0].codigo }, { variable, codigo: cats[1].codigo }];
  }
  return null;
}

/**
 * Orden de preferencia de los bloques que calzan con una fuente (menor primero): una Cifra
 * grande prefiere una proporción de una fila de cifras o de un hallazgo antes que el conteo de
 * casos, y un Hallazgo prefiere un bloque Hallazgo (que trae su frase) antes que una cifra.
 */
function preferencia(fuente: FuenteDeMaqueta, b: Bloque): number {
  if (fuente === "hallazgo") return b.tipo === "hallazgo" ? 0 : 1;
  if (fuente !== "cifra") return 0;
  if (b.tipo === "fila_cifras") return b.consulta?.items.some((it) => it.medida !== "conteo") ? 0 : 3;
  if (b.tipo === "hallazgo") return 1;
  if (b.tipo === "cifra") return b.consulta?.medida === "conteo" ? 4 : 2;
  return 2;
}

/**
 * Completa lo que la maqueta necesita. Una lámina cuya fuente ya calza no cambia; una
 * comparación sin lados arranca con dos categorías del primer filtro, o con dos bloques
 * si el tablero no declara filtros.
 */
export function completarPaso(t: Pick<Tablero, "paginas" | "cortes">, paso: Paso, datos: DatosParaProponer): Paso {
  const entrada = MAQUETAS_DE_LAMINA[paso.maqueta];
  let p = paso;
  const actual = buscarBloque(t, p.foco);
  if (entrada.fuente && !(actual && encaja(entrada.fuente, actual.bloque))) {
    const fuente = entrada.fuente;
    const opciones = bloquesParaFuente(t, fuente);
    const lista = [...opciones].sort((a, b) => preferencia(fuente, a.bloque) - preferencia(fuente, b.bloque));
    const elegido = lista.find((x) => x.pagina.id === p.pagina) ?? lista[0];
    p = elegido ? { ...p, foco: elegido.bloque.id, pagina: elegido.pagina.id, item: null } : { ...p, foco: null };
  }
  if (!entrada.fuente) p = { ...p, foco: p.maqueta === "separador" ? p.foco : null, foco_b: null, item: null };
  const x = buscarBloque(t, p.foco);
  if (x) p = { ...p, pagina: x.pagina.id };
  if (p.maqueta === "cifra" && x?.bloque.tipo === "fila_cifras") {
    const items = x.bloque.consulta?.items ?? [];
    if (!items.some((it) => it.id === p.item)) p = { ...p, item: (items.find((it) => it.medida !== "conteo") ?? items[0])?.id ?? null };
  } else if (p.item !== null) {
    p = { ...p, item: null };
  }
  if (p.maqueta === "comparacion" && x) {
    if (!p.comparar) p = { ...p, comparar: "filtros" };
    if (p.comparar === "filtros" && !p.filtro_a.length && !p.filtro_b.length) {
      const dos = dosCategorias(t, datos, x.bloque);
      if (dos) p = { ...p, filtro_a: [dos[0]], filtro_b: [dos[1]], filtro: p.filtro.filter((f) => f.variable !== dos[0].variable) };
      else p = { ...p, comparar: "graficos" };
    }
    if (p.comparar === "graficos" && !(p.foco_b && buscarBloque(t, p.foco_b))) {
      const otro = bloquesParaFuente(t, "grafico").find((y) => y.bloque.id !== x.bloque.id);
      p = { ...p, foco_b: otro?.bloque.id ?? null };
    }
  }
  if (!p.pagina && t.paginas[0]) p = { ...p, pagina: t.paginas[0].id };
  return p;
}

/**
 * Nombre corto de un bloque para un titular: su título si es un rótulo; si el título es el
 * enunciado de la pregunta (lo que pone la plantilla), el rótulo corto de una pregunta sola o,
 * en un bloque de varias preguntas, el nombre de su página. Un titular no copia la consigna
 * entera del cuestionario.
 */
export function tituloCortoDelBloque(x: BloqueDelTablero, rotulos: RotulosDeBase): string {
  const { titulo } = tituloCompletoDelBloque(x.bloque, rotulos);
  if (!esEnunciado(titulo)) return titulo;
  const variables = x.bloque.consulta?.variables ?? [];
  if (variables.length === 1) return rotulos[variables[0]] ?? titularDeEnunciado(titulo);
  return x.pagina.nombre.trim() || titularDeEnunciado(titulo);
}

/** Titular que se propone para la lámina; el analista lo edita. */
export function titularDePartida(t: Tablero, paso: Paso, datos: DatosParaProponer): string {
  const x = buscarBloque(t, paso.foco);
  const rotulos = x ? rotulosDelBloque(t, x.pagina, x.bloque) : {};
  const titulo = x ? tituloCortoDelBloque(x, rotulos) : "";
  const cats = paso.filtro.map((f) => categoriaDe(datos, f));
  switch (paso.maqueta) {
    case "portada":
      return t.identidad.titulo;
    case "separador":
      return x?.pagina.nombre ?? t.paginas.find((pg) => pg.id === paso.pagina)?.nombre ?? "Sección";
    case "cierre":
      return "Ficha técnica";
    case "metodologia":
      return "Metodología";
    case "texto":
    case "imagen":
      return "";
    case "cita":
      return x?.pagina.nombre ?? "";
    case "cifra": {
      // La cifra de una fila de cifras se titula con su propio rótulo, no con el de la fila.
      const item = x?.bloque.tipo === "fila_cifras" ? x.bloque.consulta?.items.find((it) => it.id === paso.item) : undefined;
      const rotulo = x && item ? rotuloDeItem(x.bloque, item, null, rotulos, datos.enunciado) : titulo;
      // Ni la consigna entera ni el nombre de la columna: el rótulo corto, o el título del bloque.
      const base = item && item.variables.includes(rotulo) ? titulo : esEnunciado(rotulo) ? titularDeEnunciado(rotulo) : rotulo;
      return x ? `${base}${cats.length ? `: ${cats.join(" y ")}` : ""}` : "";
    }
    case "comparacion": {
      if (!x) return "";
      if (paso.comparar === "graficos") return titulo;
      const a = paso.filtro_a[0];
      const b = paso.filtro_b[0];
      if (a && b) return `${titulo}: ${categoriaDe(datos, a)} y ${categoriaDe(datos, b)}`;
      if (b) return `${titulo}: ${categoriaDe(datos, b)} frente al total`;
      return titulo;
    }
    default:
      return x ? `${titulo}${cats.length ? `: ${cats.join(" y ")}` : ""}` : "";
  }
}

const APERTURA_Y_TEXTO: ReadonlySet<Maqueta> = new Set(["portada", "separador", "cierre", "texto", "imagen", "metodologia"]);

/**
 * Lo que una lámina de Texto propone al nacer (prototipo, `puntosDe`): el nombre del recorrido
 * como titular y, como puntos, los titulares de las láminas que la siguen. Una lámina de texto
 * vacía no se ve en la galería ni dice nada al presentar.
 */
export function textoDePartida(recorrido: Pick<Recorrido, "nombre" | "pasos">, despuesDe: string | null): Pick<Paso, "titular" | "puntos"> {
  const i = despuesDe ? recorrido.pasos.findIndex((p) => p.id === despuesDe) : -1;
  const puntos = recorrido.pasos
    .slice(i + 1)
    .filter((p) => !APERTURA_Y_TEXTO.has(p.maqueta) && p.titular.trim())
    .slice(0, 3)
    .map((p) => p.titular.trim());
  return { titular: recorrido.nombre.trim(), puntos };
}

/** Una lámina nueva de la maqueta, completa y con su titular de partida. */
export function laminaDePartida(
  t: Tablero,
  maqueta: Maqueta,
  datos: DatosParaProponer,
  base: Partial<Omit<Paso, "id" | "maqueta">> = {},
  id = "",
): Paso {
  const completo = completarPaso(t, pasoNuevo(id, maqueta, { pagina: t.paginas[0]?.id ?? null, ...base }), datos);
  return completo.titular ? completo : { ...completo, titular: titularDePartida(t, completo, datos) };
}

// --- Recorridos listos ------------------------------------------------------------------

export type ClaveDeListo = "resumen" | "secciones" | "territorio" | "hallazgos" | "contexto";

export type RecorridoListo = {
  clave: ClaveDeListo;
  nombre: string;
  pasos: Paso[];
};

const GRAFICOS_SIMPLES: ReadonlySet<TipoBloque> = new Set(["barras", "multiple", "ranking", "dona"]);
const esMapa = (b: Bloque) => b.tipo === "mapa_cobertura" || b.tipo === "mapa_resultado" || b.tipo === "areas";

/** Ids de partida para los pasos de un recorrido listo; `crearRecorrido` les da ids definitivos. */
const conIds = (pasos: Paso[], clave: string) => pasos.map((p, i) => ({ ...p, id: `${clave}-${i + 1}` }));

/** Un titular repetido en el recorrido se distingue con el tipo de bloque (prototipo, `sinRepetir`). */
function sinRepetir(t: Pick<Tablero, "paginas">, pasos: Paso[]): Paso[] {
  const vistos = new Set<string>();
  return pasos.map((p) => {
    if (p.maqueta === "separador" || p.maqueta === "portada" || p.maqueta === "cierre" || p.maqueta === "cita") return p;
    if (!vistos.has(p.titular)) {
      vistos.add(p.titular);
      return p;
    }
    const x = buscarBloque(t, p.foco);
    const nombre = x ? NOMBRE_DE_TIPO[x.bloque.tipo] : null;
    const titular = nombre ? `${p.titular}, ${nombre}` : p.titular;
    vistos.add(titular);
    return { ...p, titular };
  });
}

const NOMBRE_DE_TIPO: Partial<Record<TipoBloque, string>> = {
  barras: "barras",
  multiple: "opción múltiple",
  ranking: "ranking",
  dona: "dona",
  escala: "escala",
  cruce: "cruce",
  mapa_calor: "mapa de calor",
  radar: "radar",
  lineas: "líneas",
  dispersion: "dispersión",
  tabla: "tabla",
};

export function recorridosListos(t: Tablero, datos: DatosParaProponer): RecorridoListo[] {
  if (!t.paginas.length) return [];
  const todos: BloqueDelTablero[] = t.paginas.flatMap((pagina) => pagina.bloques.map((bloque) => ({ pagina, bloque })));
  const primero = (fn: (b: Bloque) => boolean) => todos.find((x) => fn(x.bloque)) ?? null;
  const lamina = (maqueta: Maqueta, x: BloqueDelTablero | null, base: Partial<Omit<Paso, "id" | "maqueta">> = {}) =>
    laminaDePartida(t, maqueta, datos, { ...(x ? { pagina: x.pagina.id, foco: x.bloque.id } : {}), ...base });
  const grafico = (b: Bloque) => encaja("grafico", b);
  const listos: RecorridoListo[] = [];

  // Resumen ejecutivo: portada, cifras clave, la cifra principal de otro bloque, un gráfico, su comparación, el territorio o un
  // segundo gráfico, el hallazgo y el cierre.
  {
    const pasos: Paso[] = [lamina("portada", null)];
    const cifras = primero((b) => b.tipo === "fila_cifras" && (b.consulta?.items.length ?? 0) >= 2);
    const hallazgo = primero((b) => b.tipo === "hallazgo");
    const principal = primero((b) => b.tipo === "escala") ?? primero(grafico);
    const segundo = primero((b) => grafico(b) && GRAFICOS_SIMPLES.has(b.tipo) && b.id !== principal?.bloque.id);
    const mapa = primero(esMapa);
    // La cifra grande sale de otro bloque que la fila de cifras (y que el hallazgo de la cita y el gráfico principal): con el mismo
    // bloque, la escena 3 repetiría la fila de la escena 2. Sin otro bloque con cifra, no va.
    const cifraSola = cifras
      ? primero((b) => ![cifras.bloque.id, hallazgo?.bloque.id, principal?.bloque.id].includes(b.id) && encaja("cifra", b) && !(b.tipo === "cifra" && b.consulta?.medida === "conteo") && b.tipo !== "fila_cifras")
      : null;
    if (cifras) pasos.push(lamina("tres-cifras", cifras));
    if (cifraSola) pasos.push(lamina("cifra", cifraSola));
    if (principal) {
      pasos.push(lamina("grafico", principal));
      if (dosCategorias(t, datos, principal.bloque)) pasos.push(lamina("comparacion", principal, { comparar: "filtros" }));
    }
    if (mapa) pasos.push(lamina("mapa", mapa));
    else if (segundo) pasos.push(lamina("grafico-texto", segundo));
    if (hallazgo) pasos.push(lamina("cita", hallazgo));
    pasos.push(lamina("cierre", null));
    listos.push({ clave: "resumen", nombre: "Resumen ejecutivo", pasos: conIds(sinRepetir(t, pasos), "resumen") });
  }

  // Resultados por sección: un separador por sección del cuestionario (o página) y sus primeros dos gráficos.
  {
    const pasos: Paso[] = [lamina("portada", null)];
    const grupos = new Map<string, BloqueDelTablero[]>();
    for (const x of todos) {
      if (!grafico(x.bloque)) continue;
      const v = x.bloque.consulta?.variables[0];
      const seccion = (v ? datos.seccion(v) : null) ?? x.pagina.nombre;
      const g = grupos.get(seccion) ?? [];
      if (!g.some((y) => y.bloque.tipo === x.bloque.tipo && JSON.stringify(y.bloque.consulta?.variables) === JSON.stringify(x.bloque.consulta?.variables))) g.push(x);
      grupos.set(seccion, g);
    }
    let n = 0;
    for (const [seccion, g] of grupos) {
      if (n > 10) break;
      pasos.push(lamina("separador", g[0], { titular: seccion }));
      n += 1;
      g.slice(0, 2).forEach((x, i) => {
        const unaPregunta = (x.bloque.consulta?.variables.length ?? 0) === 1;
        pasos.push(lamina(i % 2 === 1 && unaPregunta ? "grafico-texto" : "grafico", x));
        n += 1;
      });
    }
    // Con tres secciones o más, el contenido después de la portada dice qué viene. Una lámina de texto muestra tres
    // puntos (`vista/maquetas/Texto.tsx`): con más secciones, el contenido sigue en otra lámina con el mismo titular.
    if (grupos.size >= 3) {
      const secciones = [...grupos.keys()];
      const contenido: Paso[] = [];
      for (let i = 0; i < secciones.length; i += PUNTOS_A_LA_VISTA) contenido.push(lamina("texto", null, { titular: "Contenido", puntos: secciones.slice(i, i + PUNTOS_A_LA_VISTA) }));
      pasos.splice(1, 0, ...contenido);
    }
    pasos.push(lamina("cierre", null));
    if (grupos.size) listos.push({ clave: "secciones", nombre: "Resultados por sección", pasos: conIds(sinRepetir(t, pasos), "secciones") });
  }

  // Territorio: cada mapa del tablero, el mapa de calor por área y una escala comparada entre dos áreas.
  {
    const mapas = todos.filter((x) => esMapa(x.bloque));
    // El territorio del primer mapa: el de la base de su página.
    const territorio = mapas.length ? territorioDePagina(t, mapas[0].pagina) : null;
    if (mapas.length && territorio) {
      const pasos: Paso[] = [lamina("portada", null)];
      for (const x of mapas) pasos.push(lamina("mapa", x));
      const variable = territorio.variable;
      const calor = primero((b) => b.tipo === "mapa_calor" && b.consulta?.cruce === variable);
      if (calor) pasos.push(lamina("grafico", calor));
      const escala = primero((b) => b.tipo === "escala");
      const areas = datos.categorias(variable);
      if (escala && areas.length >= 2 && t.cortes.variables.includes(variable)) {
        pasos.push(lamina("comparacion", escala, { comparar: "filtros", filtro_a: [{ variable, codigo: areas[0].codigo }], filtro_b: [{ variable, codigo: areas[1].codigo }] }));
      }
      pasos.push(lamina("cierre", null));
      listos.push({ clave: "territorio", nombre: "Territorio", pasos: conIds(sinRepetir(t, pasos), "territorio") });
    }
  }

  // Hallazgos clave: la conclusión primero. Una lámina anuncia tres hallazgos (sus titulares; la lámina de texto muestra
  // tres puntos) y después cada uno se muestra en su escena, de lo más contundente (un hallazgo o una cifra) al gráfico; cierra con la metodología.
  {
    const usados = new Set<string>();
    const tomar = (fn: (b: Bloque) => boolean) => {
      const x = todos.find((y) => !usados.has(y.bloque.id) && fn(y.bloque)) ?? null;
      if (x) usados.add(x.bloque.id);
      return x;
    };
    const escenas: Paso[] = [];
    // Primero lo que el analista ya marcó como hallazgo o como cifra destacada, en grande; un gráfico de barras no se
    // reduce a una cifra (su titular sería el de una pregunta, no el de un resultado).
    for (const x of [tomar((b) => b.tipo === "hallazgo" && encaja("cifra", b)), tomar((b) => b.tipo === "cifra" && b.consulta?.medida !== "conteo")]) {
      if (x) escenas.push(lamina("cifra", x));
    }
    // Una pregunta que el tablero usa como filtro (sexo, turno, zona) describe la muestra: no es un hallazgo.
    const deFiltro = (b: Bloque) => {
      const v = b.consulta?.variables ?? [];
      return v.length > 0 && v.every((x) => t.cortes.variables.includes(x));
    };
    const simple = (b: Bloque) => grafico(b) && GRAFICOS_SIMPLES.has(b.tipo) && !deFiltro(b);
    for (const x of [tomar((b) => b.tipo === "escala"), tomar(simple), tomar(simple)]) {
      if (x && escenas.length < 3) escenas.push(lamina("grafico", x));
    }
    if (escenas.length >= 2) {
      const anuncio = lamina("texto", null, { titular: "Hallazgos clave", puntos: escenas.map((p) => p.titular.trim()).filter(Boolean) });
      const pasos = [lamina("portada", null), anuncio, ...escenas, lamina("metodologia", null), lamina("cierre", null)];
      listos.push({ clave: "hallazgos", nombre: "Hallazgos clave", pasos: conIds(sinRepetir(t, pasos), "hallazgos") });
    }
  }

  // Informe al cliente: contexto, hallazgos y recomendaciones, el orden de un informe. El contexto dice quién respondió (las cifras
  // clave), los hallazgos muestran los gráficos y una comparación, y las recomendaciones quedan en una lámina de texto que
  // el analista escribe: la app no las propone.
  {
    const cifras = primero((b) => b.tipo === "fila_cifras" && (b.consulta?.items.length ?? 0) >= 2);
    const graficos = todos.filter((x) => grafico(x.bloque)).slice(0, 3);
    if (graficos.length) {
      const pasos: Paso[] = [lamina("portada", null), lamina("separador", null, { titular: "Contexto" })];
      if (cifras) pasos.push(lamina("tres-cifras", cifras));
      pasos.push(lamina("metodologia", null), lamina("separador", null, { titular: "Hallazgos" }));
      graficos.forEach((x, i) => pasos.push(lamina(i === 1 ? "grafico-texto" : "grafico", x)));
      if (dosCategorias(t, datos, graficos[0].bloque)) pasos.push(lamina("comparacion", graficos[0], { comparar: "filtros" }));
      pasos.push(lamina("texto", null, { titular: "Recomendaciones" }), lamina("cierre", null));
      listos.push({ clave: "contexto", nombre: "Informe al cliente", pasos: conIds(sinRepetir(t, pasos), "contexto") });
    }
  }
  return listos;
}
