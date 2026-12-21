// Formato › Portada, títulos, sección y pie: el color del título de las láminas para todo el informe (pedido de Gonzalo,
// 2026-12-21). Antes solo lo fijaba el formato elegido. Escribe en los presets del plan (un paso deshacible) y vuelve al
// del formato aplicado con "Del formato".

import { useCallback } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { usePlanStore } from "../store";
import { useFormatoAplicado } from "../estiloInforme/useFormatoAplicado";
import type { MapaPresets } from "../estiloInforme/modeloEstiloInforme";
import { useFormatoVigente } from "../formato/useFormatos";
import { MarcaModificado } from "./SelloProcedencia";
import { colorTituloDelPlan, colorTituloPropio, conColorTitulo, sinColorTitulo } from "./modeloTituloLamina";
import "./formatoInforme.css";

const ID = "f6-fi-titulo-lamina";

export function SeccionTituloLamina() {
  const presets = usePlanStore((s) => s.presets) as MapaPresets;
  const setPresets = usePlanStore((s) => s.setPresets);
  const formato = useFormatoAplicado();
  const vigente = useFormatoVigente();
  const propio = colorTituloPropio(presets, formato);
  const valor = colorTituloDelPlan(presets) ?? vigente.lamina.titulo.color.toUpperCase();
  const cambiar = useCallback((f: (p: MapaPresets) => MapaPresets) => {
    const actual = usePlanStore.getState().presets as MapaPresets;
    const siguiente = f(actual);
    if (siguiente !== actual) setPresets(siguiente);
  }, [setPresets]);

  return (
    <section className="pulso-f6-estilo-seccion" aria-labelledby="f6-estilo-titulo-lamina-titulo" data-qa-geometry-member>
      <header className="pulso-f6-estilo-seccion-cabecera">
        <h3 id="f6-estilo-titulo-lamina-titulo">Títulos de las láminas</h3>
        <MarcaModificado visible={propio} />
      </header>
      <p className="pulso-f6-estilo-ayuda">Solo en el PowerPoint. La portada y los separadores sin color propio también lo toman.</p>
      <div className="pulso-f6-leg-fila-ajuste">
        <label htmlFor={ID}>Color del título</label>
        <span className="pulso-f6-fi-color">
          {propio ? (
            <PulsoButton variant="ghost" size="sm" onClick={() => cambiar((p) => sinColorTitulo(p, formato))}
              aria-label="Color del título: volver al del formato">
              Del formato
            </PulsoButton>
          ) : <span className="pulso-f6-fi-del-formato">Del formato</span>}
          <input id={ID} type="color" value={valor.toLowerCase()}
            onChange={(ev) => cambiar((p) => conColorTitulo(p, ev.target.value))} />
        </span>
      </div>
    </section>
  );
}
