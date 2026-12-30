import type { Slide } from "../../../api/graficos";
import { Switch } from "../../../components/Switch";
import { conSlideMeta, leerSlideMeta } from "../slideMeta";
import { usePlanStore } from "../store";

/** "Resumen de un público" sale en una sola lámina salvo que el analista lo apague, como en el motor. */
const naceEnUna = (slide: Slide) => slide.tipo === "p_slide_resumen_publico";
export const vaEnUnaLamina = (slide: Slide) => leerSlideMeta(slide).una_lamina ?? naceEnUna(slide);

/**
 * La lámina de varios gráficos que no cabe con los tamaños mínimos sale partida en láminas nativas
 * (lamina_partir_composicion.R). El analista puede dejarla en una sola, achicada (`meta.una_lamina`; Gonzalo, 2026-12-20).
 */
export function UnaLaminaSalida({ slide }: { slide: Slide }) {
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const unaLamina = vaEnUnaLamina(slide);
  return (
    <div className="pulso-f6-dato">
      <span className="pulso-f6-dato-rotulo">Una sola lámina, achicada</span>
      <Switch
        checked={unaLamina}
        ariaLabel="Una sola lámina, achicada"
        onToggle={() => updatePayload(slide.id, { meta: conSlideMeta(slide, { una_lamina: !unaLamina === naceEnUna(slide) ? undefined : !unaLamina }).payload.meta })}
      />
    </div>
  );
}
