/**
 * Punteros de Presentar en la app: un solo intérprete para mouse, dedo y lápiz
 * (`docs/qa/diseno-grafico-en-foco-2026-11-24.md`, sección 5; prototipo, `gestos.js`). Recibe los eventos de puntero ya
 * leídos y dice qué gesto fueron: toque, deslizar, pellizco o rueda con Ctrl (el pellizco del panel táctil). Qué hace cada
 * gesto según dónde se está lo decide `accionDelGesto`.
 *
 * Archivo puro, sin nodos: lo prueba `gestos.test.ts`. Lo conecta al escenario `useGestos.ts`.
 */

import type { NivelDePresentar } from "../modelo/exploracion";

// --- Umbrales (px de pantalla) ----------------------------------------------------------------------

/** Lo que un puntero puede moverse y seguir siendo un toque. */
export const TOLERANCIA_DEL_TOQUE = 10;
export const DESLIZAR_HORIZONTAL = 48;
export const DESLIZAR_ABAJO = 64;
/** Un deslizamiento no se aparta más de 30 grados de su eje. */
const PENDIENTE = Math.tan((30 * Math.PI) / 180);
export const PELLIZCO_ABRE = 1.15;
export const PELLIZCO_CIERRA = 0.87;
/** Rueda con Ctrl que hay que juntar para contar como pellizco, y pausa que separa un gesto del siguiente. */
export const RUEDA_DEL_PELLIZCO = 14;
export const PAUSA_DE_LA_RUEDA_MS = 260;
/** Tras un cambio de pantalla, un segundo toque se ignora este tiempo. */
export const SEGUNDO_TOQUE_MS = 350;

export type PunteroLeido = { id: number; x: number; y: number };

/** Lo que el intérprete encontró en un evento. */
export type Gesto =
  | { tipo: "toque"; x: number; y: number }
  | { tipo: "deslizar"; sentido: "izquierda" | "derecha" | "abajo" }
  | { tipo: "pellizco"; abre: boolean; x: number; y: number }
  /** El dedo sigue en horizontal: cuánto va corrido. */
  | { tipo: "sigue"; dx: number }
  /** Dejó de seguir (sin más). */
  | { tipo: "suelta" };

export type InterpreteDeGestos = {
  /** `ignorar`: lo que empieza aquí no es de la lámina (cerró un menú, es un control que se arrastra). `control`: un botón. */
  bajar: (p: PunteroLeido, o?: { ignorar?: boolean; control?: boolean }) => Gesto[];
  mover: (p: PunteroLeido) => Gesto[];
  soltar: (p: PunteroLeido, o?: { cancelado?: boolean }) => Gesto[];
  rueda: (deltaY: number, x: number, y: number, ahora: number) => Gesto[];
};

