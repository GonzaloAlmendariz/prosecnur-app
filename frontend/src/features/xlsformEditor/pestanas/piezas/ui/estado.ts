// Estado efímero del armador: hueco elegido, pieza recién puesta, menú o ayuda abiertos, búsqueda de la paleta,
// arrastre, avisos y el historial para deshacer. El árbol no vive aquí: llega por props y sale por `onCambio`.
import type { ClavePieza, Ruta } from "../tipos";
import type { Raices } from "./arbol";

export const TOPE_HISTORIAL = 60;

export type Arrastre = { forma: "bool" | "val"; mover: boolean };

export type EstadoUi = {
  sel: Ruta | null;
  /** Clave (ruta unida por puntos) de la pieza que acaba de entrar, para su animación. */
  nuevo: string | null;
  /** Clave del desplegable abierto. */
  menu: string | null;
  ayuda: ClavePieza | null;
  buscar: string;
  verPreguntas: boolean;
  aviso: string | null;
  anuncio: string;
  /** "Se exige solo cuando" agregado y todavía sin pieza. */
  exigir: boolean;
  saliendo: string | null;
  arrastre: Arrastre | null;
  historial: Raices[];
  /** Cambios del mismo grupo (arrastrar una cifra, marcar varias opciones) se deshacen juntos. */
  grupo: string | null;
};

export const estadoInicial = (exigir = false): EstadoUi => ({
  sel: null, nuevo: null, menu: null, ayuda: null, buscar: "", verPreguntas: false, aviso: null, anuncio: "",
  exigir, saliendo: null, arrastre: null, historial: [], grupo: null,
});

export type Accion =
  | { t: "elegir"; ruta: Ruta | null }
  | { t: "colocado"; destino: string; siguiente: Ruta | null }
  | { t: "nuevoVisto" }
  | { t: "menu"; clave: string | null }
  | { t: "ayuda"; k: ClavePieza | null }
  | { t: "buscar"; texto: string }
  | { t: "verPreguntas" }
  | { t: "aviso"; texto: string | null }
  | { t: "anuncio"; texto: string }
  | { t: "exigir"; si: boolean }
  | { t: "saliendo"; clave: string | null }
  | { t: "arrastre"; a: Arrastre | null }
  | { t: "registrar"; previo: Raices; grupo?: string }
  | { t: "deshecho" };

export function reducir(s: EstadoUi, a: Accion): EstadoUi {
  switch (a.t) {
    case "elegir":
      return { ...s, sel: a.ruta, aviso: null };
    case "colocado":
      return { ...s, sel: a.siguiente, nuevo: a.destino, aviso: null };
    case "nuevoVisto":
      return s.nuevo === null ? s : { ...s, nuevo: null };
    case "menu":
      return { ...s, menu: a.clave, ayuda: a.clave ? null : s.ayuda };
    case "ayuda":
      return { ...s, ayuda: a.k, menu: a.k ? null : s.menu };
    case "buscar":
      return { ...s, buscar: a.texto };
    case "verPreguntas":
      return { ...s, verPreguntas: !s.verPreguntas };
    case "aviso":
      return { ...s, aviso: a.texto };
    case "anuncio":
      return { ...s, anuncio: a.texto };
    case "exigir":
      return { ...s, exigir: a.si, sel: a.si ? ["cuando"] : s.sel && s.sel[0] === "cuando" ? null : s.sel };
    case "saliendo":
      return { ...s, saliendo: a.clave };
    case "arrastre":
      return { ...s, arrastre: a.a, aviso: a.a ? s.aviso : null };
    case "registrar": {
      if (a.grupo && a.grupo === s.grupo) return s;
      const historial = [...s.historial, a.previo].slice(-TOPE_HISTORIAL);
      return { ...s, historial, grupo: a.grupo ?? null };
    }
    case "deshecho":
      // Un aviso o una nota hablaban del cambio que se deshizo: ya no aplican.
      return { ...s, historial: s.historial.slice(0, -1), grupo: null, sel: null, menu: null, aviso: null };
  }
}
