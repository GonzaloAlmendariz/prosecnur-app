/**
 * Origen de resultados del visor publicado: los archivos del paquete
 * (ADR 0151 §10; `api/R/dashboard_tablero_paquete.R`).
 *
 *   tablero.json                 el documento
 *   indice.json                  lista de archivos y resumen
 *   datos/<pagina>/todos.json    sin filtro
 *   datos/<pagina>/<v>=<c>.json  un filtro; <v1>=<c1>+<v2>=<c2>.json, dos
 *   datos/_recorridos/<recorrido>/<estado>.json   gráficos propios de un recorrido, mismos estados
 *   datos/_recorridos/<recorrido>/escena~<escena>.json   "comparar por" de una escena
 *   datos/_recorridos/<recorrido>/diferencias~<escena>.json   tarjeta de diferencias de una escena
 *
 * Los nombres se escriben como en R (`.tablero_paquete_segmento`): letras,
 * dígitos, "_" y "-" tal cual; cualquier otro byte UTF-8 como "~" y su código
 * hexadecimal. Cada bloque pide el estado que le corresponde según
 * `modelo/corteDeBloque.ts`: el que no responde a los filtros lee `todos.json`.
 *
 * Abierto desde un servidor, el visor lee los `.json` con `fetch`. Abierto
 * desde el disco el navegador no lo deja: entonces intenta el `.js` hermano,
 * que deja el dato en `window.__TABLERO_DATOS[ruta]` (fila 32 del plan; R lo
 * escribe desde la etapa E8).
 *
 * El archivo HTML único (enmienda del ADR 0151, 2026-11-24) trae cada `.json`
 * en un bloque `<script type="application/json" data-ruta="...">` y cada imagen
 * en un bloque `data-recurso` con su data URI. Si el documento trae bloques, el
 * visor lee solo de ellos, con cualquier protocolo: ni `fetch` ni `<script src>`.
 *
 * No importa `src/api`, `src/lib` ni `src/components` (contrato `visorSinApp`).
 */

