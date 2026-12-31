// Salida › Revisión previa: figuras sin título y capítulos repetidos del Word, con el campo para titular ahí mismo.

import { useId, useMemo, useState } from "react";
import { ArrowRight } from "../../../vendor/lucide-react";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { formatoConteo } from "../../../lib/formatoNumero";
import { usePlanStore } from "../store";
import { getSlotLabel } from "../slotLabels";
import { useVariables } from "../useVariables";
import { capitulosRepetidos, conTituloDeFigura, figurasSinTitulo, type FiguraSinTitulo } from "./nombresDelWord";

function CampoDeTitulo({ figura, onGuardar }: { figura: FiguraSinTitulo; onGuardar: (titulo: string) => void }) {
  const id = useId();
  const [titulo, setTitulo] = useState(figura.propuesta);
  return (
    <form className="pulso-salida-titulo" onSubmit={(e) => { e.preventDefault(); onGuardar(titulo); }}>
      <label htmlFor={id}>{figura.slot === null ? "Título de la lámina" : `Título del gráfico, ${getSlotLabel(figura.slot)}`}</label>
      <div>
        <input id={id} className="pulso-f6-input" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
        <PulsoButton variant="secondary" size="sm" type="submit" disabled={!titulo.trim()}>Guardar</PulsoButton>
      </div>
    </form>
  );
}

export function ListaDeNombresDelWord({ ir }: { ir: (slideId: string) => void }) {
  const slides = usePlanStore((s) => s.plan.slides);
  const transformar = usePlanStore((s) => s.transformarLaminas);
  const { variables, loading } = useVariables();
  const figuras = useMemo(() => (loading ? [] : figurasSinTitulo(slides, variables)), [loading, slides, variables]);
  const capitulos = useMemo(() => capitulosRepetidos(slides), [slides]);
  const n = figuras.length + capitulos.length;
  if (!n) return null;
  const irA = (slideId: string, posicion: number) => (
    <PulsoButton variant="icon" aria-label={`Ir a la lámina ${posicion}`} title="Ir a la lámina" onClick={() => ir(slideId)}>
      <ArrowRight aria-hidden="true" />
    </PulsoButton>
  );
  return (
    <Panel title={<>Nombres en el Word <span className="pulso-salida-cuenta">{formatoConteo(n)}</span></>}
      className="pulso-salida-bloque" aria-label="Nombres en el Word" data-qa-geometry-member>
      <ol className="pulso-salida-laminas">
        {figuras.map((f) => (
          <li key={`${f.slideId}-${f.slot}`} className="pulso-salida-lamina">
            <div className="pulso-salida-lamina-cabeza">
              <span className="pulso-salida-lamina-numero">{f.posicion}</span>
              <strong className="pulso-salida-lamina-titulo">Figura sin título</strong>
              {irA(f.slideId, f.posicion)}
            </div>
            <CampoDeTitulo figura={f} onGuardar={(t) => transformar((s) => conTituloDeFigura(s, f, t))} />
          </li>
        ))}
        {capitulos.map((c) => (
          <li key={c.slideId} className="pulso-salida-lamina">
            <div className="pulso-salida-lamina-cabeza is-repartida">
              <span className="pulso-salida-lamina-numero">{c.posicion}</span>
              <strong className="pulso-salida-lamina-titulo" title={c.titulo}>{c.titulo}</strong>
              <span className="pulso-salida-lamina-reparto">Otro capítulo se llama igual</span>
              {irA(c.slideId, c.posicion)}
            </div>
          </li>
        ))}
      </ol>
      <p className="pulso-salida-nota">
        {figuras.length ? "Sin título, el Word la numera como \"Gráfico N°\" y así pasa al índice. " : ""}El Word se puede exportar sin completar estos nombres.
      </p>
    </Panel>
  );
}
