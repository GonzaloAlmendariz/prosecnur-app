/**
 * Botón que baja las cifras del bloque en una hoja CSV (`datosDelBloque.ts`) y la pasa a `entregar`, el mismo que
 * entrega la imagen: en la app el kit de entregables, en el visor su enlace de descarga. Sin dependencias de la app.
 */

import { FileSpreadsheet } from "../../../../../vendor/lucide-react";
import type { Resultado } from "../../modelo/tipos";
import { csvDelResultado, nombreDeLosDatos, type EncabezadoDeDatos } from "./datosDelBloque";

export type BotonDatosProps = {
  resultado: Resultado;
  /** Título y pie del bloque, leídos al hacer clic (con el filtro vigente). */
  encabezado: () => EncabezadoDeDatos;
  entregar: (archivo: Blob, nombre: string) => void;
};

export function BotonDatos({ resultado, encabezado, entregar }: BotonDatosProps) {
  const rotulo = "Datos del bloque";
  const bajar = () => {
    const e = encabezado();
    entregar(new Blob([csvDelResultado(resultado, e)], { type: "text/csv;charset=utf-8" }), nombreDeLosDatos(e.titulo));
  };
  return (
    <button type="button" className="tb-lector-boton" onClick={bajar} aria-label={rotulo} title={rotulo} data-exportar="no">
      <FileSpreadsheet size={14} aria-hidden="true" />
    </button>
  );
}
