/**
 * Aviso en Diseño al cambiar el tipo o la pregunta de un bloque que una escena muestra (auditoría del editor, K10).
 * Antes el cambio no se avisaba en Diseño: el guion lo decía después de guardar. Borrar un bloque ya lo avisa en su
 * propio aviso de borrado (`accionesDelEditor.borrarSeleccion`).
 *
 * Mira el bloque, no la acción que lo cambió: el tipo cambia desde la galería, el menú del bloque, el inspector o el
 * tirador que pasa a la alternativa, y los cuatro caminos quedan cubiertos sin tocar ninguno. Solo avisa una edición
 * nueva: deshacer no (lo deshecho deja pasos para rehacer).
 */

import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { toast } from "../../../../../components/toasterStore";
import { DURACION_CON_ACCION } from "../../estado/avisos";
import { useTableroStore } from "../../estado/useTableroStore";
import type { Bloque } from "../../modelo/tipos";
import { direccionDeLaEscena } from "../../recorridos/presentarDesdeDiseno";
import { avisoDeCambioCitado, escenasQueMuestran, firmaDeLoCitado } from "./escenasDelBloque";

export function useAvisoDeBloqueCitado(bloque: Bloque): void {
  const navigate = useNavigate();
  const firma = firmaDeLoCitado(bloque);
  const anterior = useRef(firma);
  useEffect(() => {
    if (anterior.current === firma) return;
    anterior.current = firma;
    const { documento, historial } = useTableroStore.getState();
    // Una edición nueva deja el paso atrás y vacía lo que había para rehacer.
    if (!documento || !historial.atras.length || historial.adelante.length) return;
    const escenas = escenasQueMuestran(documento, bloque.id);
    const aviso = avisoDeCambioCitado(escenas);
    if (!aviso) return;
    const primera = escenas[0];
    toast.info(aviso.mensaje, {
      detalle: aviso.detalle,
      accion: { label: escenas.length === 1 ? "Ver la escena" : "Ver la primera", onSelect: () => navigate(direccionDeLaEscena(primera)) },
      duracion: DURACION_CON_ACCION,
    });
  }, [firma, bloque.id, navigate]);
}
