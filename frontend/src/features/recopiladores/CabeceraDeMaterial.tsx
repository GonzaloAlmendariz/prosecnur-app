// La cabecera de cada pestaña de una campaña de Material de campo (revamp 2026-12-08).
//
// Es `TabHeading` del kit, variante estándar, la misma que Seguimiento y Monitoreo: antetítulo con la
// sección, el nombre de la pestaña como `h2`, el ícono de su pestaña en el riel y una línea de qué contiene.
// Los rótulos y los íconos salen del manifiesto (`lib/modules.ts`), nunca de una copia: si la pestaña cambia
// de nombre allí, cambia aquí. El rail de Material es de íconos, así que sin esta cabecera la pestaña no se
// nombraba en pantalla (C1).

import type { ReactNode } from "react";

import { EstadoChip } from "../../components/EstadoChip";
import type { ChromeStatusChip } from "../../components/ModuleCommandBar";
import { TabHeading, type TabHeadingChip, type TabHeadingEstado } from "../../components/TabHeading";
import { PROSECNUR_MODULES } from "../../lib/modules";
import { ChipDeEntrada, type ChipDeEntradaProps } from "./campanas/ChipDeEntrada";
import "./styles/cabeceraDeMaterial.css";

const MODOS = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos ?? [];

/** Qué contiene cada pestaña, en una línea. Clave `modo/seccion/pestana`. */
export const DETALLE_DE_PESTANA: Readonly<Record<string, string>> = {
  "telefonica/origen/casos": "La base del cliente: casos de muestra y de respaldo, con sus teléfonos.",
  "telefonica/origen/estados": "Los Status con que el operador marca cada llamada.",
  "telefonica/origen/operadores": "Quiénes llaman y cuántos casos lleva cada uno.",
  "telefonica/material/plantilla": "El libro de barrido en Google Sheets: una hoja por operador.",
  "telefonica/entrega/asignacion": "Qué casos lleva cada operador, por cuota.",
  "telefonica/entrega/traspaso": "Lo que Monitoreo lee de esta campaña y dónde lo lee.",
  "telefonica/supervision/cortes": "Los cortes fechados que revisa el supervisor.",
  "telefonica/supervision/columnas": "Las columnas de la base que recibe el supervisor.",
  "correo/origen/contactos": "La lista de personas de la campaña, con su enlace personal.",
  "correo/origen/reglas": "A quién le llega cada envío: siempre reciben, grupo de control y exclusiones.",
  "correo/revision/prueba": "Las direcciones que reciben el correo de prueba antes del envío real.",
  "correo/revision/aprobacion": "El HTML que aprobó el cliente y lo que cambió desde entonces.",
  "correo/entrega/cronograma": "Los envíos de las campañas del estudio, semana por semana.",
  "correo/entrega/calendario": "Los envíos de esta campaña en el mes, con su estado de exportación.",
  "correo/entrega/audiencia": "La lista de Mailchimp a la que salen los correos del estudio.",
  "correo/entrega/traspaso": "Lo que Monitoreo lee de esta campaña y dónde lo lee.",
  "territorial/origen/manzanas": "Las UMP de la muestra, titulares y reemplazos, con su encuestador.",
  "territorial/origen/zonas": "La cuota de cada sede o zona y sus fichas.",
  "territorial/material/ficha": "La ficha de trabajo de campo de cada UMP, cara a cara.",
  "territorial/material/zona": "Una página por zona con todas sus rutas sobre el mapa.",
  "territorial/material/ruteo": "La hoja donde el encuestador anota cada vivienda visitada.",
  "territorial/material/consolidados": "El cierre del recorrido: visitas por código de resultado y encuestados.",
  "territorial/material/conteo": "La hoja de conteo de cada zona, con su cuota por celda.",
  "territorial/material/codigos": "Los códigos de resultado de cada visita y cuáles se usan.",
  "territorial/revision/hojas": "Todas las hojas de una unidad, como salen impresas.",
  "territorial/entrega/paquetes": "Lo que se imprime para campo: paquete, Excel operativo y reemplazos.",
  "territorial/entrega/plan": "El reparto de las unidades entre los encuestadores.",
  "territorial/entrega/traspaso": "Lo que Monitoreo lee de esta campaña y dónde lo lee.",
  "aulas/origen/fuente": "De dónde sale la lista de aulas y qué cambió desde que se armó.",
  "aulas/origen/cursos": "Los cursos-horario que entran a la recolección, con sus reservas.",
  "aulas/accesos/canales": "Por dónde llega cada aula a su formulario.",
  "aulas/accesos/vinculacion": "El código y el enlace de cada aula.",
  "aulas/material/tipos": "Las fichas que se pueden imprimir para cada aula.",
  "aulas/material/editor": "Los bloques de la ficha, uno por uno.",
  "aulas/revision/fichas": "Las fichas del lote, como salen impresas.",
  "aulas/revision/paquetes": "El PDF del lote y el paquete por facultad.",
  "aulas/entrega/plantillas": "Los Excel del equipo de campo: libro, disponibilidad y asignación.",
  "aulas/entrega/traspaso": "Lo que se entrega a Monitoreo, con su recibo.",
  "supervision/columnas/seleccion": "Las columnas de la base que recibe el supervisor.",
  "supervision/entrega/base": "La base del lote, una fila por caso, y lo que lee Monitoreo.",
};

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
  /** Una línea propia de esta vista; sin ella va la del catálogo. */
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
      detalle={detalle ?? DETALLE_DE_PESTANA[`${modo}/${seccion}/${pestana}`]}
      estado={estado}
      chips={chips}
      control={contexto || control ? <>{contexto}{control}</> : undefined}
    />
  );
}
