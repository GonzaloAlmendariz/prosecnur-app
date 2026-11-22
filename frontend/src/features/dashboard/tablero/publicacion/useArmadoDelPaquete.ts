/**
 * Armar el tablero publicado (contrato E8, 13.8): lanza el job con `apiTableroPaqueteLanzar` y lo sigue con el kit
 * de entregables (`useGeneracion`), que registra el zip en la bandeja "Entregables" y lo deja junto al proyecto sin
 * descargar nada a mano (`descargar: false`). Este hook solo traduce el estado del kit a las fases del diálogo de
 * publicar: avance por tramos, resultado, fallo con su código y cancelado.
 */

import { useCallback, useEffect } from "react";

import { apiTableroPaqueteLanzar } from "../../../../api/dashboardTablero";
import { archivoDesdeRespuesta } from "../../../../components/entregables/archivoDesdeRespuesta";
import { errorLegible } from "../../../../components/entregables/generacionModelo";
import { useGeneracion, type Generacion } from "../../../../components/entregables/useGeneracion";
import { combinacionesDeFiltros } from "./modeloPublicacion";
import { usePublicacionStore } from "./usePublicacionStore";

/**
 * Un fallo del worker que no trae causa del dominio. El caso conocido: el job corre contra el paquete de R
 * instalado y una función que todavía no está ahí no se encuentra.
 */
export function causaDelTrabajo(e: unknown): { causa: string; codigo: string | null } {
  const legible = errorLegible(e);
  if (/could not find function|no se pudo encontrar la funci|object '.*' not found/i.test(legible.causa)) {
    return { causa: "La versión instalada del motor de la app no sabe armar el tablero publicado. Se habilita al actualizar la app.", codigo: "E_TABLERO_PAQUETE_MOTOR" };
  }
  return legible;
}

export function useArmadoDelPaquete(titulo: string): { publicar: () => Promise<void>; generacion: Generacion } {
  const generacion = useGeneracion({ titulo: "Tablero publicado", modulo: "Dashboard", formato: "zip", articulo: "el", describirError: causaDelTrabajo });
  const { estado } = generacion;

  useEffect(() => {
    const s = usePublicacionStore.getState();
    if (s.dialogo !== "armando") return;
    if (estado.fase === "en_curso") s.avanzar(estado.mensaje);
    else if (estado.fase === "fallo") {
      s.fallar({ codigo: estado.codigo ?? null, causa: estado.causa });
      // El resumen trae lo que explica el fallo (la lista de los recorridos, el conteo del tope).
      void s.cargarResumen();
    }
  }, [estado]);

  const publicar = useCallback(async () => {
    const store = usePublicacionStore.getState();
    store.empezar();
    const r = await generacion.ejecutar(() => apiTableroPaqueteLanzar(), { descargar: false });
    const s = usePublicacionStore.getState();
    if (r.ok) {
      const archivo = archivoDesdeRespuesta(r.datos)[0];
      if (!archivo) return;
      const resumen = s.resumen;
      s.terminar({
        id: archivo.fileId,
        titulo: titulo || "Tablero sin título",
        archivo,
        fecha: new Date().toISOString(),
        paginas: resumen?.paginas ?? 0,
        bloques: resumen?.bloques ?? 0,
        combinaciones: resumen ? combinacionesDeFiltros(resumen) : 0,
        ...(resumen ? { conVisor: resumen.viaja.visor } : {}),
      });
    } else if (r.cancelada) s.cancelar();
  }, [generacion, titulo]);

  return { publicar, generacion };
}
