/**
 * Estado de la interfaz de Publicación (plan de construcción, E8). El estado duro vive en R: el resumen previo se
 * pide a `GET /paquete/resumen` cada vez que se abre la sección, y el archivo armado queda registrado como
 * entregable de la sesión. Aquí solo vive lo efímero: el último resumen, el diálogo de publicar con su avance y la
 * lista de los paquetes de esta sesión (zip o archivo HTML único).
 *
 * Enlace público (contrato de publicación en Cloudflare, 3.7): el destino elegido, el estado enmascarado de la
 * conexión (nunca el token), lo escrito en "Nombre del enlace" con la propuesta de R y la lista de enlaces, que
 * se vuelve a pedir a `GET /enlaces` (la cuenta y el registro del proyecto son la fuente de verdad).
 */

import { create } from "zustand";

import { apiTableroPaqueteResumen, apiTableroPublicados } from "../../../../api/dashboardTablero";
import {
  apiCloudflareConexion,
  apiTableroEnlaceNombre,
  apiTableroEnlaceRetirar,
  apiTableroEnlaces,
  conexionCompleta,
  type EstadoConexionCloudflare,
  type ListaDeEnlaces,
  type PropuestaDeNombre,
  type ResultadoDelEnlace,
} from "../../../../api/publicacionCloudflare";
import { errorLegible } from "../../../../components/entregables/generacionModelo";
import type { ArchivoEntregable } from "../../../../components/entregables/tipos";
import type { FormatoDelPaquete, PesoDelHtml, ResumenDelPaquete } from "../modelo/tipos";
import type { DestinoDePublicacion } from "./modeloEnlace";
import { htmlElegible } from "./modeloHtml";
import { mezclarPublicados } from "./publicadosDelProyecto";
import { siguienteAvance, type AvanceDelArmado } from "./modeloPublicacion";

export type FaseDelDialogo = "cerrado" | "revision" | "armando" | "resultado" | "error" | "cancelado";

export type Publicado = {
  id: string;
  titulo: string;
  archivo: ArchivoEntregable;
  /** ISO 8601 de cuando terminó el armado. */
  fecha: string;
  paginas: number;
  bloques: number;
  /** Combinaciones con al menos un filtro (`combinacionesDeFiltros`). */
  combinaciones: number;
  /** `false` si el zip salió sin la página que abre el tablero (la instalación no la incluye). */
  conVisor?: boolean;
  /** Con enlace público: la dirección publicada y si respondió al comprobarla. */
  enlace?: ResultadoDelEnlace;
  /** Carpeta comprimida o archivo HTML único; sin el dato, zip. */
  formato?: FormatoDelPaquete;
  /** Con el archivo HTML único: su peso real y si pasa el umbral del aviso. */
  html?: PesoDelHtml | null;
  /** `false`: el motor ya no encuentra el archivo o no lee su índice. */
  disponible?: boolean;
  /** El tablero tiene una revisión posterior a la del archivo. */
  desactualizado?: boolean;
};

export type FalloDelArmado = { codigo: string | null; causa: string };

export type Carga = "inicial" | "cargando" | "listo" | "error";

/** "Nombre del enlace": lo escrito, la propuesta de R y si se está pidiendo. */
export type NombreDelEnlace = {
  escrito: string;
  propuesta: PropuestaDeNombre | null;
  consultando: boolean;
  /** "Publicar con otro nombre": se deja el enlace que el tablero ya tiene y se escribe uno nuevo. */
  otro: boolean;
  /** Enlace que el tablero ya tiene, leído al abrir la revisión. */
  actual: PropuestaDeNombre | null;
};

