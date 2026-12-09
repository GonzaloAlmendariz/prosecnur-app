// Revisión › Fichas del lote: la ficha elegida en grande, con sus datos, bajo la fila de miniaturas.
//
// La galería del prototipo deja las ocho fichas de la página en una fila; debajo quedaba medio marco vacío y la
// ficha elegida solo se notaba por el borde. Aquí se dibuja a 150 dpi (el motor acepta 72, 90 o 150), con la misma
// receta y unidad que su miniatura, y al lado van el rol, el curso, la facultad, el docente y, si es un reemplazo,
// la titular a la que reemplaza. Las imágenes ya dibujadas se guardan mientras no cambie la revisión del estado.

import { useEffect, useRef, useState, type ReactNode } from "react";

import { apiMaterialTemplatePreview, materialTemplatePreviewSrc } from "../../../api/materialPreview";
import { PulsoButton } from "../../../components/PulsoButton";
import { ChevronLeft, ChevronRight, Image, Loader2 } from "../../../vendor/lucide-react";
import type { FichaDelLote } from "./modeloFichasDelLote";

type Grande = { estado: "lista"; src: string } | { estado: "error" };

type Props = {
  ficha: FichaDelLote;
  /** Posición de la ficha en la lista filtrada (desde 1) y el total. */
  posicion: number;
  total: number;
  revision: number;
  onAnterior?: () => void;
  onSiguiente?: () => void;
  onBajarImagen: () => void;
  bajando: boolean;
  anclaje?: ReactNode;
};

export function FichaElegida({ ficha, posicion, total, revision, onAnterior, onSiguiente, onBajarImagen, bajando, anclaje }: Props) {
  const cache = useRef<{ revision: number; mapa: Map<string, Grande> }>({ revision, mapa: new Map() });
  if (cache.current.revision !== revision) cache.current = { revision, mapa: new Map() };
  const [grande, setGrande] = useState<Grande | null>(() => cache.current.mapa.get(ficha.unitId) ?? null);

  useEffect(() => {
    const mapa = cache.current.mapa;
    const ya = mapa.get(ficha.unitId);
    setGrande(ya ?? null);
    if (ya) return undefined;
    const control = new AbortController();
    void (async () => {
      let g: Grande;
      try {
        const p = await apiMaterialTemplatePreview({ page: 1, unit_id: ficha.unitId, dpi: 150 }, { signal: control.signal });
        g = { estado: "lista", src: materialTemplatePreviewSrc(p) };
      } catch {
        if (control.signal.aborted) return;
        g = { estado: "error" };
      }
      mapa.set(ficha.unitId, g);
      setGrande(g);
    })();
    return () => control.abort();
  }, [ficha.unitId, revision]);

  const datos: Array<[string, string]> = [
    ["Curso", ficha.curso],
    ["Facultad", ficha.facultad],
    ["Docente", ficha.docente],
    ["Reemplaza a", ficha.reemplazaA],
  ].filter((d): d is [string, string] => Boolean(d[1]));

  return (
    <section className="rec-aul-elegida" aria-label={`Ficha ${ficha.codigo}`} data-qa-geometry-capacity="owned">
      <div className="rec-aul-elegida-hoja" data-estado={grande?.estado ?? "cargando"} aria-busy={!grande}>
        {grande?.estado === "lista" ? <img src={grande.src} alt={`Ficha ${ficha.codigo} como sale impresa`} /> : null}
        {!grande ? <Loader2 size={20} className="pulso-spin" aria-hidden /> : null}
        {grande?.estado === "error" ? <span>Sin imagen</span> : null}
      </div>
      <div className="rec-aul-elegida-datos">
        <span className="rec-aul-nota">Ficha {posicion.toLocaleString("es-PE")} de {total.toLocaleString("es-PE")}</span>
        <div className="rec-aul-elegida-titulo">
          <span className="rec-aul-ficha-rol" data-rol={ficha.rol}>{ficha.rol}</span>
          <strong>{ficha.codigo}</strong>
        </div>
        {datos.length ? (
          <dl className="rec-aul-elegida-dl">
            {datos.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="rec-aul-elegida-acciones">
          <PulsoButton variant="ghost" size="sm" aria-label="Ficha anterior" disabled={!onAnterior} onClick={onAnterior}>
            <ChevronLeft size={15} aria-hidden />
          </PulsoButton>
          <PulsoButton variant="ghost" size="sm" aria-label="Ficha siguiente" disabled={!onSiguiente} onClick={onSiguiente}>
            <ChevronRight size={15} aria-hidden />
          </PulsoButton>
          <span className="rec-entrega-anclaje">
            <PulsoButton variant="secondary" size="sm" disabled={bajando} onClick={onBajarImagen}>
              <Image size={14} aria-hidden /> Imagen de esta ficha
            </PulsoButton>
            {anclaje}
          </span>
        </div>
      </div>
    </section>
  );
}
