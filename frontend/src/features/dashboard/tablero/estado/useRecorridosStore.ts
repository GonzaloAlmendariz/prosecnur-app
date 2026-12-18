/**
 * Estado efímero de la sección Recorridos (plan de construcción, sección 3.5): qué
 * escena se vio por última vez en cada recorrido, si alguna escena visible espera sus
 * cifras (la readiness de la vista) y, en el armado, qué grupos del panel están
 * abiertos, qué bloque o elemento se eligió en el escenario, el texto que se escribe sin
 * guardar todavía y el quinto bloque que pide la vista general. El documento, con sus recorridos, vive en `useTableroStore` y se edita
 * con las operaciones puras de `modelo/operacionesDeRecorridos.ts`, que pasan por su
 * historial y su guardado por lotes; aquí no hay historial propio.
 *
 * Las reglas que deciden qué recorrido y qué lámina se abren son puras
 * (`recorridoElegido`, `laminaElegida`) y las prueba `useRecorridosStore.test.ts`.
 */

import { create } from "zustand";

import type { Paso, Recorrido, Tablero } from "../modelo/tipos";

/** La dirección normaliza los ids (minúsculas, guion bajo a guion): se compara por esa forma. */
export const comoEnLaDireccion = (id: string): string => id.trim().toLowerCase().replace(/_/g, "-");

const mismoId = (id: string, pedido: string | null | undefined) =>
  pedido !== null && pedido !== undefined && (id === pedido || comoEnLaDireccion(id) === comoEnLaDireccion(pedido));

/**
 * El recorrido que se abre: el que nombra la dirección (`pestana`), o el primero. `retirado`:
 * la dirección pedía uno que ya no existe y la vista lo dice en vez de cambiar en silencio.
 */
export function recorridoElegido(t: Pick<Tablero, "recorridos">, pestana: string | null | undefined): { recorrido: Recorrido | null; retirado: boolean } {
  const primero = t.recorridos[0] ?? null;
  if (!pestana) return { recorrido: primero, retirado: false };
  const encontrado = t.recorridos.find((r) => mismoId(r.id, pestana));
  return encontrado ? { recorrido: encontrado, retirado: false } : { recorrido: primero, retirado: primero !== null };
}

/** La lámina que se abre: la de `foco`, la última vista en ese recorrido o la primera. */
export function laminaElegida(recorrido: Recorrido | null, foco: string | null | undefined, ultima: string | null | undefined): Paso | null {
  if (!recorrido || !recorrido.pasos.length) return null;
  return (
    recorrido.pasos.find((p) => mismoId(p.id, foco)) ??
    recorrido.pasos.find((p) => mismoId(p.id, ultima)) ??
    recorrido.pasos[0]
  );
}

export type ModoDeGaleria = "cambiar" | "nueva";

/** Grupos del panel de la escena (prototipo, `armar.js`): los cinco primeros abren de partida. */
export const GRUPOS_DEL_PANEL = ["encuadre", "composicion", "texto", "elementos", "estado", "movimiento", "nota"] as const;
export type GrupoDelPanel = (typeof GRUPOS_DEL_PANEL)[number];
/** Grupos del formato del recorrido (`recorridos/PanelDelFormato.tsx`): abren todos de partida. */
export const GRUPOS_DEL_FORMATO = ["forma", "creditos", "estilo", "paleta", "patron", "revision"] as const;
export type GrupoDelFormato = (typeof GRUPOS_DEL_FORMATO)[number];
/** Cualquier grupo plegable del panel de la derecha, de la escena o del formato. */
export type GrupoPlegable = GrupoDelPanel | GrupoDelFormato;
const ABIERTOS_DE_PARTIDA: Readonly<Record<GrupoPlegable, boolean>> = {
  forma: true,
  creditos: true,
  estilo: true,
  paleta: true,
  patron: true,
  revision: true,
  encuadre: true,
  composicion: true,
  texto: true,
  elementos: true,
  estado: true,
  movimiento: false,
  nota: false,
};

/** Lo elegido en el escenario de una escena: un bloque (por la clave de su entrada) o un elemento. */
export type EleccionEnEscena = { paso: string; tipo: "bloque" | "elemento"; clave: string };

/** Texto que se escribe y aún no se guarda: el escenario lo dibuja mientras tanto (un paso de deshacer al salir). */
export type Borrador = { paso: string; campo: "titular" | "apoyo"; texto: string };

/** El quinto bloque que se pidió en el encuadre: la escena ofrece pasar a la vista general. */
export type PedidoDeVistaGeneral = { paso: string; bloque: string };

