// La cabecera de cada pestaña de una campaña de Material de campo (revamp 2026-12-08).
//
// Es `TabHeading` del kit, variante estándar, la misma que Seguimiento y Monitoreo: antetítulo con la
// sección, el nombre de la pestaña como `h2` y el ícono de su pestaña en el riel. Sin la línea de qué contiene
// (auditoría M3 y criterio del kit, 09-12): el título ya dice qué es; una vista puede pasar su propio `detalle`
// cuando avisa de algo que no se ve.
// Los rótulos y los íconos salen del manifiesto (`lib/modules.ts`), nunca de una copia: si la pestaña cambia
// de nombre allí, cambia aquí. Por debajo de 1180 px el rail es de íconos y esta cabecera es
// lo único que nombra la pestaña (C1).

import type { ReactNode } from "react";

import { EstadoChip } from "../../components/EstadoChip";
import type { ChromeStatusChip } from "../../components/ModuleCommandBar";
import { TabHeading, type TabHeadingChip, type TabHeadingEstado } from "../../components/TabHeading";
import { PROSECNUR_MODULES } from "../../lib/modules";
import { ChipDeEntrada, type ChipDeEntradaProps } from "./campanas/ChipDeEntrada";
import { BotonImportar } from "./traer/BotonImportar";
import { piezaDeLaPestana } from "./traer/modeloTraer";
import "./styles/cabeceraDeMaterial.css";

const MODOS = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos ?? [];


type Hoja = {
  seccion: string;
  label: string;
  icon: (typeof MODOS)[number]["sections"][number]["icon"];
  tabLabel: string;
  /** Es la primera pestaña de su sección: solo ahí van el origen y lo que se entrega (M1, M4). */
  primera: boolean;
};

function hojaDe(modo: string, seccion: string, pestana: string, variante?: string | null): Hoja | null {
  const s = MODOS.find((m) => m.id === modo)?.sections.find((x) => x.id === seccion);
  const t = s?.tabs?.find((x) => x.id === pestana);
  if (!s || !t) return null;
  const tabLabel = (variante && t.labelsPorVariante?.[variante]) || t.label;
  return { seccion: s.id, label: s.label, icon: t.icon, tabLabel, primera: s.tabs?.[0]?.id === t.id };
}

type Props = {
  modo: string;
  seccion: string;
  pestana: string;
  /** La variante del modo (territorial `ump` o `cuotas`): algunas pestañas cambian de rótulo. */
  variante?: string | null;
  /** Una línea propia de esta vista, solo si avisa de una consecuencia que no se ve. */
  detalle?: string;
  estado?: TabHeadingEstado;
  chips?: readonly TabHeadingChip[];
  control?: ReactNode;
  /**
   * De dónde entra la campaña (Hojas de ruta, Monitoreo) y lo que Monitoreo lee de ella. Antes iban en la
   * barra de la campaña; desde la decisión de Gonzalo del 09-12 la barra queda con las migas, las secciones
   * y Actualizar, y estos chips van una vez por sección, en la cabecera de su primera pestaña.
   */
  origen?: ChipDeEntradaProps | null;
  entrega?: readonly ChromeStatusChip[];
  /** Si es la primera pestaña de la sección, cuando la variante oculta la primera del manifiesto. */
  primera?: boolean;
};

export function CabeceraDeMaterial({ modo, seccion, pestana, variante = null, detalle, estado, chips, control, origen = null, entrega = [], primera }: Props) {
  const hoja = hojaDe(modo, seccion, pestana, variante);
  if (!hoja) return null;
  const conContexto = (primera ?? hoja.primera) && (origen !== null || entrega.length > 0);
  const importable = piezaDeLaPestana(modo, pestana);
  const contexto = conContexto ? (
    <div className="rec-contexto-campana" role="group" aria-label="Origen y entrega de la campaña">
      {origen ? <ChipDeEntrada {...origen} /> : null}
      {entrega.map((chip) => <EstadoChip key={chip.id} label={chip.label} tone={chip.tone} detail={chip.detail} onSelect={chip.onSelect} />)}
    </div>
  ) : null;
  return (
    <TabHeading
      className="rec-cabecera-pestana"
      eyebrow={hoja.label}
      titulo={hoja.tabLabel}
      icono={hoja.icon}
      detalle={detalle}
      estado={estado}
      chips={chips}
      control={contexto || control || importable ? <>{contexto}{control}{importable ? <BotonImportar pieza={importable} /> : null}</> : undefined}
    />
  );
}
