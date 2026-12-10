/**
 * Prueba de vidrio líquido en Material de campo: preferencia, límite de superficies y medición.
 *
 * - **Preferencia**: el vidrio se enciende o se apaga para comparar con el estilo actual. Se guarda en
 *   `localStorage` y se puede forzar al abrir con `?vidrio=0` o `?vidrio=1` (también `?vidrio-limite=8`).
 * - **Límite**: cada control de vidrio pide una superficie al montarse. Las primeras `limite` se dibujan
 *   con vidrio y el resto queda con el estilo actual; al desmontarse una, la siguiente en la fila la toma.
 * - **Medición**: `medirVidrio(segundos)` cuenta cuadros y tareas largas mientras se usa la pantalla. Se
 *   llama desde el control flotante o desde la consola con `__pulsoVidrio.medir()`.
 *
 * Sin WebGL2 (jsdom, equipos sin GPU) el vidrio queda apagado y la pantalla es la actual.
 */

// Este archivo no importa la librería: lo leen los controles del kit en todas las pantallas, y la
// librería solo se carga con Material de campo (ZonaVidrio).

const CLAVE_ACTIVO = "prosecnur.vidrio";
const CLAVE_LIMITE = "prosecnur.vidrio.limite";
export const LIMITE_POR_DEFECTO = 16;
/** Valor de `limite` que significa "sin límite". */
export const SIN_LIMITE = 0;

export type EstadoVidrio = {
  /** El usuario lo tiene encendido. */
  activo: boolean;
  /** Superficies con vidrio a la vez; 0 = sin límite. */
  limite: number;
  /** El equipo puede dibujarlo (WebGL2). */
  soportado: boolean;
  /** Controles que pidieron vidrio en la pantalla actual. */
  pedidas: number;
  /** Controles que lo tienen. */
  concedidas: number;
};

function leerAlmacen(clave: string): string | null {
  try {
    return window.localStorage.getItem(clave);
  } catch {
    // Almacenamiento bloqueado (modo privado, política del equipo): se usa el valor por defecto.
    return null;
  }
}

function escribirAlmacen(clave: string, valor: string) {
  try {
    window.localStorage.setItem(clave, valor);
  } catch {
    // Igual que arriba: sin almacenamiento la preferencia dura lo que la ventana.
  }
}

function detectarSoporte(): boolean {
  if (typeof window === "undefined" || !("WebGL2RenderingContext" in window)) return false;
  try {
    const contexto = document.createElement("canvas").getContext("webgl2");
    // El contexto de prueba se suelta enseguida: la librería abre el suyo.
    contexto?.getExtension("WEBGL_lose_context")?.loseContext();
    return contexto !== null;
  } catch {
    return false;
  }
}

let soporte: boolean | null = null;
/** Se averigua la primera vez que alguien pide vidrio, no al cargar la app. */
function haySoporte(): boolean {
  if (soporte === null) soporte = detectarSoporte();
  return soporte;
}

function limiteValido(valor: string | null): number | null {
  if (valor === null || valor.trim() === "") return null;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n <= 500 ? n : null;
}

function estadoInicial(): Pick<EstadoVidrio, "activo" | "limite"> {
  if (typeof window === "undefined") return { activo: false, limite: LIMITE_POR_DEFECTO };
  const query = new URLSearchParams(window.location.search);
  const forzado = query.get("vidrio");
  if (forzado === "0" || forzado === "1") escribirAlmacen(CLAVE_ACTIVO, forzado);
  const limiteForzado = limiteValido(query.get("vidrio-limite"));
  if (limiteForzado !== null) escribirAlmacen(CLAVE_LIMITE, String(limiteForzado));
  return {
    activo: leerAlmacen(CLAVE_ACTIVO) !== "0",
    limite: limiteValido(leerAlmacen(CLAVE_LIMITE)) ?? LIMITE_POR_DEFECTO,
  };
}

const base = estadoInicial();
let activo = base.activo;
let limite = base.limite;
/** Orden de llegada de los controles que piden vidrio: el índice decide si entran en el límite. */
const fila: string[] = [];
const oyentes = new Set<() => void>();
let instantanea: EstadoVidrio | null = null;

function calcular(): EstadoVidrio {
  const pedidas = fila.length;
  const soportado = pedidas > 0 || activo ? haySoporte() : false;
  const concedidas = !activo || !soportado ? 0 : limite === SIN_LIMITE ? pedidas : Math.min(pedidas, limite);
  return { activo, limite, soportado, pedidas, concedidas };
}