import { normalizarGeo, type GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import type { CategoriaDeFiltro, FiltroDeLaBarra } from "../features/dashboard/tablero/vista/BarraFiltros";
import { baseDeLectura, basePredeterminada, capasDe, rotuloPropioDelFiltro } from "../features/dashboard/tablero/modelo/bases";
import type { BasesDeLaVista, FiltroActivo, ListaDePregunta, ListasDePreguntas } from "../features/dashboard/tablero/modelo/contratoVista";
import { CATALOGO } from "../features/dashboard/tablero/modelo/catalogo";
import { corteDelBloque } from "../features/dashboard/tablero/modelo/corteDeBloque";
import { agruparFiltro } from "../features/dashboard/tablero/modelo/filtroConVarias";
import { desenvolver, esNulo, normalizarEstadoDelPaquete, normalizarIndiceDelPaquete, normalizarResultado, normalizarTablero } from "../features/dashboard/tablero/modelo/normalizar";
import type { CategoriasDeComparar, ComparacionPublicada, OrigenDeEscenas, PropiosLeidos, ViaPublicada } from "../features/dashboard/tablero/escenas/useCargasDeOrigen";
import type { TarjetaDibujable } from "../features/dashboard/tablero/modelo/tarjetaDeDiferencias";
import { normalizarTarjetaPublicada } from "../features/dashboard/tablero/modelo/tarjetaGuardada";
import { esListaOrdinalSinPolos } from "../features/dashboard/tablero/modelo/paletas";
import type { Filtro, IndiceDelPaquete, Pagina, RecursoDelPaquete, Resultado, ResultadosPorBloque, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import { estudioDelIndice, type EstudioDelPaquete } from "./estudioDelPaquete";
import { esPaqueteAnteriorALaTanda8, soltarReferenciasAusentes } from "./recorridosDelVisor";

/** Lee un archivo del paquete por su ruta relativa y devuelve su JSON sin interpretar. */
export type LectorDeArchivos = (ruta: string, senal?: AbortSignal) => Promise<unknown>;

/** Error de un archivo que el paquete no trae. */
export class ArchivoAusente extends Error {
  constructor(readonly ruta: string) {
    super(`El paquete no trae el archivo ${ruta}.`);
    this.name = "ArchivoAusente";
  }
}

// --- Nombres de archivo ---------------------------------------------------------------

const SEGURO = /^[A-Za-z0-9_-]$/;

/** Segmento de nombre estable, igual que `.tablero_paquete_segmento` en R. */
export function segmento(x: string): string {
  const bytes = new TextEncoder().encode(x);
  let out = "";
  for (const b of bytes) {
    const ch = String.fromCharCode(b);
    out += b < 128 && SEGURO.test(ch) ? ch : `~${b.toString(16).toUpperCase().padStart(2, "0")}`;
  }
  return out;
}

/** Inversa de `segmento`. */
export function desdeSegmento(s: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === "~" && /^[0-9A-F]{2}$/.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(s.charCodeAt(i));
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/**
 * Archivo de un estado. El orden de los filtros es el de `cortes.variables`,
 * como los escribe R; un filtro fuera de esa lista va al final.
 */
export function rutaDeEstado(pagina: string, corte: readonly Filtro[], variables: readonly string[]): string {
  return rutaDeEstadoEn(`datos/${segmento(pagina)}`, corte, variables);
}

/** Archivo de un estado de los gráficos propios de un recorrido: `datos/_recorridos/<recorrido>/<estado>.json`. */
export function rutaDeEstadoDeRecorrido(recorrido: string, corte: readonly Filtro[], variables: readonly string[]): string {
  return rutaDeEstadoEn(`${CARPETA_DE_RECORRIDOS}/${segmento(recorrido)}`, corte, variables);
}

/** Comparaciones guardadas de una escena: `datos/_recorridos/<recorrido>/escena~<escena>.json`. */
export function rutaDeComparacionesDeEscena(recorrido: string, escena: string): string {
  return `${CARPETA_DE_RECORRIDOS}/${segmento(recorrido)}/escena~${segmento(escena)}.json`;
}

/** Tarjeta de diferencias de una escena: `datos/_recorridos/<recorrido>/diferencias~<escena>.json`. */
export function rutaDeDiferencias(recorrido: string, escena: string): string {
  return `${CARPETA_DE_RECORRIDOS}/${segmento(recorrido)}/diferencias~${segmento(escena)}.json`;
}

const CARPETA_DE_RECORRIDOS = "datos/_recorridos";

function rutaDeEstadoEn(carpeta: string, corte: readonly Filtro[], variables: readonly string[]): string {
  const orden = (v: string) => {
    const i = variables.indexOf(v);
    return i < 0 ? variables.length : i;
  };
  // Un filtro con varias opciones las junta con comas, ordenadas por su forma escrita (ASCII): "dep=07,15", como
  // `.tablero_paquete_nombre_estado` en R.
  const nombre = corte.length
    ? `${agruparFiltro(corte)
        .sort((a, b) => orden(a.variable) - orden(b.variable))
        .map((g) => `${segmento(g.variable)}=${[...new Set(g.codigos.map(segmento))].sort().join(",")}`)
        .join("+")}.json`
    : "todos.json";
  return `${carpeta}/${nombre}`;
}

/** Filtros de una ruta de datos de un solo filtro (`datos/p1/E2_sex=1.json`), o `null`. */
export function filtroDeRuta(ruta: string): { pagina: string; filtro: Filtro } | null {
  const m = /^datos\/([^/]+)\/([^/+=,]+)=([^/+=,]+)\.json$/.exec(ruta);
  if (!m) return null;
  return { pagina: desdeSegmento(m[1]), filtro: { variable: desdeSegmento(m[2]), codigo: desdeSegmento(m[3]) } };
}

// --- Lectores --------------------------------------------------------------------------

type ConDatos = { __TABLERO_DATOS?: Record<string, unknown> };

/**
 * Dirección de un archivo del paquete con cada segmento codificado: `datos/p1/E2_sex=1.json` se pide como
 * `E2_sex%3D1.json`. Es la forma que el servidor de Cloudflare toma por canónica; sin codificar responde primero
 * con una redirección. `~` no cambia. Los nombres del paquete siguen iguales.
 */
export function rutaCodificada(ruta: string): string {
  return ruta.split("/").map((parte) => encodeURIComponent(parte)).join("/");
}

/** Lector con `fetch`, para el paquete servido. Un 404 es un archivo ausente. */
export function lectorPorFetch(base: string): LectorDeArchivos {
  return async (ruta, senal) => {
    const r = await fetch(new URL(rutaCodificada(ruta), base), { signal: senal });
    if (r.status === 404) throw new ArchivoAusente(ruta);
    if (!r.ok) throw new Error(`El archivo ${ruta} respondió ${r.status}.`);
    return r.json();
  };
}

/** Lector por `<script>`, para el paquete abierto desde el disco: carga `<ruta>.js`. */
export function lectorPorScript(base: string, ventana: Window & ConDatos = window): LectorDeArchivos {
  return (ruta) =>
    new Promise((resolver, rechazar) => {
      const datos = (ventana.__TABLERO_DATOS ??= {});
      if (ruta in datos) return resolver(datos[ruta]);
      const s = ventana.document.createElement("script");
      s.src = new URL(ruta.replace(/\.json$/, ".js"), base).href;
      s.onload = () => (ruta in datos ? resolver(datos[ruta]) : rechazar(new ArchivoAusente(ruta)));
      s.onerror = () => rechazar(new ArchivoAusente(ruta));
      ventana.document.head.appendChild(s);
    });
}

const SELECTOR_DE_DATOS = 'script[type="application/json"][data-ruta]';
const SELECTOR_DE_RECURSOS = 'script[type="application/json"][data-recurso]';

/** ¿El documento es un archivo HTML único, con al menos un bloque de datos incrustado? */
export function tieneBloquesIncrustados(documento: Document): boolean {
  return documento.querySelector(SELECTOR_DE_DATOS) !== null;
}

/**
 * Lector del archivo HTML único: busca el bloque `data-ruta` de la ruta y devuelve `JSON.parse` de su texto. El motor
 * escribe todo `<` como la secuencia de escape unicode, que `JSON.parse` devuelve igual. Una ruta sin bloque es un
 * archivo ausente, como un 404 del paquete servido. Con dos bloques de la misma ruta vale el primero.
 */
export function lectorIncrustado(documento: Document): LectorDeArchivos {
  const bloques = new Map<string, HTMLScriptElement>();
  for (const s of documento.querySelectorAll<HTMLScriptElement>(SELECTOR_DE_DATOS)) {
    const ruta = s.dataset.ruta;
    if (ruta && !bloques.has(ruta)) bloques.set(ruta, s);
  }
  return async (ruta) => {
    const bloque = bloques.get(ruta);
    if (!bloque) throw new ArchivoAusente(ruta);
    return JSON.parse(bloque.textContent ?? "") as unknown;
  };
}

/**
 * Imágenes incrustadas del archivo HTML único: la ruta del recurso (`recursos/<id>.<ext>`) y su data URI. `null` si
 * el documento no es un archivo HTML único (carpeta, zip o servido), y entonces las imágenes van por su ruta.
 * Un bloque que no trae un data URI de imagen no cuenta.
 */
export function recursosIncrustados(documento: Document): Readonly<Record<string, string>> | null {
  if (!tieneBloquesIncrustados(documento)) return null;
  const out: Record<string, string> = {};
  for (const s of documento.querySelectorAll<HTMLScriptElement>(SELECTOR_DE_RECURSOS)) {
    const ruta = s.dataset.recurso;
    if (!ruta || ruta in out) continue;
    try {
      const uri: unknown = JSON.parse(s.textContent ?? "");
      if (typeof uri === "string" && /^data:image\/(?:png|jpeg);base64,/.test(uri)) out[ruta] = uri;
    } catch {
      // Un bloque ilegible no se dibuja: el logo o la imagen faltan, como si el paquete no la trajera.
    }
  }
  return out;
}

type ConRecursos = { __TABLERO_RECURSOS?: Record<string, unknown> };

const esImagen = (r: Pick<RecursoDelPaquete, "tipo" | "id" | "ext">) => !(r.tipo === "geo" || r.id === "geo" || r.ext === "json");

/**
 * Imágenes del paquete abierto desde el disco (carpeta o zip): cada `recursos/<id>.<png|jpg>` trae al lado su copia
 * `<archivo>.js`, que deja el data URI en `window.__TABLERO_RECURSOS[<archivo>]`. Con el data URI la imagen se puede
 * dibujar en "Imagen de la página", que con `file://` no lee los bytes de un archivo. Una imagen sin su copia (un
 * paquete anterior) queda con su ruta: se ve en pantalla aunque no salga en la imagen exportada.
 */
export async function recursosDelDisco(
  indice: IndiceDelPaquete | null,
  base: string,
  ventana: Window & ConRecursos = window,
): Promise<Readonly<Record<string, string>>> {
  const out: Record<string, string> = {};
  const imagenes = (indice?.recursos ?? []).filter(esImagen);
  await Promise.all(
    imagenes.map(
      (r) =>
        new Promise<void>((listo) => {
          const tabla = (ventana.__TABLERO_RECURSOS ??= {});
          const tomar = () => {
            const uri = tabla[r.archivo];
            out[r.archivo] = typeof uri === "string" && /^data:image\/(?:png|jpeg);base64,/.test(uri) ? uri : r.archivo;
            listo();
          };
          if (r.archivo in tabla) return tomar();
          const s = ventana.document.createElement("script");
          s.src = new URL(`${r.archivo}.js`, base).href;
          s.onload = tomar;
          s.onerror = tomar;
          ventana.document.head.appendChild(s);
        }),
    ),
  );
  return out;
}

/** ¿El visor se abrió desde el disco (sin servidor)? */
export function abiertoDesdeElDisco(base: string): boolean {
  return new URL(base).protocol === "file:";
}

/**
 * Lector del paquete. Con bloques incrustados (archivo HTML único), solo ellos. Si no, `fetch` si el visor está
 * servido; si el navegador lo bloquea (disco), `<script>`.
 */
export function lectorDelPaquete(base: string, ventana: Window & ConDatos = window): LectorDeArchivos {
  if (tieneBloquesIncrustados(ventana.document)) return lectorIncrustado(ventana.document);
  const porFetch = lectorPorFetch(base);
  const porScript = lectorPorScript(base, ventana);
  const desdeDisco = abiertoDesdeElDisco(base);
  return async (ruta, senal) => {
    if (desdeDisco) return porScript(ruta, senal);
    return porFetch(ruta, senal);
  };
}

// --- Geometría del territorio -------------------------------------------------------------

const RUTA_GEO = "recursos/geo.json";

/**
 * Contornos del mapa (`recursos/geo.json`, contrato E6, 12.4): el paquete los escribe si el tablero declara su
 * pregunta territorial y tiene un bloque de mapa. Sin el archivo (un paquete anterior o sin mapas) da `null`, y
 * el mapa lo dice en su marco; nunca se dibuja un mapa sin contornos.
 */
export async function geoDelPaquete(leer: LectorDeArchivos, senal?: AbortSignal, ruta = RUTA_GEO): Promise<GeoDelTablero | null> {
  try {
    return normalizarGeo(await leer(ruta, senal));
  } catch {
    return null;
  }
}

/** Ruta de los contornos según el índice (`recursos`, `tipo: "geo"`); sin índice o sin la entrada, la de siempre. */
export function rutaDeGeo(indice: IndiceDelPaquete | null, base: string | null = null): string {
  const deGeo = (indice?.recursos ?? []).filter((r) => r.tipo === "geo" || r.id === "geo" || r.id.startsWith("geo_"));
  // Con varias bases cada una trae sus contornos (`geo`, `geo_<código>`; contrato E3, 15.7): se elige por la base.
  const deLaBase = base ? deGeo.find((r) => r.base_datos === base) : undefined;
  return (deLaBase ?? deGeo.find((r) => r.id === "geo") ?? deGeo[0])?.archivo ?? RUTA_GEO;
}

/**
 * Lista de opciones de cada pregunta que usa el tablero, por base (`indice.listas`, contrato E3, 14.2 y 15.7):
 * con ella cada opción toma el color de su lista y las opciones que quedan fuera de la escala ("No sabe") van
 * en un color neutro. Un paquete anterior no la trae y el visor pinta con los colores de partida de cada bloque.
 */
export function listasDelPaquete(paquete: PaqueteAbierto): Record<string, ListasDePreguntas> {
  const { tablero, indice } = paquete;
  const predeterminada = basePredeterminada(tablero);
  const out: Record<string, Record<string, ListaDePregunta>> = {};
  for (const l of indice?.listas ?? []) {
    const base = l.base_datos ?? predeterminada;
    const fuera = l.opciones.filter((o) => o.no_sustantiva === true).map((o) => o.codigo);
    (out[base] ??= {})[l.variable] = {
      lista: l.lista,
      escala: l.escala,
      // Una frecuencia o un nivel educativo parte de la secuencial también en el visor (ítem 20 del checklist).
      ...(esListaOrdinalSinPolos(l.opciones, l.escala) ? { ordinal: true } : {}),
      opciones: l.opciones.map((o) => o.codigo),
      ...(fuera.length ? { noSustantivas: fuera } : {}),
    };
  }
  return out;
}

/**
 * Lo que la vista necesita de las bases del paquete: la predeterminada, si el tablero usa más de una (solo
 * entonces un bloque nombra la suya) y las listas de opciones por base. El nombre de una base en el paquete es un
 * código (`b1`, `b2`); lo que se lee es su rótulo, que viaja en `bases.rotulos`.
 */
export function basesDelPaquete(paquete: PaqueteAbierto): BasesDeLaVista {
  const { tablero } = paquete;
  return {
    activa: basePredeterminada(tablero),
    varias: Object.keys(tablero.bases.rotulos).length > 1,
    listas: listasDelPaquete(paquete),
  };
}

/**
 * Logos e imágenes del paquete por el id del archivo (contrato E4, 10.5): `recursos/<id>.<png|jpg>`. La ruta es
 * relativa a la carpeta del paquete, así que el `<img>` la resuelve igual servido que abierto desde el disco.
 * En el archivo HTML único (`incrustadas`, de `recursosIncrustados`) cada imagen es su data URI; una que no trae
 * su bloque no se dibuja, porque no hay carpeta donde buscarla. Los contornos no son una imagen y no entran.
 */
export function imagenesDelPaquete(indice: IndiceDelPaquete | null, incrustadas: Readonly<Record<string, string>> | null = null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of indice?.recursos ?? []) {
    if (r.tipo === "geo" || r.id === "geo" || r.ext === "json") continue;
    if (incrustadas === null) out[r.id] = r.archivo;
    else if (incrustadas[r.archivo]) out[r.id] = incrustadas[r.archivo];
  }
  return out;
}

/** ¿Algún bloque de la página ubica cifras en el territorio (mapas y áreas ordenadas)? Solo entonces se leen los contornos. */
export function paginaConTerritorio(pagina: Pagina | undefined): boolean {
  return !!pagina?.bloques.some((b) => CATALOGO[b.tipo].territorio);
}

// --- Paquete abierto -------------------------------------------------------------------

export type PaqueteAbierto = {
  tablero: Tablero;
  /** `null` si el paquete no trae índice (un paquete de prueba). */
  indice: IndiceDelPaquete | null;
  /** Láminas (`claveDeLamina`) que citaban una referencia que el paquete no trae (`soltarReferenciasAusentes`). */
  laminasConAusentes?: ReadonlySet<string>;
  /** Ficha técnica y casos del estudio del índice (contrato E3, sección 16); ausente en un paquete de prueba. */
  estudio?: EstudioDelPaquete;
  /** Imágenes del archivo HTML único por su ruta (`recursosIncrustados`); ausente en carpeta, zip o servido. */
  incrustadas?: Readonly<Record<string, string>> | null;
  /** Armado antes de la tanda 8: sus escenas comparan solo por el cruce de la regla de entonces (`esPaqueteAnteriorALaTanda8`). */
  reglaAnterior?: boolean;
};

export async function abrirPaquete(leer: LectorDeArchivos): Promise<PaqueteAbierto> {
  const leido = await leer("tablero.json");
  const reglaAnterior = esPaqueteAnteriorALaTanda8(leido);
  const { crudo, ausentes } = soltarReferenciasAusentes(leido);
  const tablero = normalizarTablero(crudo);
  let indice: IndiceDelPaquete | null = null;
  let estudio: EstudioDelPaquete | undefined;
  try {
    const crudo = await leer("indice.json");
    indice = normalizarIndiceDelPaquete(crudo);
    estudio = estudioDelIndice(crudo);
  } catch (e) {
    if (!(e instanceof ArchivoAusente)) throw e;
  }
  return { tablero, indice, laminasConAusentes: ausentes, ...(estudio ? { estudio } : {}), ...(reglaAnterior ? { reglaAnterior } : {}) };
}

const objetoDe = (x: unknown): Record<string, unknown> | null => (typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
const textoDe = (v: unknown): string | null => {
  const d = esNulo(v) ? null : desenvolver(v);
  return typeof d === "string" && d.trim() ? d.trim() : typeof d === "number" && Number.isFinite(d) ? String(d) : null;
};
const corteDe = (x: unknown): Filtro[] =>
  (Array.isArray(x) ? x : []).flatMap((f): Filtro[] => {
    const fo = objetoDe(f);
    const variable = textoDe(fo?.variable);
    const codigo = textoDe(fo?.codigo);
    return variable === null || codigo === null ? [] : [{ variable, codigo }];
  });
const VIAS_PUBLICADAS: readonly ViaPublicada[] = ["cruce", "grupos", "items", "sustitucion"];

/**
 * `escena~<escena>.json`: `{recorrido, escena, categorias_de_comparar, resultados: [{bloque, lado, comparar, via, parte,
 * corte, resultado}]}` (contrato comparar-guardar-publicar, 3.3). Sin `via` se lee `cruce` y sin `parte`, `null`: un
 * paquete anterior sigue legible. Lo que no trae su bloque, su pregunta de comparar o una vía conocida no se inventa: se
 * descarta y el bloque dice que no está.
 */
export function normalizarComparacionesDeEscena(x: unknown): ComparacionPublicada[] {
  const o = objetoDe(x);
  const lista = Array.isArray(o?.resultados) ? o.resultados : [];
  const out: ComparacionPublicada[] = [];
  for (const item of lista) {
    const it = objetoDe(item);
    const bloque = textoDe(it?.bloque);
    const comparar = textoDe(it?.comparar);
    if (!it || bloque === null || comparar === null) continue;
    const lado = textoDe(it.lado);
    const via = textoDe(it.via) ?? "cruce";
    if (!(VIAS_PUBLICADAS as readonly string[]).includes(via)) continue;
    out.push({ bloque, lado: lado === "a" || lado === "b" ? lado : null, comparar, via: via as ViaPublicada, parte: textoDe(it.parte), corte: corteDe(it.corte), resultado: normalizarResultado(it.resultado) });
  }
  return out;
}

/**
 * `categorias_de_comparar` del mismo archivo: los grupos de cada pregunta de comparar con su corte, con los casos sin
 * ponderar que contó el motor. `null` si el archivo no la trae (un paquete anterior o la protección estricta).
 */
export function normalizarGruposDeEscena(x: unknown): CategoriasDeComparar[] | null {
  const o = objetoDe(x);
  if (!o || !Array.isArray(o.categorias_de_comparar)) return null;
  return o.categorias_de_comparar.flatMap((c): CategoriasDeComparar[] => {
    const co = objetoDe(c);
    const comparar = textoDe(co?.comparar);
    if (!co || comparar === null) return [];
    const categorias = (Array.isArray(co.categorias) ? co.categorias : []).flatMap((g) => {
      const go = objetoDe(g);
      const codigo = textoDe(go?.codigo);
      const n = desenvolver(go?.n);
      if (!go || codigo === null || typeof n !== "number" || !Number.isFinite(n)) return [];
      return [{ codigo, etiqueta: textoDe(go.etiqueta), n }];
    });
    // Desde la revisión F6 cada entrada trae su base; un paquete anterior, no.
    const base = textoDe(co.base_datos);
    return [{ comparar, ...(base ? { base_datos: base } : {}), corte: corteDe(co.corte), categorias }];
  });
}

/** `diferencias~<escena>.json`: `{recorrido, escena, diferencias}`; `null` si la tarjeta no se puede leer. */
export function tarjetaDelArchivo(x: unknown): TarjetaDibujable | null {
  const o = typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Record<string, unknown>) : null;
  return normalizarTarjetaPublicada(o?.diferencias);
}

/**
 * Origen de resultados sobre el paquete. Cada bloque lee el estado que pide
 * según su corte; un mismo archivo se lee una sola vez por página y filtro.
 * Además de las páginas, ofrece los gráficos propios de los recorridos y las
 * comparaciones guardadas de sus escenas (`datos/_recorridos/`).
 */
export function origenDelPaquete(leer: LectorDeArchivos, tablero: Tablero): OrigenDeEscenas {
  const cache = new Map<string, Promise<ResultadosPorBloque>>();
  // Lo leído se comparte entre la lectura, la rejilla y la presentación: va sin la señal de quien pide primero, o al
  // retirarse ese se quedaban sin cifras los demás ("The user aborted a request").
  const estado = (ruta: string) => {
    let p = cache.get(ruta);
    if (!p) {
      p = leer(ruta).then((x) => normalizarEstadoDelPaquete(x).resultados);
      p.catch(() => cache.delete(ruta));
      cache.set(ruta, p);
    }
    return p;
  };
  const comparaciones = new Map<string, Promise<ComparacionPublicada[] | null>>();
  const gruposDeComparar = new Map<string, Promise<CategoriasDeComparar[] | null>>();
  const tarjetas = new Map<string, Promise<TarjetaDibujable | null>>();
  /** Un archivo de una escena, leído una sola vez; `null` si el paquete no lo trae. */
  const deEscena = <T>(cacheDe: Map<string, Promise<T | null>>, ruta: string, interpretar: (x: unknown) => T | null): Promise<T | null> => {
    let p = cacheDe.get(ruta);
    if (!p) {
      p = leer(ruta).then(interpretar, (e: unknown) => {
        if (e instanceof ArchivoAusente) return null;
        throw e;
      });
      p.catch(() => cacheDe.delete(ruta));
      cacheDe.set(ruta, p);
    }
    return p;
  };
  return {
    async resultadosDePagina(pagina: Pagina, filtro: FiltroActivo) {
      const out: ResultadosPorBloque = {};
      const pedidos = pagina.bloques.map(async (b) => {
        if (!b.consulta) {
          // La ficha técnica no tiene consulta: es del estudio completo y viaja en `todos.json` (contrato E8, 13.3).
          out[b.id] = b.tipo === "ficha_tecnica" ? ((await estado(rutaDeEstado(pagina.id, [], tablero.cortes.variables)))[b.id] ?? null) : null;
          return;
        }
        const corte = corteDelBloque(b, pagina, filtro, capasDe(tablero, baseDeLectura(tablero, pagina, b)).territorio).aplica;
        const resultados = await estado(rutaDeEstado(pagina.id, corte, tablero.cortes.variables));
        out[b.id] = resultados[b.id] ?? null;
      });
      await Promise.all(pedidos);
      return out;
    },
    async resultadosDePropios(recorrido: string, pagina: Pagina, filtro: FiltroActivo): Promise<PropiosLeidos> {
      const resultados: ResultadosPorBloque = {};
      const faltan = new Map<string, Filtro[]>();
      await Promise.all(
        pagina.bloques.map(async (b) => {
          const corte = corteDelBloque(b, pagina, filtro, capasDe(tablero, baseDeLectura(tablero, pagina, b)).territorio).aplica;
          try {
            const r = (await estado(rutaDeEstadoDeRecorrido(recorrido, corte, tablero.cortes.variables)))[b.id] ?? null;
            // Sin su resultado en el archivo del estado (el plan lo omitió por el tope): falta, no es una cifra vacía.
            if (r) resultados[b.id] = r;
            else faltan.set(b.id, corte);
          } catch (e) {
            // Un archivo que el paquete no trae no tumba la escena ni el resto del recorrido.
            if (!(e instanceof ArchivoAusente)) throw e;
            faltan.set(b.id, corte);
          }
        }),
      );
      return { resultados, faltan };
    },
    comparacionesDeEscena(recorrido: string, escena: string) {
      return deEscena(comparaciones, rutaDeComparacionesDeEscena(recorrido, escena), normalizarComparacionesDeEscena);
    },
    diferenciasDeEscena(recorrido: string, escena: string) {
      return deEscena(tarjetas, rutaDeDiferencias(recorrido, escena), tarjetaDelArchivo);
    },
    gruposDeEscena(recorrido: string, escena: string) {
      return deEscena(gruposDeComparar, rutaDeComparacionesDeEscena(recorrido, escena), normalizarGruposDeEscena);
    },
  };
}

/**
 * Filtros de la barra: las variables declaradas con su rótulo, su forma y sus
 * categorías, tal como las publica el paquete en `indice.json`
 * (`resumen.categorias`, sin número de casos). El enunciado del filtro es su
 * `etiqueta`; la barra lo recorta (`modelo/rotulos.ts`) y deja el completo en
 * el puntero. Una etiqueta `null` se completa
 * con la de un bloque sin filtro que muestra esa misma variable (por código) y,
 * si no hay, con el código. Si el índice no trae las categorías de un filtro
 * (paquete anterior), los códigos salen de los archivos de un solo filtro.
 */
export function filtrosDeLaBarra(paquete: PaqueteAbierto, sinFiltro: ResultadosPorBloque, pagina: Pagina): FiltroDeLaBarra[] {
  const { tablero, indice } = paquete;
  const declaradas = new Map((indice?.resumen.categorias ?? []).map((c) => [c.variable, c.categorias]));
  const etiquetasDeFiltro = new Map((indice?.resumen.categorias ?? []).map((c) => [c.variable, c.etiqueta?.trim() || null]));
  const codigos = new Map<string, string[]>();
  for (const a of indice?.archivos ?? []) {
    const f = filtroDeRuta(a.ruta);
    if (!f || f.pagina !== pagina.id) continue;
    const lista = codigos.get(f.filtro.variable) ?? [];
    if (!lista.includes(f.filtro.codigo)) lista.push(f.filtro.codigo);
    codigos.set(f.filtro.variable, lista);
  }
  const deBloques = new Map<string, Map<string, string>>();
  for (const b of pagina.bloques) {
    const v = b.consulta?.variables.length === 1 ? b.consulta.variables[0] : null;
    const r: Resultado | null = sinFiltro[b.id] ?? null;
    if (!v || !r || r.corte.length) continue;
    const m = deBloques.get(v) ?? new Map<string, string>();
    for (const c of r.celdas) if (c.codigo !== null && c.etiqueta) m.set(c.codigo, c.etiqueta);
    deBloques.set(v, m);
  }
  // Respaldo del enunciado: el título de un bloque de esa misma pregunta, si el índice no lo trae.
  const enunciados = new Map<string, string>();
  for (const b of pagina.bloques) {
    const v = b.consulta?.variables.length === 1 ? b.consulta.variables[0] : null;
    const t = b.aspecto.titulo;
    if (v && typeof t === "string" && t.trim() && !enunciados.has(v)) enunciados.set(v, t.trim());
  }
  return tablero.cortes.variables.map((variable) => {
    const respaldo = deBloques.get(variable);
    const publicadas = declaradas.get(variable) ?? (codigos.get(variable) ?? []).map((codigo) => ({ codigo, etiqueta: null }));
    const categorias: CategoriaDeFiltro[] = publicadas.map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta ?? respaldo?.get(c.codigo) ?? c.codigo }));
    // El enunciado publicado manda; el título de un bloque de esa pregunta queda de respaldo.
    const enunciado = etiquetasDeFiltro.get(variable) ?? enunciados.get(variable);
    return {
      variable,
      rotulo: rotuloPropioDelFiltro(tablero, variable) ?? enunciado ?? variable,
      ...(enunciado ? { enunciado } : {}),
      forma: tablero.cortes.formas[variable],
      categorias,
    };
  });
}
