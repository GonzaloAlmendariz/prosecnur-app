import type { ReactNode } from "react";
import { Termino } from "../../../../../components/Termino";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { pctConEspacio } from "../../../core/formatoComun";
import { ROTULO_DE_META_UNICA } from "../metaUnica";

/**
 * Modelo › Cuotas con meta única (`metaUnica.ts`): el estudio declara un
 * objetivo total y nada más. El panel ocupa el lugar de "Metas por categoría"
 * con la misma cabecera (el campo del objetivo no se mueve al cambiar de eje)
 * y el mismo pie de totales, sin tabla, sin carácter y sin agregar categorías.
 */
export function PanelDeMetaUnica({
  campoDeObjetivo,
  franja,
  estado,
  objetivo,
  universo,
}: {
  /** El campo "Objetivo total" de la vista, con su borrador. */
  campoDeObjetivo: ReactNode;
  /** Lo pendiente de confirmar o el guardado en curso. */
  franja: ReactNode;
  estado: ReactNode;
  objetivo: number | null;
  /** El listado completo; `null` mientras el corte no lo publique. */
  universo: number | null;
}) {
  const sobreUniverso = objetivo != null && universo ? (objetivo / universo) * 100 : null;
  return (
    <section className="mon-ctl-panel mon-metas-metas" aria-label={ROTULO_DE_META_UNICA}>
      <header className="mon-insumos-cabecera">
        <strong>{ROTULO_DE_META_UNICA}</strong>
        {campoDeObjetivo}
      </header>
      {franja}
      <footer className="mon-metas-pie">
        <dl className="mon-metas-total">
          <div>
            <dt><Termino>Universo</Termino></dt>
            <dd className="is-num" title={universo == null ? "Se calcula al actualizar el corte" : undefined}>
              {universo == null ? "—" : formatoConteo(universo)}
            </dd>
          </div>
          <div><dt>Objetivo total</dt><dd className="is-num">{objetivo == null ? "—" : formatoConteo(objetivo)}</dd></div>
          <div><dt>Sobre el universo</dt><dd className="is-num">{pctConEspacio(sobreUniverso)}</dd></div>
        </dl>
      </footer>
      {estado}
    </section>
  );
}
