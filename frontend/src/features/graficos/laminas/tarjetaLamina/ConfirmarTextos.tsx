// "Confirmar textos" (Gonzalo, 21-12): la maqueta muestra lo escrito al instante, pero la vista previa del motor sigue
// con los textos anteriores hasta confirmarlos. Una barra pegada al pie del panel de la lámina dice qué textos esperan y
// los confirma todos de una vez; el borde de cada campo confirmado hace la animación (inspectorLamina.css).

import { Check } from "../../../../vendor/lucide-react";
import type { Slide } from "../../../../api/graficos";
import { PulsoButton } from "../../../../components/PulsoButton";
import { useLaminasUi } from "../laminasStore";
import { camposSinConfirmar } from "../previaLaminas";

/** Cómo se llama cada texto en el panel. */
const NOMBRES: Record<string, string> = {
  antetitulo: "antetítulo", titulo: "título", subtitulo: "subtítulo", texto: "texto", fecha: "fecha",
  subtexto: "texto descriptivo", base: "base", nota: "nota", pie: "nota al pie", etiqueta: "rótulo del bloque",
};

/** "título", "título y texto", "título, texto y base". */
export function listaDeCampos(campos: readonly string[]): string {
  const n = campos.map((c) => NOMBRES[c] ?? c);
  return n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} y ${n[n.length - 1]}`;
}

export function ConfirmarTextos({ slide }: { slide: Slide }) {
  const congelado = useLaminasUi((s) => s.textosCongelados[slide.id]);
  const campos = camposSinConfirmar(slide, congelado);
  if (!campos.length) return null;
  const lista = listaDeCampos(campos);
  return (
    <div className="pulso-f6-confirmar-textos" role="status" data-qa="confirmar-textos"
      data-qa-geometry-group="graficos/f6-confirmar-textos" data-qa-geometry-contract="intrinsic">
      <p className="pulso-f6-confirmar-textos-lista">
        <span className="pulso-f6-confirmar-textos-rotulo">Sin confirmar:</span> {lista.charAt(0).toUpperCase() + lista.slice(1)}
      </p>
      <PulsoButton variant="primary" size="sm" onClick={() => useLaminasUi.getState().confirmarTextos(slide.id, campos)}>
        <Check aria-hidden="true" />
        Confirmar textos
      </PulsoButton>
    </div>
  );
}