type Estado = {
  cargaDelResumen: "inicial" | "cargando" | "listo" | "error";
  resumen: ResumenDelPaquete | null;
  errorDelResumen: string | null;
  dialogo: FaseDelDialogo;
  avance: AvanceDelArmado | null;
  fallo: FalloDelArmado | null;
  ultimo: Publicado | null;
  publicados: Publicado[];
  /** `proyecto`: la lista incluye lo que sigue en Entregables/Dashboard; `sesion`: sin proyecto guardado. */
  alcanceDePublicados: "sesion" | "proyecto";
  /** La primera lectura de la carpeta: mientras dura no se sabe cuántos hay ni si son de la sesión o del proyecto. */
  cargaDePublicados: Carga;
  destino: DestinoDePublicacion;
  /** Destino de la publicación en curso o de la última: decide etapas, fallos y resultado. */
  destinoEnCurso: DestinoDePublicacion;
  /** Nombre con que se lanzó la última publicación con enlace, para reintentar. */
  nombreEnCurso: string | null;
  reemplazarEnCurso: boolean;
  cargaDeConexion: Carga;
  conexion: EstadoConexionCloudflare | null;
  nombre: NombreDelEnlace;
  cargaDeEnlaces: Carga;
  enlaces: ListaDeEnlaces | null;
  errorDeEnlaces: string | null;
  cargarResumen: () => Promise<void>;
  cargarConexion: () => Promise<void>;
  elegirDestino: (d: DestinoDePublicacion) => void;
  /** Lee el enlace que el tablero ya tiene (sin texto escrito). */
  cargarNombreActual: () => Promise<void>;
  /** Lo escrito en el campo; la propuesta se pide un momento después de dejar de escribir. */
  escribirNombre: (texto: string) => void;
  consultarNombre: (texto: string) => Promise<void>;
  publicarConOtroNombre: () => void;
  usarNombreActual: () => void;
  /** "Reemplazar" en Publicados: abre la revisión con ese enlace. */
  reemplazarEnlace: (nombre: string) => Promise<void>;
  empezarEnlace: (nombre: string, reemplazar: boolean) => void;
  cargarEnlaces: () => Promise<void>;
  /** Pide al motor los paquetes de la sesión y los que siguen junto al proyecto (publicadosDelProyecto.ts). */
  cargarPublicados: () => Promise<void>;
  retirarEnlace: (nombre: string) => Promise<{ ok: true } | { ok: false; causa: string }>;
  abrirRevision: () => void;
  cerrarDialogo: () => void;
  /** Empieza el armado del paquete en el formato elegido (zip o archivo HTML único). */
  empezar: (formato?: FormatoDelPaquete) => void;
  avanzar: (mensaje: string | null | undefined) => void;
  terminar: (publicado: Publicado) => void;
  fallar: (fallo: FalloDelArmado) => void;
  cancelar: () => void;
  reiniciar: () => void;
};

const INICIAL = {
  cargaDelResumen: "inicial" as const,
  resumen: null,
  errorDelResumen: null,
  dialogo: "cerrado" as const,
  avance: null,
  fallo: null,
  ultimo: null,
  publicados: [] as Publicado[],
  alcanceDePublicados: "sesion" as "sesion" | "proyecto",
  cargaDePublicados: "inicial" as Carga,
  destino: "zip" as DestinoDePublicacion,
  destinoEnCurso: "zip" as DestinoDePublicacion,
  nombreEnCurso: null,
  reemplazarEnCurso: false,
  cargaDeConexion: "inicial" as Carga,
  conexion: null,
  nombre: { escrito: "", propuesta: null, consultando: false, otro: false, actual: null } as NombreDelEnlace,
  cargaDeEnlaces: "inicial" as Carga,
  enlaces: null,
  errorDeEnlaces: null,
};

let pedido = 0;
let pedidoDeNombre = 0;
let pedidoDeEnlaces = 0;
let pedidoDePublicados = 0;
let esperaDeNombre: ReturnType<typeof setTimeout> | null = null;
/** Pausa tras la última tecla antes de pedir la propuesta del nombre. */
export const ESPERA_DEL_NOMBRE_MS = 250;

const causaDe = (e: unknown) => errorLegible(e).causa;

