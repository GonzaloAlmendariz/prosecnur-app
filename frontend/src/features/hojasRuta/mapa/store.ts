import { create } from "zustand";
import type { HojasRutaAgeRange, HojasRutaAgeRangeMode, HojasRutaAgeRangeScope } from "../../../api/hojasRuta";
import type { BorradorSorteo } from "./manzanas/sorteo";
import type { BorradorMuestra } from "./muestra/desdeConfig";
import type { EscenarioMuestra } from "./muestra/repartos";
import type { CapaLienzo } from "./lienzo/LienzoMapa";
import type { CapaDistritos } from "./territorio/capaDistritos";
import type { CapaDentro } from "./territorio/capaDentro";
import { mismoFoco, type FocoDistrito } from "./territorio/focoDistrito";

/**
 * Estado efímero de la página del lienzo (ADR 0114): lo que el usuario va
 * eligiendo y no se guarda hasta confirmar. Lo duro (territorios confirmados,
 * salidas del motor) vive en el backend.
 */
type EstadoLienzo = {
  /** Distritos en borrador; `null` = igual a los confirmados (no hay cambios). */
  borrador: string[] | null;
  busquedaDistrito: string;
  soloElegidos: boolean;
  distritoBajoCursor: string | null;
  /** La titular bajo el cursor en Selección (rótulo junto al cursor). */
  umpBajoCursor: string | null;
  /** La manzana bajo el cursor en Manzanas (rótulo junto al cursor). */
  manzanaBajoCursor: string | null;
  /** Rangos de edad en edición; `null` = los de la configuración. */
  rangosBorrador: HojasRutaAgeRange[] | null;
  setRangosBorrador: (next: HojasRutaAgeRange[] | null) => void;
  /** Modo de los rangos (manual o cortes) y su base, sin aplicar hasta calcular la matriz (B28). */
  cortesBorrador: { modo: HojasRutaAgeRangeMode; base: HojasRutaAgeRangeScope } | null;
  setCortesBorrador: (next: { modo: HojasRutaAgeRangeMode; base: HojasRutaAgeRangeScope } | null) => void;
  /** Parche sobre la configuración de Muestra; `null` = sin cambios. */
  muestraBorrador: BorradorMuestra | null;
  setMuestraBorrador: (next: BorradorMuestra | null) => void;
  /** Parámetros del sorteo en edición; `null` = los guardados. */
  sorteoBorrador: BorradorSorteo | null;
  setSorteoBorrador: (next: BorradorSorteo | null) => void;
  /** Vértices (en el mundo del lienzo) del área que se está dibujando; `null` = no se dibuja. */
  dibujoArea: [number, number][] | null;
  setDibujoArea: (v: [number, number][] | null) => void;
  soloPorRevisar: boolean;
  setSoloPorRevisar: (v: boolean) => void;
  /** Territorio: zona de Lima que filtra la lista (no selecciona). */
  zonaFiltro: string | null;
  setZonaFiltro: (zona: string | null) => void;
  /** Territorio: distrito cuya ficha se ve en el inspector (clic en el mapa; no selecciona). */
  distritoEnfocado: string | null;
  /** Atlas de Territorio: la ciudad cuya tarjeta se ve en el inspector (dirección A). */
  ciudadEnfocada: string | null;
  setCiudadEnfocada: (codigo: string | null) => void;
  /** Atlas: departamento enfocado (zoom a sus ciudades); null = todo el Perú. */
  departamentoEnfocado: string | null;
  setDepartamentoEnfocado: (nombre: string | null) => void;
  setDistritoEnfocado: (ubigeo: string | null) => void;
  /** Manzanas y Selección: la manzana cuya ficha se ve, cualquiera, no sólo una titular (paridad §7). */
  manzanaEnfocada: string | null;
  setManzanaEnfocada: (id: string | null) => void;
  /** Capa de las manzanas en Territorio, Manzanas y Selección (brecha B7). */
  capaMapa: CapaLienzo;
  /** Capa de los distritos de la ciudad abierta en el atlas de Territorio: población, viviendas o NSE. */
  capaDistritos: CapaDistritos;
  setCapaDistritos: (capa: CapaDistritos) => void;
  /** Vista de distrito (`distrito=` en la URL): la capa elegida dentro; null hasta elegir una (abre "Calles"). */
  capaDentro: CapaDentro | null;
  setCapaDentro: (capa: CapaDentro) => void;
  /** Vista de distrito: la vía señalada en la lista (se resalta en el mapa) y la encuadrada con un clic. */
  viaResaltada: string | null;
  setViaResaltada: (clave: string | null) => void;
  viaEncuadrada: string | null;
  setViaEncuadrada: (clave: string | null) => void;
  /** Vista de distrito: la zona, manzana o tramo de viviendas señalado en el panel (se resalta) y el encuadrado con un clic. */
  resaltadoDistrito: FocoDistrito | null;
  setResaltadoDistrito: (foco: FocoDistrito | null) => void;
  encuadreDistrito: FocoDistrito | null;
  setEncuadreDistrito: (foco: FocoDistrito | null) => void;
  /** Atlas: el distrito cuyas manzanas se ven (la vista más profunda del atlas); null, sólo el distrito. */
  manzanasDistrito: string | null;
  setManzanasDistrito: (ubigeo: string | null) => void;
  /** Cajón inferior de Población (brecha B17/B29): la matriz entera, fuera del inspector. */
  cajonPoblacion: "matriz" | "pct" | null;
  setCajonPoblacion: (v: "matriz" | "pct" | null) => void;
  /** Cajón inferior de Muestra (B17): las cuotas por distrito, rango y sexo. */
  cajonMuestra: boolean;
  /** Escenarios de tamaño guardados para comparar (B32); viven mientras el proyecto está abierto. */
  escenariosMuestra: EscenarioMuestra[];
  setEscenariosMuestra: (v: EscenarioMuestra[]) => void;
  setCajonMuestra: (v: boolean) => void;
  setCapaMapa: (capa: CapaLienzo) => void;
  busquedaUmp: string;
  setBusquedaUmp: (texto: string) => void;
  setBorrador: (next: string[] | null) => void;
  setBusquedaDistrito: (texto: string) => void;
  setSoloElegidos: (valor: boolean) => void;
  setDistritoBajoCursor: (ubigeo: string | null) => void;
  setUmpBajoCursor: (id: string | null) => void;
  setManzanaBajoCursor: (id: string | null) => void;
  reiniciar: () => void;
};

