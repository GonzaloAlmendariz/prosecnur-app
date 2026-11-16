import { create } from "zustand";
import type { VistaDeManzana } from "../avance/exploracionModel";
import type { EstadoDeUmp } from "../avance/faltanteModel";
import type { FiltroDelDistrito } from "./modeloRecorrido";

/**
 * Estado de interfaz de Avance › Recorrido por GPS: efímero, no del proyecto.
 * El nivel (campo, distrito, UMP) y la tabla sí son dirección (`foco` y
 * `panel=tabla`); esto es lo que se elige dentro de un nivel.
 *
 * `t` es el momento de la reproducción (0 a 1; 1 es el corte entero): avanza
 * de a un formulario (`k / n`), así que la vista se rehace una vez por
 * formulario y no en cada cuadro.
 */

export type CapaDeZona = "avance" | "ocurrencias";
export type CapaDeUmp = "recorrido" | "estado" | "cuota";

type EstadoDelRecorrido = {
  capaDeZona: CapaDeZona;
  capaDeUmp: CapaDeUmp;
  /** Titular, reemplazo o ambas; `null` deja la que corresponde a la UMP. */
  vista: VistaDeManzana | null;
  soloLosQueCuentan: boolean;
  filtro: FiltroDelDistrito;
  busqueda: string;
  /** Estados de UMP apagados desde la leyenda del distrito. */
  ocultos: readonly EstadoDeUmp[];
  caso: string | null;
  t: number;
  reproduciendo: boolean;
  setCapaDeZona: (capa: CapaDeZona) => void;
  setCapaDeUmp: (capa: CapaDeUmp) => void;
  setVista: (vista: VistaDeManzana) => void;
  setSoloLosQueCuentan: (valor: boolean) => void;
  setFiltro: (filtro: FiltroDelDistrito) => void;
  setBusqueda: (texto: string) => void;
  alternarOculto: (estado: EstadoDeUmp) => void;
  setCaso: (id: string | null) => void;
  setT: (t: number) => void;
  setReproduciendo: (valor: boolean) => void;
  /**
   * Al entrar a una UMP: capa Cuota, la vista de su manzana en uso y el corte
   * entero. `formulario` (el pedido por la dirección) queda elegido.
   */
  entrarAUmp: (formulario?: string | null) => void;
};

export const useRecorrido = create<EstadoDelRecorrido>()((set) => ({
  capaDeZona: "avance",
  capaDeUmp: "cuota",
  vista: null,
  soloLosQueCuentan: false,
  filtro: "todas",
  busqueda: "",
  ocultos: [],
  caso: null,
  t: 1,
  reproduciendo: false,
  setCapaDeZona: (capaDeZona) => set({ capaDeZona }),
  setCapaDeUmp: (capaDeUmp) => set({ capaDeUmp }),
  setVista: (vista) => set({ vista, caso: null, t: 1, reproduciendo: false }),
  setSoloLosQueCuentan: (soloLosQueCuentan) => set({ soloLosQueCuentan }),
  setFiltro: (filtro) => set({ filtro }),
  setBusqueda: (busqueda) => set({ busqueda }),
  alternarOculto: (estado) => set((actual) => ({
    ocultos: actual.ocultos.includes(estado) ? actual.ocultos.filter((item) => item !== estado) : [...actual.ocultos, estado],
  })),
  setCaso: (caso) => set({ caso }),
  setT: (t) => set({ t: Math.max(0, Math.min(1, t)) }),
  setReproduciendo: (reproduciendo) => set({ reproduciendo }),
  entrarAUmp: (formulario = null) => set({ capaDeUmp: "cuota", vista: null, caso: formulario ?? null, t: 1, soloLosQueCuentan: false, reproduciendo: false }),
}));