export const usePublicacionStore = create<Estado>((set, get) => ({
  ...INICIAL,
  cargarResumen: async () => {
    const mio = ++pedido;
    set({ cargaDelResumen: "cargando", errorDelResumen: null });
    try {
      const resumen = await apiTableroPaqueteResumen();
      // Sin archivo HTML posible (sin página de lectura o el resumen cortó antes), el destino vuelve al zip.
      if (mio === pedido) set((s) => ({ resumen, cargaDelResumen: "listo", destino: s.destino === "html" && !htmlElegible(resumen) ? "zip" : s.destino }));
    } catch (e) {
      if (mio === pedido) set({ cargaDelResumen: "error", errorDelResumen: e instanceof Error && e.message ? causaDe(e) : "El motor no respondió." });
    }
  },
  cargarConexion: async () => {
    // Al volver a pedirla se conserva la que ya se sabía: la revisión no parpadea mientras llega.
    if (!get().conexion) set({ cargaDeConexion: "cargando" });
    try {
      const conexion = await apiCloudflareConexion();
      // Sin conexión completa el enlace no se puede elegir: el destino vuelve al zip. Los demás destinos se quedan.
      set((s) => ({ conexion, cargaDeConexion: "listo", destino: s.destino === "enlace" && !conexionCompleta(conexion) ? "zip" : s.destino }));
    } catch {
      set((s) => ({ cargaDeConexion: s.conexion ? s.cargaDeConexion : "error" }));
    }
  },
  elegirDestino: (destino) => set({ destino }),
  cargarNombreActual: async () => {
    const mio = ++pedidoDeNombre;
    try {
      const p = await apiTableroEnlaceNombre(null);
      if (mio !== pedidoDeNombre) return;
      const actual = p.ocupadoPor === "este_tablero" && p.nombre ? p : null;
      set((s) => ({ nombre: { ...s.nombre, actual, otro: actual ? s.nombre.otro : false } }));
    } catch {
      // Sin respuesta se escribe un nombre nuevo, como si el tablero no tuviera enlace.
    }
  },
  escribirNombre: (texto) => {
    if (esperaDeNombre) clearTimeout(esperaDeNombre);
    const vacio = !texto.trim();
    set((s) => ({ nombre: { ...s.nombre, escrito: texto, consultando: !vacio, ...(vacio ? { propuesta: null } : {}) } }));
    if (vacio) {
      pedidoDeNombre += 1;
      return;
    }
    esperaDeNombre = setTimeout(() => void get().consultarNombre(texto), ESPERA_DEL_NOMBRE_MS);
  },
  consultarNombre: async (texto) => {
    const mio = ++pedidoDeNombre;
    set((s) => ({ nombre: { ...s.nombre, consultando: true } }));
    try {
      const propuesta = await apiTableroEnlaceNombre(texto);
      if (mio === pedidoDeNombre) set((s) => ({ nombre: { ...s.nombre, propuesta, consultando: false } }));
    } catch (e) {
      if (mio === pedidoDeNombre) {
        set((s) => ({ nombre: { ...s.nombre, consultando: false, propuesta: { nombre: null, valido: false, motivo: causaDe(e), ocupadoPor: null, url: null } } }));
      }
    }
  },
  publicarConOtroNombre: () => set((s) => ({ nombre: { ...s.nombre, otro: true, escrito: "", propuesta: null, consultando: false } })),
  usarNombreActual: () => set((s) => ({ nombre: { ...s.nombre, otro: false, escrito: "", propuesta: null, consultando: false } })),
  reemplazarEnlace: async (nombre) => {
    set((s) => ({ destino: "enlace", dialogo: "revision", fallo: null, avance: null, nombre: { ...s.nombre, otro: false, escrito: "", propuesta: null } }));
    const mio = ++pedidoDeNombre;
    try {
      const p = await apiTableroEnlaceNombre(nombre);
      if (mio === pedidoDeNombre && p.ocupadoPor === "este_tablero") set((s) => ({ nombre: { ...s.nombre, actual: p } }));
    } catch {
      // La revisión vuelve a pedir el enlace actual al abrirse.
    }
  },
  empezarEnlace: (nombre, reemplazar) => set({ dialogo: "armando", avance: null, fallo: null, destinoEnCurso: "enlace", nombreEnCurso: nombre, reemplazarEnCurso: reemplazar }),
  cargarPublicados: async () => {
    const mio = ++pedidoDePublicados;
    // Al volver a leer queda a la vista la lista que ya se tenía.
    if (get().cargaDePublicados !== "listo") set({ cargaDePublicados: "cargando" });
    try {
      const lista = await apiTableroPublicados();
      if (mio !== pedidoDePublicados) return;
      set((s) => ({ publicados: mezclarPublicados(s.publicados, lista), alcanceDePublicados: lista.alcance === "proyecto" ? "proyecto" : "sesion", cargaDePublicados: "listo" }));
    } catch {
      if (mio === pedidoDePublicados) set({ cargaDePublicados: "error" });
      // Sin la lista del motor queda la de la sesión: la pestaña sigue mostrando lo armado aquí.
    }
  },
  cargarEnlaces: async () => {
    const mio = ++pedidoDeEnlaces;
    set({ cargaDeEnlaces: "cargando", errorDeEnlaces: null });
    try {
      const enlaces = await apiTableroEnlaces();
      if (mio === pedidoDeEnlaces) set({ enlaces, cargaDeEnlaces: "listo" });
    } catch (e) {
      if (mio === pedidoDeEnlaces) set({ cargaDeEnlaces: "error", errorDeEnlaces: causaDe(e) });
    }
  },
  retirarEnlace: async (nombre) => {
    try {
      await apiTableroEnlaceRetirar(nombre);
      await get().cargarEnlaces();
      return { ok: true };
    } catch (e) {
      return { ok: false, causa: causaDe(e) };
    }
  },
  abrirRevision: () => set({ dialogo: "revision", fallo: null, avance: null }),
  cerrarDialogo: () => {
    // Mientras se arma no se cierra: se cancela con su botón.
    if (get().dialogo === "armando") return;
    set({ dialogo: "cerrado" });
  },
  empezar: (formato = "zip") => set({ dialogo: "armando", avance: null, fallo: null, destinoEnCurso: formato, nombreEnCurso: null }),
  avanzar: (mensaje) => set((s) => ({ avance: siguienteAvance(s.avance, mensaje) })),
  terminar: (publicado) => set((s) => ({ dialogo: "resultado", ultimo: publicado, publicados: [publicado, ...s.publicados] })),
  fallar: (fallo) => set({ dialogo: "error", fallo }),
  cancelar: () => set({ dialogo: "cancelado" }),
  reiniciar: () => {
    pedido += 1;
    pedidoDeNombre += 1;
    pedidoDeEnlaces += 1;
    pedidoDePublicados += 1;
    if (esperaDeNombre) clearTimeout(esperaDeNombre);
    esperaDeNombre = null;
    set({ ...INICIAL, publicados: [] });
  },
}));
