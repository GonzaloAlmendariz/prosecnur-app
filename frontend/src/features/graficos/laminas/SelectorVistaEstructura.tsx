// "Lista | Mosaico" (GI3, 19-12): las dos vistas de la estructura del informe con el segmentado del módulo. En las dos
// va arriba a la izquierda: en la lista, bajo la cabecera de la estructura; en el mosaico, al empezar su barra.

import { LayoutGrid, List } from "../../../vendor/lucide-react";
import { RadioSegmentado, type OpcionSegmentada } from "../subpestanas/RadioSegmentado";
import { useVistaEstructura, type VistaEstructura } from "./vistaEstructura";
import "./selectorVistaEstructura.css";

const OPCIONES: readonly OpcionSegmentada<VistaEstructura>[] = [
  {
    clave: "lista",
    titulo: "La estructura en lista, junto a la lámina abierta",
    rotulo: <span className="pulso-f6-vista-op"><List size={14} aria-hidden="true" /><span className="pulso-f6-vista-op-texto">Lista</span></span>,
  },
  {
    clave: "mosaico",
    titulo: "Todas las láminas como tarjetas, por capítulo",
    rotulo: <span className="pulso-f6-vista-op"><LayoutGrid size={14} aria-hidden="true" /><span className="pulso-f6-vista-op-texto">Mosaico</span></span>,
  },
];

/** `ancho`: a todo el ancho de su columna y en partes iguales (en la estructura en lista). */
export function SelectorVistaEstructura({ className, ancho = false }: { className?: string; ancho?: boolean }) {
  const [vista, setVista] = useVistaEstructura();
  return (
    <RadioSegmentado
      etiqueta="Cómo ver la estructura"
      opciones={OPCIONES}
      valor={vista}
      onCambiar={setVista}
      ancho={ancho}
      className={["pulso-f6-vista-estructura", className].filter(Boolean).join(" ")}
    />
  );
}
