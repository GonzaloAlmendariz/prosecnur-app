/**
 * Lo del recorrido entero en la cabecera del escenario: "Formato" abre el formato en el panel de la derecha
 * (`?panel=formato`) y su ayuda dice la forma, el estilo y la paleta guardados; "Revisión", con cuántos avisos tiene el
 * guion, abre el mismo panel en la revisión. Mientras se mira otro formato en la galería, `PreviaALaVista` dice cuál es:
 * va después de los dos botones, para que aparezca sin mover nada.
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

type FormatoALaVista = { guardado: Recorrido; previa: PreviaDeFormato };

/** La forma, el estilo y la paleta que se ven, y si son una vista previa y no lo guardado. */
function formatoALaVista({ guardado, previa }: FormatoALaVista): { texto: string; mirando: boolean } {
  const estilo = previa?.estilo ?? guardado.estilo;
  const paleta = previa?.paleta ?? paletaDe(guardado);
  const forma = previa?.forma ?? formaDe(guardado);
  return {
    texto: `${NOMBRES_DE_FORMA[forma]}, ${NOMBRES_DE_ESTILO[estilo]}, paleta ${NOMBRES_DE_PALETA[paleta]}`,
    mirando: estilo !== guardado.estilo || paleta !== paletaDe(guardado) || forma !== formaDe(guardado),
  };
}

export function BotonDelFormato({ guardado }: { guardado: Recorrido }) {
  const formato = usePanelDireccionable(PANEL_FORMATO_RECORRIDO);
  const { texto } = formatoALaVista({ guardado, previa: null });
  return (
    <PulsoButton variant="secondary" size="sm" aria-pressed={formato.abierto} onClick={() => formato.alternar()} ayuda={formato.abierto ? "Volver a la escena" : `Formato del recorrido: ${texto}`}>
      <Palette size={15} aria-hidden="true" />
      Formato
    </PulsoButton>
  );
}

/** Qué formato se mira en la galería, mientras se mira. */
export function PreviaALaVista(p: FormatoALaVista) {
  const { texto, mirando } = formatoALaVista(p);
  return (
    <span className="tablero-arm-formato-estado" aria-live="polite">
      {mirando ? (
        <>
          <span className="tablero-arm-formato-previa">Vista previa</span>
          {texto}
        </>
      ) : null}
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
