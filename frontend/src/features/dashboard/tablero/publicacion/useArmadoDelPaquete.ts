/**
 * Armar el tablero publicado (contrato E8, 13.8): lanza el job con `apiTableroPaqueteLanzar` y lo sigue con el kit
 * de entregables (`useGeneracion`), que registra el zip o el archivo HTML único en la bandeja "Entregables" y lo deja junto al proyecto sin
 * descargar nada a mano (`descargar: false`). Este hook solo traduce el estado del kit a las fases del diálogo de
 * publicar: avance por tramos, resultado, fallo con su código y cancelado.
 *
 * Con enlace público lanza `apiTableroEnlacePublicar` (el mismo armado, más la subida y la activación) y el
 * resultado lleva además la dirección. Tras publicar o fallar después de la subida, vuelve a pedir la lista de
 * enlaces: el registro del proyecto pudo cambiar.
 */

import { useCallback, useEffect } from "react";

import { apiTableroPaqueteLanzar } from "../../../../api/dashboardTablero";
import { apiTableroEnlacePublicar, normalizarResultadoDelEnlace } from "../../../../api/publicacionCloudflare";
import { archivoDesdeRespuesta } from "../../../../components/entregables/archivoDesdeRespuesta";
import { errorLegible } from "../../../../components/entregables/generacionModelo";
import { useGeneracion, type Generacion } from "../../../../components/entregables/useGeneracion";
import { normalizarResultadoDelPaquete } from "../modelo/normalizar";
import type { FormatoDelPaquete } from "../modelo/tipos";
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

export type Armado = {
  /** Arma el paquete: la carpeta comprimida (`zip`) o el archivo HTML único (`html`). */
  publicar: (formato?: FormatoDelPaquete) => Promise<void>;
  /** Publica con enlace; `reemplazar` cuando el nombre ya es un enlace de este tablero. */
  publicarEnlace: (nombre: string, reemplazar: boolean) => Promise<void>;
  generacion: Generacion;
};

export function useArmadoDelPaquete(titulo: string): Armado {
  const generacion = useGeneracion({ titulo: "Tablero publicado", modulo: "Presentaciones", formato: "zip", articulo: "el", describirError: causaDelTrabajo });
  const { estado } = generacion;

  useEffect(() => {
    const s = usePublicacionStore.getState();
    if (s.dialogo !== "armando") return;
    if (estado.fase === "en_curso") s.avanzar(estado.mensaje);
    else if (estado.fase === "fallo") {
      s.fallar({ codigo: estado.codigo ?? null, causa: estado.causa });
      // El resumen trae lo que explica el fallo (la lista de los recorridos, el conteo del tope).
      void s.cargarResumen();
      if (s.destinoEnCurso === "enlace") void s.cargarEnlaces();
    }
  }, [estado]);

  const cerrarConResultado = useCallback((r: Awaited<ReturnType<Generacion["ejecutar"]>>) => {
    const s = usePublicacionStore.getState();
    if (r.ok) {
      const archivo = archivoDesdeRespuesta(r.datos)[0];
      if (!archivo) return;
      const resumen = s.resumen;
      const enlace = s.destinoEnCurso === "enlace" ? normalizarResultadoDelEnlace(r.datos) : null;
      const paquete = normalizarResultadoDelPaquete(r.datos);
      s.terminar({
        id: archivo.fileId,
        titulo: titulo || "Tablero sin título",
        archivo,
        fecha: new Date().toISOString(),
        paginas: resumen?.paginas ?? 0,
        bloques: resumen?.bloques ?? 0,
        combinaciones: resumen ? combinacionesDeFiltros(resumen) : 0,
        ...(resumen ? { conVisor: resumen.viaja.visor } : {}),
        ...(enlace ? { enlace } : {}),
        formato: paquete.formato,
        ...(paquete.html ? { html: paquete.html } : {}),
      });
      if (enlace) void s.cargarEnlaces();
    } else if (r.cancelada) s.cancelar();
  }, [titulo]);

  const publicar = useCallback(async (formato: FormatoDelPaquete = "zip") => {
    usePublicacionStore.getState().empezar(formato);
    cerrarConResultado(await generacion.ejecutar(() => apiTableroPaqueteLanzar(formato), { descargar: false, formato }));
  }, [generacion, cerrarConResultado]);

  const publicarEnlace = useCallback(async (nombre: string, reemplazar: boolean) => {
    usePublicacionStore.getState().empezarEnlace(nombre, reemplazar);
    cerrarConResultado(await generacion.ejecutar(() => apiTableroEnlacePublicar({ nombre, reemplazar }), { descargar: false }));
  }, [generacion, cerrarConResultado]);

  return { publicar, publicarEnlace, generacion };
}
