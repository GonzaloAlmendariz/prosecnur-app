// Puente de introspección para el inspector visual: `window.__pulsoNav`.
//
// Sin esto, un runner de QA solo puede hacer dos cosas: hacer click sobre una
// etiqueta visible y esperar a ciegas. Las dos fallan por la misma razón —
// dependen de que la UI ya esté pintada y de que el copy no haya cambiado—, y
// entre las dos explican por qué el recorrido se caía a mitad de camino.
//
// Con este puente el runner:
//   1. pide `manifiesto` y sabe TODAS las vistas que existen,
//   2. llama `ir("monitoreo/territorial/avance")` y navega por dirección,
//   3. consulta `listo()` para saber cuándo terminó el warm start de verdad,
//   4. lee `paneles()` para alcanzar overlays que antes no eran enlazables.
//
// Se instala en dev y bajo QA visual. En producción no se expone.

import {
  describirDireccion,
  parsearDireccion,
  serializarDireccion,
  type DireccionProsecnur,
} from "./direccion";
import {
  MANIFIESTO_NAVEGACION,
  PANELES_POR_MODULO,
  hijosDe,
  nodoPorClaveOModoPorDefecto,
  recorridoCompleto,
  type NodoNavegacion,
} from "./manifiesto";
import { panelesMontados } from "./paneles";

export type EstadoListo = {
  listo: boolean;
  /** Motivo del "todavía no", para que el runner reporte en vez de adivinar. */
  motivo?: "warm-start" | "sin-proyecto-abierto" | "sin-marca-de-readiness" | "marca-en-false" | "navegando";
  marca?: string;
  /** Con `marca-en-false`: QUÉ superficie sigue sin cumplir, para no buscarla a ojo. */
  pendiente?: string;
};

const SELECTOR_WARMUP = ".pulso-module-warmup";
const SELECTOR_READY = "[data-audit-ready]";
const SELECTOR_BOOT_GATE = "[data-boot-gate]";

/**
 * Lo que `evaluarMarcas` necesita de cada `[data-audit-ready]`, ya leído del DOM.
 * Separado de la lectura para poder probar el contrato sin un navegador.
 */
export type MarcaLeida = {
  valor: string;
  /** Vive bajo un ancestro oculto: una pestaña montada que no se ve. */
  inactiva: boolean;
  descripcion: string;
};

/**
 * Contrato de readiness sobre TODAS las marcas del documento.
 *
 * Leía sólo la primera (`querySelector`), así que una marca exterior en `true`
 * tapaba a cualquier superficie anidada que todavía cargaba. Medido en Cálculo
 * de muestra (cursos-horario, E15/AD6): la primera marca es la de
 * `motor/ResumenDiseno`, fija, y el Explorador se capturaba en «Leyendo la
 * base…» con su propia marca en `false`.
 *
 * Ahora `false` en cualquier superficie visible bloquea. Por eso `false`
 * significa sólo «todavía no»: un estado TERMINAL sin contenido (vacío, error,
 * marco no publicable, resultado desactualizado) publica `vacio:<motivo>`, que
 * cuenta como listo y deja el vacío clasificado en el informe del runner.
 */
export function evaluarMarcas(marcas: readonly MarcaLeida[]): EstadoListo {
  if (marcas.length === 0) return { listo: false, motivo: "sin-marca-de-readiness" };
  const pendiente = marcas.find((m) => m.valor === "false" && !m.inactiva);
  if (pendiente) {
    return {
      listo: false,
      motivo: "marca-en-false",
      marca: pendiente.valor,
      pendiente: pendiente.descripcion,
    };
  }
  return { listo: true, marca: marcas[0].valor };
}

type NodoConAncestros<N> = {
  parentElement: N | null;
  hasAttribute: (nombre: string) => boolean;
};

/**
 * ¿La marca vive bajo un ANCESTRO oculto?
 *
 * Sólo ancestros, nunca el propio nodo: Monitoreo publica su marca en un
 * `<span hidden>` que está en `false` mientras carga. Si el `hidden` del
 * propio nodo contara, ese perfil se daría por listo en plena carga.
 */
