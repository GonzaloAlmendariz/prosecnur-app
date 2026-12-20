import { useId } from "react";
import type { Slide } from "../../../api/graficos";
import { Switch } from "../../../components/Switch";
import { conSlideMeta, leerSlideMeta } from "../slideMeta";
import { usePlanStore } from "../store";

/**
 * La lámina de varios gráficos que no cabe con los tamaños mínimos sale partida en láminas nativas
 * (lamina_partir_composicion.R). El analista puede dejarla en una sola, achicada (`meta.una_lamina`; Gonzalo, 2026-12-20).
 */
export function UnaLaminaSalida({ slide }: { slide: Slide }) {
  const id = useId();
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const unaLamina = leerSlideMeta(slide).una_lamina === true;
  return (
    <div className="pulso-f6-dato">
      <span className="pulso-f6-dato-rotulo" id={`${id}-una`}>Una sola lámina, achicada</span>
      <Switch
        checked={unaLamina}
        ariaLabel="Una sola lámina, achicada"
        onToggle={() => updatePayload(slide.id, { meta: conSlideMeta(slide, { una_lamina: unaLamina ? undefined : true }).payload.meta })}
      />
    </div>
  );
}
