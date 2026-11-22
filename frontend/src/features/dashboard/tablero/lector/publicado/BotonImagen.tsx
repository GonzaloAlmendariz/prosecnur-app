/**
 * Botón que arma la imagen PNG de un bloque o de la página (`ExportarImagen.ts`) y
 * la pasa a `entregar`: la app la entrega con el kit de entregables
 * (`descargarLocal`), el visor con lo suyo. No tiene región viva propia: quien lo
 * monta anuncia el resultado con `alTerminar`. Sin dependencias de la app.
 */

import { useRef, useState } from "react";
import { Image } from "../../../../../vendor/lucide-react";
import { imagenDeNodo, nombreDeArchivo, type Encabezado } from "./ExportarImagen";

export type BotonImagenProps = {
  rotulo: string;
  /** El nodo a dibujar, buscado desde el botón al hacer clic. */
  objetivo: (boton: HTMLElement) => HTMLElement | null;
  /** Título, estudio y pie, leídos al hacer clic (con el filtro vigente). */
  encabezado: () => Encabezado;
  /** Entrega el PNG con su nombre de archivo. */
  entregar: (png: Blob, nombre: string) => void;
  conRotulo?: boolean;
  alTerminar?: (resultado: { ok: true; nombre: string } | { ok: false; causa: string }) => void;
};

export function BotonImagen({ rotulo, objetivo, encabezado, entregar, conRotulo = false, alTerminar }: BotonImagenProps) {
  const boton = useRef<HTMLButtonElement>(null);
  const [haciendo, setHaciendo] = useState(false);
  const hacer = async () => {
    const nodo = boton.current ? objetivo(boton.current) : null;
    if (!nodo || haciendo) return;
    setHaciendo(true);
    const e = encabezado();
    try {
      const png = await imagenDeNodo(nodo, e);
      const nombre = nombreDeArchivo(e.titulo);
      entregar(png, nombre);
      alTerminar?.({ ok: true, nombre });
    } catch (error) {
      alTerminar?.({ ok: false, causa: error instanceof Error && error.message ? error.message : "El navegador no pudo dibujar la imagen." });
    } finally {
      setHaciendo(false);
    }
  };
  return (
    <button
      ref={boton}
      type="button"
      className="tb-lector-boton"
      onClick={() => void hacer()}
      disabled={haciendo}
      aria-busy={haciendo || undefined}
      aria-label={conRotulo ? undefined : rotulo}
      title={conRotulo ? undefined : rotulo}
      data-exportar="no"
    >
      <Image size={14} aria-hidden="true" />
      {conRotulo ? <span>{rotulo}</span> : null}
    </button>
  );
}