export function viveBajoAncestroOculto<N extends NodoConAncestros<N>>(
  marca: N,
  oculto: (nodo: N) => boolean,
): boolean {
  for (let nodo = marca.parentElement; nodo; nodo = nodo.parentElement) {
    if (nodo.hasAttribute("hidden") || nodo.hasAttribute("inert") || oculto(nodo)) return true;
  }
  return false;
}

function describirMarca(marca: Element): string {
  // `||` y no `??`: un atributo vacío no nombra nada. Mismo orden que el
  // fallback de ui-quick-check, para que las dos pistas digan lo mismo.
  const nombre = marca.getAttribute("data-surface-contract") ||
    marca.getAttribute("data-audit-desk") ||
    marca.getAttribute("data-qa-geometry-group") ||
    marca.getAttribute("aria-label");
  if (nombre) return nombre;
  const clase = marca.classList.item(0);
  return `${marca.tagName.toLowerCase()}${marca.id ? `#${marca.id}` : ""}${clase ? `.${clase}` : ""}`;
}

function leerMarcas(): MarcaLeida[] {
  const ocultoPorEstilo = (nodo: Element) => window.getComputedStyle(nodo).display === "none";
  return Array.from(document.querySelectorAll(SELECTOR_READY)).map((marca) => ({
    valor: marca.getAttribute("data-audit-ready") ?? "",
    inactiva: viveBajoAncestroOculto(marca, ocultoPorEstilo),
    descripcion: describirMarca(marca),
  }));
}

/**
 * Readiness real de la vista actual.
 *
 * La pantalla de warm start es la trampa histórica: capturar mientras está
 * arriba produce una vista que parece rota sin estarlo (contadores en cero,
 * "Pendiente" en el header). Aquí se distingue explícitamente de una vista que
 * simplemente no declara readiness.
 */
export function estadoListo(): EstadoListo {
  if (typeof document === "undefined") return { listo: false };
  if (document.querySelector(SELECTOR_WARMUP)) {
    return { listo: false, motivo: "warm-start" };
  }
  // El BootGate antes de abrir proyecto: sin puente, sin marca y sin warm
  // start. Sin esta rama respondía `sin-marca-de-readiness`, que acusa a la
  // vista que se intentaba medir cuando el problema es que la sesión no tiene
  // proyecto — medido el 2026-08-25, fue la causa de rojos que ninguna
  // hipótesis sobre esas pestañas explicaba. Devuelve `listo: false` a
  // propósito: declararlo listo haría que el QA capturara el BootGate creyendo
  // que es la pestaña pedida.
  if (document.querySelector(SELECTOR_BOOT_GATE)) {
    return { listo: false, motivo: "sin-proyecto-abierto" };
  }
  return evaluarMarcas(leerMarcas());
}

// ---------------------------------------------------------------------------
// Tránsito tras `ir()`
// ---------------------------------------------------------------------------
//
// Entre `ir()` y el primer render de la vista pedida, las marcas del DOM siguen
// siendo las de la vista anterior, que ya estaba lista: `listo()` respondía
// verde con la marca vieja durante ~0.7 s (medido el 2026-12-09 de Control ›
// Avisos a Avance › Cuotas del telefónico) y el runner capturaba "Cargando".
// Mientras las marcas no cambien, la respuesta es `navegando`; un tope evita
// colgar al runner cuando el destino conserva la misma marca.

export const TOPE_DE_TRANSITO_MS = 3000;

export type Transito = { firma: string; desde: number };

export function firmaDeMarcas(marcas: readonly MarcaLeida[]): string {
  return marcas.map((marca) => `${marca.valor}:${marca.inactiva ? 1 : 0}`).join("|");
}

/** ¿Sigue la vista anterior en pantalla? `false` también cuando venció el tope. */
export function sigueEnTransito(transito: Transito | null, firmaActual: string, ahora: number): boolean {
  if (!transito) return false;
  return firmaActual === transito.firma && ahora - transito.desde < TOPE_DE_TRANSITO_MS;
}

let transitoActual: Transito | null = null;

