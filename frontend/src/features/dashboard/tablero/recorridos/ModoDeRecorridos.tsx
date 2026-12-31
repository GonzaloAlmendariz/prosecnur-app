/**
 * El control "Armar, Leer, Presentar" de Recorridos (prototipo de recorridos por escenas, barra superior; auditoría
 * del editor, K1 y pregunta Q2). Reemplaza al botón "Presentar" y al interruptor "Vista previa", que en Recorridos
 * quería decir otra cosa que en Diseño. Va en el extremo derecho de la barra del módulo, donde Diseño tiene "Vista
 * previa" y "Presentar": cambiar de sección no mueve "Presentar" de sitio.
 *
 * - Armar: el armado de escenas.
 * - Leer: la lectura del recorrido como en el tablero publicado. Se escribe `vista=previa`, el mismo parámetro de
 *   siempre (los enlaces guardados siguen abriendo lo mismo).
 * - Presentar: la presentación (`?panel=presentar`), desde la escena a la vista.
 *
 * Al armar, "Presentar" no está en el control: ahí lo ofrece el botón principal del armado, y dos iguales a la vista
 * confundían (decisión de Gonzalo, 2026-12-22). En Leer sí está, porque ahí no hay otro.
 *
 * Leer y Presentar se apagan sin escenas. Es el segmentado de la casa (`.tablero-seg`): la sección activa de la barra
 * va en la píldora llena y el modo, en la ficha blanca, para que no compitan.
 */

import { useLocation, useNavigate } from "react-router-dom";

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PANEL_EXPOSITOR_RECORRIDO, PANEL_PRESENTAR_RECORRIDO, PESTANA_RECORRIDO_NUEVO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conVistaPreviaTablero, leerVistaPreviaTablero } from "../../../../lib/navegacion/direccion";
import { panelAbiertoEn, searchConPanel, searchSinPanel } from "../../../../lib/navegacion/paneles";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { BookOpen, PencilLine, Play, type LucideIcon } from "../../../../vendor/lucide-react";
import { recorridoElegido } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import "../editor/controles/controles.css";

export const MODOS_DE_RECORRIDOS = ["armar", "leer", "presentar"] as const;
export type ModoDeRecorrido = (typeof MODOS_DE_RECORRIDOS)[number];

const OPCIONES: readonly (readonly [ModoDeRecorrido, string, LucideIcon])[] = [
  ["armar", "Armar", PencilLine],
  ["leer", "Leer", BookOpen],
  ["presentar", "Presentar", Play],
];

/** Las posiciones a la vista: al armar, "Presentar" la ofrece solo el botón principal del armado. */
export function opcionesDelModo(modo: ModoDeRecorrido) {
  return modo === "armar" ? OPCIONES.filter(([o]) => o !== "presentar") : OPCIONES;
}

/** El modo que dice la dirección. Sin escenas solo hay armado. */
export function modoDeLaDireccion(search: string, vistaPrevia: boolean, conEscenas: boolean): ModoDeRecorrido {
  if (!conEscenas) return "armar";
  if (panelAbiertoEn(search, PANEL_PRESENTAR_RECORRIDO) || panelAbiertoEn(search, PANEL_EXPOSITOR_RECORRIDO)) return "presentar";
  return vistaPrevia ? "leer" : "armar";
}

/** La dirección de un modo: una sola escritura, sin el panel de la presentación salvo en Presentar. */
export function searchDelModo(search: string, modo: ModoDeRecorrido): string {
  let s = searchSinPanel(searchSinPanel(search, PANEL_PRESENTAR_RECORRIDO), PANEL_EXPOSITOR_RECORRIDO);
  if (modo === "presentar") return searchConPanel(s, PANEL_PRESENTAR_RECORRIDO);
  s = conVistaPreviaTablero(s, modo === "leer");
  return s;
}

export function ModoDeRecorridos() {
  const documento = useTableroStore((s) => s.documento);
  const { pestana } = useSeccion("dashboard");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const recorrido = documento && pestana !== PESTANA_RECORRIDO_NUEVO ? recorridoElegido(documento, pestana).recorrido : null;
  const conEscenas = Boolean(recorrido && recorrido.pasos.length);
  const modo = modoDeLaDireccion(search, leerVistaPreviaTablero(search), conEscenas);
  return (
    <GlidingRadioGroup
      value={modo}
      options={opcionesDelModo(modo)}
      getOptionValue={(o) => o[0]}
      getOptionProps={(o) => ({ disabled: o[0] !== "armar" && !conEscenas, "aria-label": o[1] })}
      onValueChange={(v) => navigate(`${pathname}${searchDelModo(search, v)}`, { replace: true })}
      className="tablero-seg is-compacto tablero-barra-modo"
      aria-label="Modo del recorrido"
    >
      {(o) => {
        const Icono = o[2];
        return (
          <>
            <Icono size={15} aria-hidden="true" />
            <span className="tablero-barra-rotulo">{o[1]}</span>
          </>
        );
      }}
    </GlidingRadioGroup>
  );
}
