/**
 * El formato del recorrido en la cabecera del escenario: el estilo guardado (o el que se mira en la galería, con
 * "Vista previa") y el botón que abre el formato en el panel de la derecha (`?panel=formato`).
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PANEL_FORMATO_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { Palette } from "../../../../vendor/lucide-react";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import type { Recorrido } from "../modelo/tipos";
import type { PreviaDeFormato } from "./previaDelFormato";

export function BotonDelFormato({ guardado, previa }: { guardado: Recorrido; previa: PreviaDeFormato }) {
  const formato = usePanelDireccionable(PANEL_FORMATO_RECORRIDO);
  const mirando = previa !== null && previa.estilo !== guardado.estilo;
  return (
    <span className="tablero-arm-formato">
      <PulsoButton
        variant="ghost"
        size="sm"
        aria-pressed={formato.abierto}
        onClick={() => formato.alternar()}
        ayuda={formato.abierto ? "Volver a la escena" : "Estilo y patrón del recorrido"}
      >
        <Palette size={15} aria-hidden="true" />
        Formato
      </PulsoButton>
      <span className={`tablero-arm-formato-estado${mirando ? " is-previa" : ""}`} aria-live="polite">
        {mirando ? (
          <>
            <span className="tablero-arm-formato-previa">Vista previa</span>
            {NOMBRES_DE_ESTILO[previa.estilo]}
          </>
        ) : (
          NOMBRES_DE_ESTILO[guardado.estilo]
        )}
      </span>
    </span>
  );
}
