/**
 * El formato del recorrido en la cabecera del escenario: la forma, el estilo y la paleta guardados (o el que se mira en la galería, con
 * "Vista previa") y el botón que abre el formato en el panel de la derecha (`?panel=formato`). Junto a él, "Revisión"
 * con cuántos avisos tiene el guion: abre el mismo panel en la revisión del guion.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { PANEL_FORMATO_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { ClipboardCheck, Palette } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { cuentaDelGuion } from "../modelo/buenasPracticas";
import { useRevisionDelGuion } from "./revisionDelGuion";
import { NOMBRES_DE_FORMA, formaDe } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { NOMBRES_DE_PALETA, paletaDe } from "../modelo/paletasDeRecorrido";
import type { Recorrido } from "../modelo/tipos";
import type { PreviaDeFormato } from "./previaDelFormato";

export function BotonDelFormato({ guardado, previa }: { guardado: Recorrido; previa: PreviaDeFormato }) {
  const formato = usePanelDireccionable(PANEL_FORMATO_RECORRIDO);
  const estilo = previa?.estilo ?? guardado.estilo;
  const paleta = previa?.paleta ?? paletaDe(guardado);
  const forma = previa?.forma ?? formaDe(guardado);
  const mirando = estilo !== guardado.estilo || paleta !== paletaDe(guardado) || forma !== formaDe(guardado);
  const texto = `${NOMBRES_DE_FORMA[forma]}, ${NOMBRES_DE_ESTILO[estilo]}, paleta ${NOMBRES_DE_PALETA[paleta]}`;
  return (
    <span className="tablero-arm-formato">
      <PulsoButton
        variant="secondary"
        size="sm"
        aria-pressed={formato.abierto}
        onClick={() => formato.alternar()}
        ayuda={formato.abierto ? "Volver a la escena" : "Estilo, paleta y patrón del recorrido"}
      >
        <Palette size={15} aria-hidden="true" />
        Formato
      </PulsoButton>
      <span className={`tablero-arm-formato-estado${mirando ? " is-previa" : ""}`} aria-live="polite">
        {mirando ? <span className="tablero-arm-formato-previa">Vista previa</span> : null}
        {texto}
      </span>
    </span>
  );
}

/** Abre el formato del recorrido con la revisión del guion abierta y a la vista. */
export function BotonDeRevision() {
  const formato = usePanelDireccionable(PANEL_FORMATO_RECORRIDO);
  const avisos = useRevisionDelGuion();
  const graves = avisos.filter((a) => a.gravedad === "aviso").length;
  const cuenta = cuentaDelGuion(avisos);
  const abrir = () => {
    useRecorridosStore.getState().alternarGrupo("revision", true);
    if (!formato.abierto) formato.abrir();
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>('.tablero-arm-panel [data-grupo="revision"]')?.scrollIntoView({ block: "start", behavior: "smooth" })));
  };
  return (
    <PulsoButton variant="secondary" size="sm" onClick={abrir} ayuda={cuenta ? `Revisión del guion: ${cuenta}` : "El guion no tiene avisos ni sugerencias"}>
      <ClipboardCheck size={15} aria-hidden="true" />
      Revisión
      {avisos.length ? (
        <span className={`tablero-arm-revision-cuenta${graves ? " is-aviso" : ""}`} aria-label={cuenta}>
          {avisos.length}
        </span>
      ) : null}
    </PulsoButton>
  );
}