/**
 * "Explorar el tablero" desde una lámina: la dirección a la que se vuelve (el recorrido, la
 * lámina y, si se presentaba, la presentación) y el número de la lámina, que dice la barra.
 */
export type Exploracion = { volverA: string; indice: number };

type RecorridosState = {
  /** Última lámina vista en cada recorrido, por id del recorrido. */
  ultimaLamina: Record<string, string>;
  /** La galería de maquetas cambia la maqueta de la lámina elegida o agrega una lámina nueva después de ella. */
  modoGaleria: ModoDeGaleria;
  /** Alguna lámina visible espera sus cifras de R. */
  calculando: boolean;
  /** El recorrido abierto por última vez: "Grabar paso" agrega ahí la lámina. */
  ultimoRecorrido: string | null;
  /** Se exploraba el tablero desde una lámina: la barra "Volver a la lámina" lo dice. */
  explorando: Exploracion | null;
  /** Grupos abiertos del panel de la escena; se conservan al pasar de una escena a otra. */
  gruposAbiertos: Record<GrupoPlegable, boolean>;
  eleccion: EleccionEnEscena | null;
  borrador: Borrador | null;
  pedidoDeVistaGeneral: PedidoDeVistaGeneral | null;
  /** Escena cuyo titular no cabe en dos líneas ni con el escalón menor (lo mide el escenario). */
  titularLargo: string | null;
  alternarGrupo: (grupo: GrupoPlegable, abierto?: boolean) => void;
  elegirEnEscena: (eleccion: EleccionEnEscena | null) => void;
  escribirBorrador: (borrador: Borrador | null) => void;
  pedirVistaGeneral: (pedido: PedidoDeVistaGeneral | null) => void;
  marcarTitularLargo: (paso: string, largo: boolean) => void;
  recordarLamina: (recorrido: string, paso: string) => void;
  explorar: (exploracion: Exploracion | null) => void;
  elegirModoGaleria: (modo: ModoDeGaleria) => void;
  ponerCalculando: (calculando: boolean) => void;
  /** Proyecto o sesión nuevos: lo recordado no vale. */
  reiniciar: () => void;
};

const INICIAL = {
  ultimaLamina: {} as Record<string, string>,
  modoGaleria: "cambiar" as ModoDeGaleria,
  calculando: false,
  ultimoRecorrido: null as string | null,
  explorando: null as Exploracion | null,
  gruposAbiertos: { ...ABIERTOS_DE_PARTIDA },
  eleccion: null as EleccionEnEscena | null,
  borrador: null as Borrador | null,
  pedidoDeVistaGeneral: null as PedidoDeVistaGeneral | null,
  titularLargo: null as string | null,
};

const mismaEleccion = (a: EleccionEnEscena | null, b: EleccionEnEscena | null) =>
  a === b || (a !== null && b !== null && a.paso === b.paso && a.tipo === b.tipo && a.clave === b.clave);

export const useRecorridosStore = create<RecorridosState>((set) => ({
  ...INICIAL,
  recordarLamina: (recorrido, paso) =>
    set((s) =>
      s.ultimaLamina[recorrido] === paso && s.ultimoRecorrido === recorrido
        ? s
        : { ultimaLamina: { ...s.ultimaLamina, [recorrido]: paso }, ultimoRecorrido: recorrido },
    ),
  explorar: (explorando) => set({ explorando }),
  elegirModoGaleria: (modoGaleria) => set((s) => (s.modoGaleria === modoGaleria ? s : { modoGaleria })),
  ponerCalculando: (calculando) => set((s) => (s.calculando === calculando ? s : { calculando })),
  alternarGrupo: (grupo, abierto) =>
    set((s) => {
      const valor = abierto ?? !s.gruposAbiertos[grupo];
      return s.gruposAbiertos[grupo] === valor ? s : { gruposAbiertos: { ...s.gruposAbiertos, [grupo]: valor } };
    }),
  elegirEnEscena: (eleccion) => set((s) => (mismaEleccion(s.eleccion, eleccion) ? s : { eleccion })),
  escribirBorrador: (borrador) => set({ borrador }),
  pedirVistaGeneral: (pedidoDeVistaGeneral) => set({ pedidoDeVistaGeneral }),
  marcarTitularLargo: (paso, largo) =>
    set((s) => {
      const titularLargo = largo ? paso : s.titularLargo === paso ? null : s.titularLargo;
      return titularLargo === s.titularLargo ? s : { titularLargo };
    }),
  reiniciar: () => set({ ...INICIAL, ultimaLamina: {}, gruposAbiertos: { ...ABIERTOS_DE_PARTIDA } }),
}));