function avisar() {
  instantanea = calcular();
  for (const oyente of oyentes) oyente();
}

export function suscribirVidrio(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function estadoVidrio(): EstadoVidrio {
  if (instantanea === null) instantanea = calcular();
  return instantanea;
}

export function setVidrioActivo(valor: boolean) {
  activo = valor;
  escribirAlmacen(CLAVE_ACTIVO, valor ? "1" : "0");
  avisar();
}

export function setLimiteVidrio(valor: number) {
  const n = limiteValido(String(valor));
  if (n === null) return;
  limite = n;
  escribirAlmacen(CLAVE_LIMITE, String(n));
  avisar();
}

export function pedirSuperficie(id: string) {
  if (fila.includes(id)) return;
  fila.push(id);
  avisar();
}

export function soltarSuperficie(id: string) {
  const i = fila.indexOf(id);
  if (i < 0) return;
  fila.splice(i, 1);
  avisar();
}

/** Si el control `id` entra en el límite. */
export function tieneSuperficie(id: string): boolean {
  if (!activo || !haySoporte()) return false;
  const i = fila.indexOf(id);
  return i >= 0 && (limite === SIN_LIMITE || i < limite);
}

export type MedicionVidrio = {
  segundos: number;
  vidrio: boolean;
  superficies: number;
  /** Cuadros por segundo de media. */
  fps: number;
  /** Duración del cuadro en el percentil 95, en ms. */
  cuadroP95: number;
  /** Cuadros de más de 33 ms (por debajo de 30 fps). */
  cuadrosLentos: number;
  /** Tareas de más de 50 ms en el hilo principal y su suma en ms. */
  tareasLargas: number;
  msEnTareasLargas: number;
};

/**
 * Mide durante `segundos` mientras se usa la pantalla (mover el puntero, abrir listas, cambiar de
 * pestaña). Los cuadros se cuentan con `requestAnimationFrame`; las tareas largas con `longtask`.
 */
export function medirVidrio(segundos = 5): Promise<MedicionVidrio> {
  return new Promise((resolver) => {
    const cuadros: number[] = [];
    let previo = performance.now();
    const fin = previo + segundos * 1000;
    let tareas = 0;
    let msTareas = 0;
    let observador: PerformanceObserver | null = null;
    try {
      observador = new PerformanceObserver((lista) => {
        for (const entrada of lista.getEntries()) {
          tareas += 1;
          msTareas += entrada.duration;
        }
      });
      observador.observe({ type: "longtask", buffered: false });
    } catch {
      // Sin `longtask` (Safari): se informan solo los cuadros.
      observador = null;
    }
    const paso = (ahora: number) => {
      cuadros.push(ahora - previo);
      previo = ahora;
      if (ahora < fin) {
        requestAnimationFrame(paso);
        return;
      }
      observador?.disconnect();
      const ordenados = [...cuadros].sort((a, b) => a - b);
      const p95 = ordenados[Math.min(ordenados.length - 1, Math.floor(ordenados.length * 0.95))] ?? 0;
      const total = cuadros.reduce((s, c) => s + c, 0);
      const estado = estadoVidrio();
      const resultado: MedicionVidrio = {
        segundos,
        vidrio: estado.activo && estado.soportado,
        superficies: estado.concedidas,
        fps: total > 0 ? Math.round((cuadros.length / total) * 1000 * 10) / 10 : 0,
        cuadroP95: Math.round(p95 * 10) / 10,
        cuadrosLentos: cuadros.filter((c) => c > 33.4).length,
        tareasLargas: tareas,
        msEnTareasLargas: Math.round(msTareas),
      };
      console.table(resultado);
      resolver(resultado);
    };
    requestAnimationFrame(paso);
  });
}

declare global {
  interface Window {
    __pulsoVidrio?: {
      estado: () => EstadoVidrio;
      activar: () => void;
      desactivar: () => void;
      limite: (n: number) => void;
      medir: (segundos?: number) => Promise<MedicionVidrio>;
    };
  }
}

if (typeof window !== "undefined") {
  window.__pulsoVidrio = {
    estado: estadoVidrio,
    activar: () => setVidrioActivo(true),
    desactivar: () => setVidrioActivo(false),
    limite: setLimiteVidrio,
    medir: medirVidrio,
  };
}