export function crearInterprete(): InterpreteDeGestos {
  const punteros = new Map<number, PunteroLeido>();
  let uno: { id: number; x: number; y: number; ignorar: boolean; control: boolean; sigue: boolean } | null = null;
  let pellizco: { distancia: number; hecho: boolean } | null = null;
  const rueda = { suma: 0, ultima: -Infinity, hecho: false };

  const distancia = (): number => {
    const [a, b] = [...punteros.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const medio = (): { x: number; y: number } => {
    const [a, b] = [...punteros.values()];
    return { x: ((a?.x ?? 0) + (b?.x ?? 0)) / 2, y: ((a?.y ?? 0) + (b?.y ?? 0)) / 2 };
  };

  return {
    bajar(p, o = {}) {
      punteros.set(p.id, { ...p });
      if (punteros.size === 1) {
        uno = { id: p.id, x: p.x, y: p.y, ignorar: o.ignorar === true, control: o.control === true, sigue: false };
        return [];
      }
      const salida: Gesto[] = uno?.sigue ? [{ tipo: "suelta" }] : [];
      const ignorado = uno?.ignorar === true || o.ignorar === true;
      if (punteros.size === 2) pellizco = { distancia: distancia(), hecho: ignorado };
      uno = null;
      return salida;
    },
    mover(p) {
      if (!punteros.has(p.id)) return [];
      punteros.set(p.id, { ...p });
      if (pellizco && punteros.size === 2) {
        const r = distancia() / (pellizco.distancia || 1);
        if (!pellizco.hecho && (r >= PELLIZCO_ABRE || r <= PELLIZCO_CIERRA)) {
          pellizco.hecho = true;
          return [{ tipo: "pellizco", abre: r > 1, ...medio() }];
        }
        return [];
      }
      if (!uno || uno.id !== p.id || uno.ignorar) return [];
      const dx = p.x - uno.x;
      const dy = p.y - uno.y;
      if (uno.sigue || (Math.abs(dx) > TOLERANCIA_DEL_TOQUE && Math.abs(dy) < Math.abs(dx) * PENDIENTE)) {
        uno.sigue = true;
        return [{ tipo: "sigue", dx }];
      }
      return [];
    },
    soltar(p, o = {}) {
      if (!punteros.has(p.id)) return [];
      punteros.delete(p.id);
      if (pellizco) {
        if (punteros.size === 0) pellizco = null;
        return [];
      }
      if (!uno || uno.id !== p.id) return [];
      const g = uno;
      uno = null;
      const salida: Gesto[] = g.sigue ? [{ tipo: "suelta" }] : [];
      if (g.ignorar || o.cancelado) return salida;
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      if (Math.abs(dx) >= DESLIZAR_HORIZONTAL && Math.abs(dy) < Math.abs(dx) * PENDIENTE) salida.push({ tipo: "deslizar", sentido: dx < 0 ? "izquierda" : "derecha" });
      else if (dy >= DESLIZAR_ABAJO && Math.abs(dx) < dy * PENDIENTE) salida.push({ tipo: "deslizar", sentido: "abajo" });
      else if (Math.hypot(dx, dy) <= TOLERANCIA_DEL_TOQUE && !g.control) salida.push({ tipo: "toque", x: p.x, y: p.y });
      return salida;
    },
    rueda(deltaY, x, y, ahora) {
      if (ahora - rueda.ultima > PAUSA_DE_LA_RUEDA_MS) Object.assign(rueda, { suma: 0, hecho: false });
      rueda.ultima = ahora;
      if (rueda.hecho) return [];
      rueda.suma += deltaY;
      if (Math.abs(rueda.suma) <= RUEDA_DEL_PELLIZCO) return [];
      rueda.hecho = true;
      return [{ tipo: "pellizco", abre: rueda.suma < 0, x, y }];
    },
  };
}

// --- Qué hace cada gesto ----------------------------------------------------------------------------

/** Qué hay bajo el gesto. `cuerpo`: la caja del gráfico fuera de una opción (sus vacíos); `libre`: el resto de la lámina. */
export type BajoElGesto = "opcion" | "cuerpo" | "libre" | "fuera";

export type AccionDeGesto =
  | "menu"
  /** El menú de esfera en el punto tocado (un vacío del gráfico en foco o en dos gráficos). */
  | "esfera"
  | "foco"
  | "escena-completa"
  | "escena-siguiente"
  | "escena-anterior"
  | "grafico-siguiente"
  | "grafico-anterior"
  | "paso-atras"
  /** El dibujo cede un poco y regresa. */
  | "cede"
  | "nada";

export type ContextoDeGesto = {
  nivel: NivelDePresentar;
  bajo: BajoElGesto;
  /** Milisegundos desde el último cambio de pantalla. */
  desdeElCambio: number;
  /** Milisegundos desde el toque anterior en el cuerpo del gráfico en foco, o `null`. */
  desdeElToque: number | null;
  /** Hay gráfico a donde deslizar en ese sentido (foco sin tarjeta). */
  hayVecino: (sentido: 1 | -1) => boolean;
};

/** La tabla de la sección 5: qué hace cada gesto en cada nivel. */
export function accionDelGesto(g: Gesto, c: ContextoDeGesto): AccionDeGesto {
  switch (g.tipo) {
    case "toque": {
      if (c.bajo === "fuera") return "nada";
      // El segundo de un doble toque no cuenta: la pantalla acaba de cambiar bajo el dedo.
      if (c.desdeElCambio < SEGUNDO_TOQUE_MS) return "nada";
      if (c.bajo === "opcion") return "menu";
      // Un vacío del gráfico: en el guion lo pone en foco; en foco y en dos gráficos abre la esfera (prototipo de comparar).
      if (c.bajo === "cuerpo") {
        if (c.nivel !== "foco" && c.nivel !== "dos") return "foco";
        return c.desdeElToque !== null && c.desdeElToque < SEGUNDO_TOQUE_MS ? "escena-completa" : "esfera";
      }
      return c.nivel === "guion" ? "escena-siguiente" : "nada";
    }
    case "deslizar": {
      if (g.sentido === "abajo") return c.nivel === "guion" ? "nada" : "paso-atras";
      const sentido = g.sentido === "izquierda" ? 1 : -1;
      if (c.nivel === "guion") return sentido === 1 ? "escena-siguiente" : "escena-anterior";
      if (c.nivel === "foco" && c.hayVecino(sentido)) return sentido === 1 ? "grafico-siguiente" : "grafico-anterior";
      return "cede";
    }
    case "pellizco":
      if (g.abre) return c.nivel === "foco" ? "nada" : "foco";
      return c.nivel === "foco" || c.nivel === "dos" ? "escena-completa" : "nada";
    default:
      return "nada";
  }
}

/** Lo que el gráfico puede seguir al dedo, en unidades de lámina: con vecino, 96; sin él, cede 24. */
export const SEGUIR_CON_VECINO = 96;
export const SEGUIR_SIN_VECINO = 24;

/** Cuánto se corre el gráfico cuando el dedo va `dx` unidades de lámina. En el guion no sigue. */
export function desplazamientoAlSeguir(dx: number, c: Pick<ContextoDeGesto, "nivel" | "hayVecino">): number {
  if (c.nivel === "guion" || dx === 0) return 0;
  const sentido = dx < 0 ? 1 : -1;
  const libre = c.nivel === "foco" && c.hayVecino(sentido);
  return Math.sign(dx) * Math.min(libre ? SEGUIR_CON_VECINO : SEGUIR_SIN_VECINO, Math.abs(dx) * (libre ? 1 : 0.2));
}
