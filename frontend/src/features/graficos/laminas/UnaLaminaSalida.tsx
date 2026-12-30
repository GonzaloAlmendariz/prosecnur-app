import type { Slide } from "../../../api/graficos";
import { Switch } from "../../../components/Switch";
import { conSlideMeta, leerSlideMeta } from "../slideMeta";
import { usePlanStore } from "../store";

/**
 * "Resumen de un público" sale en una sola lámina mientras sus gráficos se lean, como en el motor: sin elección del
 * analista, el interruptor dice cómo salió.
 */
const seAjustaSola = (slide: Slide) => slide.tipo === "p_slide_resumen_publico";
export const vaEnUnaLamina = (slide: Slide, partida: boolean) => leerSlideMeta(slide).una_lamina ?? (seAjustaSola(slide) && !partida);

/**
 * La lámina de varios gráficos que no cabe con los tamaños mínimos sale partida en láminas nativas
 * (lamina_partir_composicion.R). El analista puede dejarla en una sola, achicada (`meta.una_lamina`; Gonzalo, 2026-12-20).
 */
export function UnaLaminaSalida({ slide, partida = false }: { slide: Slide; partida?: boolean }) {
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const unaLamina = vaEnUnaLamina(slide, partida);
  return (
    <div className="pulso-f6-dato">
      <span className="pulso-f6-dato-rotulo">Una sola lámina, achicada</span>
      <Switch
        checked={unaLamina}
        ariaLabel="Una sola lámina, achicada"
        onToggle={() => updatePayload(slide.id, { meta: conSlideMeta(slide, { una_lamina: unaLamina && !seAjustaSola(slide) ? undefined : !unaLamina }).payload.meta })}
      />
    </div>
  );
}