const INICIAL = { borrador: null, busquedaDistrito: "", soloElegidos: false, distritoBajoCursor: null, umpBajoCursor: null as string | null, manzanaBajoCursor: null as string | null, rangosBorrador: null, muestraBorrador: null, sorteoBorrador: null, dibujoArea: null, soloPorRevisar: false, busquedaUmp: "", capaMapa: "manzanas" as CapaLienzo, capaDistritos: "distritos" as CapaDistritos, capaDentro: null as CapaDentro | null, viaResaltada: null as string | null, viaEncuadrada: null as string | null, resaltadoDistrito: null as FocoDistrito | null, encuadreDistrito: null as FocoDistrito | null, manzanasDistrito: null as string | null, zonaFiltro: null as string | null, distritoEnfocado: null as string | null, ciudadEnfocada: null as string | null, departamentoEnfocado: null as string | null, manzanaEnfocada: null as string | null, cajonPoblacion: null as "matriz" | "pct" | null, cajonMuestra: false, escenariosMuestra: [] as EscenarioMuestra[], cortesBorrador: null as { modo: HojasRutaAgeRangeMode; base: HojasRutaAgeRangeScope } | null };

export const useLienzoHojasRuta = create<EstadoLienzo>((set) => ({
  ...INICIAL,
  setBorrador: (borrador) => set({ borrador }),
  setRangosBorrador: (rangosBorrador) => set({ rangosBorrador }),
  setCortesBorrador: (cortesBorrador) => set({ cortesBorrador }),
  setMuestraBorrador: (muestraBorrador) => set({ muestraBorrador }),
  setSorteoBorrador: (sorteoBorrador) => set({ sorteoBorrador }),
  setDibujoArea: (dibujoArea) => set({ dibujoArea }),
  setSoloPorRevisar: (soloPorRevisar) => set({ soloPorRevisar }),
  setCapaMapa: (capaMapa) => set({ capaMapa }),
  setCapaDistritos: (capaDistritos) => set({ capaDistritos }),
  setManzanasDistrito: (manzanasDistrito) => set({ manzanasDistrito }),
  setCapaDentro: (capaDentro) => set({ capaDentro }),
  setViaResaltada: (viaResaltada) => set((s) => (s.viaResaltada === viaResaltada ? s : { viaResaltada })),
  setViaEncuadrada: (viaEncuadrada) => set({ viaEncuadrada }),
  setResaltadoDistrito: (resaltadoDistrito) => set((s) => (mismoFoco(s.resaltadoDistrito, resaltadoDistrito) ? s : { resaltadoDistrito })),
  setEncuadreDistrito: (encuadreDistrito) => set({ encuadreDistrito }),
  setCajonPoblacion: (cajonPoblacion) => set({ cajonPoblacion }),
  setCajonMuestra: (cajonMuestra) => set({ cajonMuestra }),
  setEscenariosMuestra: (escenariosMuestra) => set({ escenariosMuestra }),
  setZonaFiltro: (zonaFiltro) => set({ zonaFiltro }),
  setDistritoEnfocado: (distritoEnfocado) => set({ distritoEnfocado }),
  // Otra ciudad (o ninguna): la ficha del distrito de la anterior se cierra.
  setCiudadEnfocada: (ciudadEnfocada) => set({ ciudadEnfocada, distritoEnfocado: null, manzanasDistrito: null }),
  setDepartamentoEnfocado: (departamentoEnfocado) => set({ departamentoEnfocado }),
  setManzanaEnfocada: (manzanaEnfocada) => set({ manzanaEnfocada }),
  setBusquedaUmp: (busquedaUmp) => set({ busquedaUmp }),
  setBusquedaDistrito: (busquedaDistrito) => set({ busquedaDistrito }),
  setSoloElegidos: (soloElegidos) => set({ soloElegidos }),
  setDistritoBajoCursor: (distritoBajoCursor) => set((s) => (s.distritoBajoCursor === distritoBajoCursor ? s : { distritoBajoCursor })),
  setUmpBajoCursor: (umpBajoCursor) => set((s) => (s.umpBajoCursor === umpBajoCursor ? s : { umpBajoCursor })),
  setManzanaBajoCursor: (manzanaBajoCursor) => set((s) => (s.manzanaBajoCursor === manzanaBajoCursor ? s : { manzanaBajoCursor })),
  reiniciar: () => set(INICIAL),
}));