function listoTrasNavegar(): EstadoListo {
  if (transitoActual && typeof document !== "undefined") {
    if (sigueEnTransito(transitoActual, firmaDeMarcas(leerMarcas()), Date.now())) {
      return { listo: false, motivo: "navegando" };
    }
    transitoActual = null;
  }
  return estadoListo();
}

// ---------------------------------------------------------------------------
// Pestañas declaradas en runtime
// ---------------------------------------------------------------------------
//
// El manifiesto enumera todas las pestañas posibles sin montar los perfiles.
// La vista activa registra el SUBCONJUNTO visible en el estado actual; por
// ejemplo, Telefónico > Consultas solo publica «Salvedades» cuando hay casos
// que la necesitan. Runtime sustituye al catálogo estático mientras la sección
// está montada, nunca agrega claves que el contrato no declare.

const PESTANAS_EN_RUNTIME = new Map<string, NodoNavegacion[]>();

function pestanasDeclaradasDeSeccion(claveSeccion: string): NodoNavegacion[] {
  return hijosDe(claveSeccion).filter((nodo) => nodo.nivel === "pestana");
}

/** Catálogo posible o, si la vista está montada, su subconjunto visible. */
export function pestanasDisponiblesDeSeccion(claveSeccion: string): NodoNavegacion[] {
  if (PESTANAS_EN_RUNTIME.has(claveSeccion)) {
    return PESTANAS_EN_RUNTIME.get(claveSeccion) ?? [];
  }
  return pestanasDeclaradasDeSeccion(claveSeccion);
}

export function registrarPestanasDeSeccion(
  claveSeccion: string,
  direccionSeccion: DireccionProsecnur,
  pestanas: ReadonlyArray<{ key: string; label: string }>,
): void {
  const claveDireccion = describirDireccion(direccionSeccion);
  if (claveDireccion !== claveSeccion) {
    throw new Error(
      `Registro runtime desalineado: ${claveSeccion} != ${claveDireccion}`,
    );
  }
  const declaradas = pestanasDeclaradasDeSeccion(claveSeccion);
  const porId = new Map(
    declaradas.map((nodo) => [nodo.direccion.pestana, nodo] as const),
  );
  const desconocidas = pestanas
    .map((pestana) => pestana.key)
    .filter((key) => !porId.has(key));

  if (desconocidas.length > 0) {
    throw new Error(
      `Pestañas runtime fuera del contrato en ${claveSeccion}: ${desconocidas.join(", ")}`,
    );
  }

  // Reutiliza los nodos estáticos: labels, hrefs e ids siguen teniendo un solo
  // dueño aunque la página enriquezca el rail con badges o readiness.
  PESTANAS_EN_RUNTIME.set(
    claveSeccion,
    pestanas.flatMap((pestana) => {
      const declarada = porId.get(pestana.key);
      return declarada ? [declarada] : [];
    }),
  );
}

export function olvidarPestanasDeSeccion(claveSeccion: string): void {
  PESTANAS_EN_RUNTIME.delete(claveSeccion);
}

export type NavegadorRuntime = (href: string) => void;

export type PuenteNavegacion = {
  version: 3;
  gramatica: "modulo/modo/seccion/pestana/panel";
  manifiesto: readonly NodoNavegacion[];
  recorrido: typeof recorridoCompleto;
  /** Dirección de la vista actual, o `null` si está fuera de la jerarquía. */
  direccion: () => DireccionProsecnur | null;
  describir: () => string | null;
  /** Nodos alcanzables desde la vista actual (manifiesto + runtime). */
  hijos: () => NodoNavegacion[];
  /** Pestañas de la sección actual, las declare quien las declare. */
  pestanasDeLaSeccion: () => NodoNavegacion[];
  /** Paneles declarados y los efectivamente montados ahora mismo. */
  paneles: () => {
    declarados: readonly unknown[];
    montados: ReturnType<typeof panelesMontados>;
  };
  listo: () => EstadoListo;
  /** Navega por clave (`monitoreo/territorial/avance`) o por dirección. */
  ir: (destino: string | DireccionProsecnur) => boolean;
};

declare global {
  interface Window {
    __pulsoNav?: PuenteNavegacion;
  }
}

