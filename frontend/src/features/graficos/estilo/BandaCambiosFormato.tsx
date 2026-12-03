// Formato guardado aplicado: aplicarlo con su huella (`aplicarPropia`) y la banda que dice cuántos valores cambió el plan
// (`BandaCambiosFormato`). Venían de la biblioteca de líneas visuales (BibliotecaLineas.tsx), que se retiró sin uso por
// decisión de Gonzalo (2026-12-03, ítem 20 del checklist de Gráficos ACNUR); el código es el mismo.

import type { LineaVisualPropia } from "../../../api/graficosLineasVisuales";
import { lineaVisualAplicada } from "../estiloInforme/modeloEstiloInforme";
import { usePlanStore } from "../store";
import { cambiosSobreLinea, diferencias, estiloDesdeHuella, huellaPlan, lineaDesdePlan, type PlanParaLinea } from "./modeloLineaPropia";
import { PulsoButton } from "../../../components/PulsoButton";
import { useLineasPropias } from "./lineasPropiasStore";

/** La forma que espera `restaurarEstilo` (la huella guarda los ajustes guardados como `unknown[]`). */
type EstiloRestaurable = Parameters<ReturnType<typeof usePlanStore.getState>["restaurarEstilo"]>[0];

const planActual = (): PlanParaLinea => {
  const p = usePlanStore.getState();
  return { presets: p.presets, paletas: p.paletas, overridesReusables: p.overridesReusables, scopeRules: p.scopeRules };
};

/** ID3d: aplica una línea propia y toma la huella del plan, contra la que después se detectan los cambios. */
export function aplicarPropia(linea: LineaVisualPropia) {
  usePlanStore.getState().applyPptStyleProfile(linea);
  useLineasPropias.getState().setHuella({ id: linea.id, valor: huellaPlan(planActual(), linea.incluye) });
}

/**
 * ID3d: con un formato GUARDADO aplicado, la banda dice cuántos valores cambió el plan y ofrece guardarlos en él, como
 * uno nuevo o descartarlos. La usa la lista de formatos (formato/ListaDeFormatos.tsx).
 */
export function BandaCambiosFormato() {
  const propias = useLineasPropias((s) => s.lineas);
  const aplicadaId = usePlanStore((s) => lineaVisualAplicada(s.scopeRules));
  const editar = useLineasPropias((s) => s.setEdicion);
  const guardar = useLineasPropias((s) => s.guardar);
  const quitar = usePlanStore((s) => s.quitarPptStyleProfile);
  const presets = usePlanStore((s) => s.presets);
  const paletas = usePlanStore((s) => s.paletas);
  const overridesReusables = usePlanStore((s) => s.overridesReusables);
  const scopeRules = usePlanStore((s) => s.scopeRules);
  // ID3d: con una línea PROPIA aplicada, ¿el plan cambió algo de lo que ella pone?
  const propiaAplicada = propias.find((l) => l.id === aplicadaId) ?? null;
  const plan = { presets, paletas, overridesReusables, scopeRules };
  const huella = useLineasPropias((s) => s.huella);
  // Con huella (tomada al aplicar en esta sesión) se ven también los ajustes nuevos; sin ella, los valores de la línea.
  const cambios = !propiaAplicada ? 0
    : huella?.id === propiaAplicada.id ? diferencias(huellaPlan(plan, propiaAplicada.incluye), huella.valor)
      : cambiosSobreLinea(plan, propiaAplicada);
  if (!propiaAplicada || cambios === 0) return null;
  return (
        <div className="pulso-f6-lv-banda" role="status" data-entra="sube">
          <span>{cambios === 1 ? "Un valor cambiado" : `${cambios} valores cambiados`} en "{propiaAplicada.titulo_humano}".</span>
          <span className="pulso-f6-lv-banda-acciones">
            <PulsoButton variant="primary" size="sm" onClick={() => void guardar(propiaAplicada.id, lineaDesdePlan(plan, {
              titulo: propiaAplicada.titulo_humano, descripcion: propiaAplicada.descripcion,
              colores: propiaAplicada.incluye.colores, graficos: propiaAplicada.incluye.portada,
            })).then((l) => useLineasPropias.getState().setHuella({ id: l.id, valor: huellaPlan(planActual(), l.incluye) }))}>Guardar en el formato</PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={() => editar({ modo: "nueva" })}>Guardar como nuevo</PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={() => {
              // Con huella, el plan vuelve a como quedó al aplicar (también se van los ajustes nuevos); sin ella, se
              // vuelven a poner los valores de la línea.
              if (huella?.id === propiaAplicada.id) usePlanStore.getState().restaurarEstilo(estiloDesdeHuella(huella.valor, propiaAplicada.id) as EstiloRestaurable);
              else { quitar(propiaAplicada); aplicarPropia(propiaAplicada); }
            }}>Descartar cambios</PulsoButton>
          </span>
        </div>
  );
}
