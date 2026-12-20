import { create } from "zustand";
import {
  getDatosInforme,
  guardarDatosInforme,
  type DatosInformeRespuesta,
  type EdicionInforme,
} from "../../../../api/graficosDatosInforme";
import type { CargaDiferencias } from "../diferencias/modeloDiferencias";
import { cargaDeError } from "../diferencias/useDiferencias";
import { borradorDesdeInforme, validarBorrador, type BorradorInforme } from "./modeloDatosInforme";

// =============================================================================
// Estado UI efímero de "Datos del informe" (patrón de diferencias/store.ts)
// =============================================================================
// Lo guardado vive en el backend (`cfg$informe` de la config de Gráficos, dentro del .pulso). Aquí queda:
//   - la última respuesta del GET (lo declarado y las variables candidatas);
//   - el borrador del diálogo mientras está abierto;
//   - las ediciones guardadas, que el menú Exportar ofrece por separado.

type Estado = {
  carga: CargaDiferencias<DatosInformeRespuesta> | null;
  borrador: BorradorInforme | null;
  guardando: boolean;
  errorGuardar: string | null;
  /** Se pidió guardar con errores de validación: desde ahí los errores se ven en línea. */
  intentado: boolean;
  /** Las ediciones guardadas en el proyecto (del último GET o POST). */
  ediciones: EdicionInforme[];
  /** Sube con cada guardado: entra a la clave de la vista previa, porque los datos del informe cambian lo que se dibuja. */
  version: number;

  /** Lee lo declarado; con `sembrar`, arma el borrador del diálogo con eso. */
  cargar: (opciones?: { sembrar?: boolean }) => Promise<void>;
  setBorrador: (b: BorradorInforme | null) => void;
  /** Valida y guarda; `true` si quedó guardado. */
  guardar: () => Promise<boolean>;
  descartar: () => void;
};

let pedido = 0;

export const useDatosInformeUi = create<Estado>((set, get) => ({
  carga: null,
  borrador: null,
  guardando: false,
  errorGuardar: null,
  intentado: false,
  version: 0,
  ediciones: [],

  cargar: async ({ sembrar = false } = {}) => {
    const mio = ++pedido;
    set((s) => ({ carga: { estado: "cargando", datos: s.carga?.estado === "listo" ? s.carga.datos : undefined } }));
    try {
      const datos = await getDatosInforme();
      if (mio !== pedido) return;
      set({
        carga: { estado: "listo", datos },
        ediciones: datos.informe?.ediciones ?? [],
        ...(sembrar ? { borrador: borradorDesdeInforme(datos.informe, datos.variables) } : {}),
      });
    } catch (e: unknown) {
      if (mio !== pedido) return;
      set({ carga: cargaDeError<DatosInformeRespuesta>(e) });
    }
  },

  setBorrador: (borrador) => set({ borrador, errorGuardar: null }),

  guardar: async () => {
    const { borrador, carga } = get();
    if (!borrador || carga?.estado !== "listo") return false;
    const { informe, valido } = validarBorrador(borrador, carga.datos.variables);
    if (!valido) {
      set({ intentado: true });
      return false;
    }
    set({ guardando: true, errorGuardar: null, intentado: true });
    try {
      const r = await guardarDatosInforme(informe);
      set((s) => ({
        guardando: false,
        version: s.version + 1,
        ediciones: r.informe?.ediciones ?? [],
        carga: s.carga?.estado === "listo" ? { estado: "listo", datos: { ...s.carga.datos, informe: r.informe } } : s.carga,
      }));
      return true;
    } catch (e: unknown) {
      const c = cargaDeError<never>(e);
      set({ guardando: false, errorGuardar: c.estado === "error" ? c.message || c.code : "No se pudieron guardar los datos del informe." });
      return false;
    }
  },

  descartar: () => set({ borrador: null, guardando: false, errorGuardar: null, intentado: false }),
}));