function direccionActual(): DireccionProsecnur | null {
  if (typeof window === "undefined") return null;
  return parsearDireccion(window.location.pathname, window.location.search);
}

/**
 * La campaña abierta sigue al salto mientras siga siendo la misma vista de
 * alcance: mismo módulo y un modo que sea su tipo (ADR 0111 §4). Ir del correo
 * a `material-campo/aulas/...` no puede arrastrar `campana=correo.x`: la
 * campaña mandaría y el salto volvería al correo.
 */
export function campanaQueSigue(
  destino: DireccionProsecnur,
  actual: DireccionProsecnur | null,
): string | undefined {
  const campana = actual?.campana;
  if (!campana || actual?.modulo !== destino.modulo) return undefined;
  if (destino.modo && !campana.startsWith(`${destino.modo}.`)) return undefined;
  return campana;
}

/**
 * Instala el puente. Devuelve la función de limpieza.
 *
 * `navegar` viene del router para que `ir()` haga una navegación real de la
 * SPA y no un reload: recargar perdería la sesión del proyecto y volvería a
 * pagar el warm start completo en cada salto del recorrido.
 */
export function instalarPuenteNavegacion(navegar: NavegadorRuntime): () => void {
  if (typeof window === "undefined") return () => undefined;

  const puente: PuenteNavegacion = {
    version: 3,
    gramatica: "modulo/modo/seccion/pestana/panel",
    manifiesto: MANIFIESTO_NAVEGACION,
    recorrido: recorridoCompleto,
    direccion: direccionActual,
    describir: () => {
      const direccion = direccionActual();
      return direccion ? describirDireccion(direccion) : null;
    },
    hijos: () => {
      const direccion = direccionActual();
      if (!direccion) return [];
      const clave = describirDireccion(direccion);
      return PESTANAS_EN_RUNTIME.has(clave)
        ? pestanasDisponiblesDeSeccion(clave)
        : hijosDe(clave);
    },
    // Hijas de la sección en la que estamos parados, aunque la dirección
    // apunte a una pestaña: es lo que el inspector necesita para recorrer las
    // hermanas sin volver a subir un nivel a mano.
    pestanasDeLaSeccion: () => {
      const direccion = direccionActual();
      if (!direccion) return [];
      const { pestana: _ignorada, panel: _tampoco, ...seccion } = direccion;
      return pestanasDisponiblesDeSeccion(describirDireccion(seccion));
    },
    paneles: () => ({
      declarados: Object.values(PANELES_POR_MODULO).flatMap(
        (lista) => lista ?? [],
      ),
      montados: panelesMontados(),
    }),
    listo: listoTrasNavegar,
    ir: (destino) => {
      const clave = typeof destino === "string"
        ? destino
        : describirDireccion(destino);
      const nodoDestino = nodoPorClaveOModoPorDefecto(clave) ??
        // Compatibilidad defensiva para contribuciones runtime antiguas.
        [...PESTANAS_EN_RUNTIME.values()]
          .flat()
          .find((nodo) => nodo.clave === clave) ??
        null;
      // Un nodo documental sin URL publicada puede existir en el árbol y en
      // la bóveda, pero el puente no debe fabricar el deep-link que la página
      // todavía no entiende. La regla aplica igual a claves y a objetos.
      if (nodoDestino && !nodoDestino.direccionPublicada) return false;
      const direccion = typeof destino === "string"
        ? nodoDestino?.direccion ?? null
        : destino;
      if (!direccion) return false;
      // Conserva el proyecto abierto: el `?pulso=` de dev no debe perderse al
      // saltar entre vistas durante un recorrido.
      const actual = direccionActual();
      if (typeof document !== "undefined") {
        transitoActual = { firma: firmaDeMarcas(leerMarcas()), desde: Date.now() };
      }
      navegar(
        serializarDireccion({
          ...direccion,
          campana: direccion.campana ?? campanaQueSigue(direccion, actual),
          proyecto: direccion.proyecto ?? actual?.proyecto,
        }),
      );
      return true;
    },
  };

  window.__pulsoNav = puente;
  return () => {
    if (window.__pulsoNav === puente) delete window.__pulsoNav;
  };
}
