/**
 * Origen de resultados del visor publicado: los archivos del paquete
 * (ADR 0151 §10; `api/R/dashboard_tablero_paquete.R`).
 *
 *   tablero.json                 el documento
 *   indice.json                  lista de archivos y resumen
 *   datos/<pagina>/todos.json    sin filtro
 *   datos/<pagina>/<v>=<c>.json  un filtro; <v1>=<c1>+<v2>=<c2>.json, dos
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
 * No importa `src/api`, `src/lib` ni `src/components` (contrato `visorSinApp`).
 */

import { normalizarGeo, type GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import type { CategoriaDeFiltro, FiltroDeLaBarra } from "../features/dashboard/tablero/vista/BarraFiltros";
import type { FiltroActivo, OrigenDeResultados } from "../features/dashboard/tablero/modelo/contratoVista";
import { corteDelBloque } from "../features/dashboard/tablero/modelo/corteDeBloque";
import { normalizarEstadoDelPaquete, normalizarIndiceDelPaquete, normalizarTablero } from "../features/dashboard/tablero/modelo/normalizar";
import type { Filtro, IndiceDelPaquete, Pagina, Resultado, ResultadosPorBloque, Tablero } from "../features/dashboard/tablero/modelo/tipos";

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
  const orden = (v: string) => {
    const i = variables.indexOf(v);
    return i < 0 ? variables.length : i;
  };
  const nombre = corte.length
    ? `${[...corte]
        .sort((a, b) => orden(a.variable) - orden(b.variable))
        .map((f) => `${segmento(f.variable)}=${segmento(f.codigo)}`)
        .join("+")}.json`
    : "todos.json";
  return `datos/${segmento(pagina)}/${nombre}`;
}

/** Filtros de una ruta de datos de un solo filtro (`datos/p1/E2_sex=1.json`), o `null`. */
export function filtroDeRuta(ruta: string): { pagina: string; filtro: Filtro } | null {
  const m = /^datos\/([^/]+)\/([^/+=]+)=([^/+=]+)\.json$/.exec(ruta);
  if (!m) return null;
  return { pagina: desdeSegmento(m[1]), filtro: { variable: desdeSegmento(m[2]), codigo: desdeSegmento(m[3]) } };
}

// --- Lectores --------------------------------------------------------------------------

type ConDatos = { __TABLERO_DATOS?: Record<string, unknown> };

/** Lector con `fetch`, para el paquete servido. Un 404 es un archivo ausente. */
export function lectorPorFetch(base: string): LectorDeArchivos {
  return async (ruta, senal) => {
    const r = await fetch(new URL(ruta, base), { signal: senal });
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

/** Lector del paquete: `fetch` si el visor está servido; si el navegador lo bloquea (disco), `<script>`. */
export function lectorDelPaquete(base: string, ventana: Window & ConDatos = window): LectorDeArchivos {
  const porFetch = lectorPorFetch(base);
  const porScript = lectorPorScript(base, ventana);
  const desdeDisco = new URL(base).protocol === "file:";
  return async (ruta, senal) => {
    if (desdeDisco) return porScript(ruta, senal);
    return porFetch(ruta, senal);
  };
}

// --- Geometría del territorio -------------------------------------------------------------

/**
 * Contornos del mapa (`recursos/geo.json`, contrato E6, 12.4): el paquete los escribe si el tablero declara su
 * pregunta territorial y tiene un bloque de mapa. Sin el archivo (un paquete anterior o sin mapas) da `null`, y
 * el mapa lo dice en su marco; nunca se dibuja un mapa sin contornos.
 */
export async function geoDelPaquete(leer: LectorDeArchivos, senal?: AbortSignal): Promise<GeoDelTablero | null> {
  try {
    return normalizarGeo(await leer("recursos/geo.json", senal));
  } catch {
    return null;
  }
}

// --- Paquete abierto -------------------------------------------------------------------

export type PaqueteAbierto = {
  tablero: Tablero;
  /** `null` si el paquete no trae índice (un paquete de prueba). */
  indice: IndiceDelPaquete | null;
};

export async function abrirPaquete(leer: LectorDeArchivos): Promise<PaqueteAbierto> {
  const tablero = normalizarTablero(await leer("tablero.json"));
  let indice: IndiceDelPaquete | null = null;
  try {
    indice = normalizarIndiceDelPaquete(await leer("indice.json"));
  } catch (e) {
    if (!(e instanceof ArchivoAusente)) throw e;
  }
  return { tablero, indice };
}

/**
 * Origen de resultados sobre el paquete. Cada bloque lee el estado que pide
 * según su corte; un mismo archivo se lee una sola vez por página y filtro.
 */
export function origenDelPaquete(leer: LectorDeArchivos, tablero: Tablero): OrigenDeResultados {
  const cache = new Map<string, Promise<ResultadosPorBloque>>();
  const estado = (ruta: string, senal?: AbortSignal) => {
    let p = cache.get(ruta);
    if (!p) {
      p = leer(ruta, senal).then((x) => normalizarEstadoDelPaquete(x).resultados);
      p.catch(() => cache.delete(ruta));
      cache.set(ruta, p);
    }
    return p;
  };
  return {
    async resultadosDePagina(pagina: Pagina, filtro: FiltroActivo, senal?: AbortSignal) {
      const out: ResultadosPorBloque = {};
      const pedidos = pagina.bloques.map(async (b) => {
        if (!b.consulta) {
          out[b.id] = null;
          return;
        }
        const corte = corteDelBloque(b, pagina, filtro, tablero.territorio).aplica;
        const resultados = await estado(rutaDeEstado(pagina.id, corte, tablero.cortes.variables), senal);
        out[b.id] = resultados[b.id] ?? null;
      });
      await Promise.all(pedidos);
      return out;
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
      rotulo: tablero.rotulos[variable] ?? enunciado ?? variable,
      ...(enunciado ? { enunciado } : {}),
      forma: tablero.cortes.formas[variable],
      categorias,
    };
  });
}
