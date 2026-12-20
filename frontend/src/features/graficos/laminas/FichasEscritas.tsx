// Códigos o respuestas que se escriben de a uno cuando la pregunta no trae su lista de categorías (respaldo de
// SelectorCategorias). Antes era un texto "1, 2, 88" separado por comas (Gonzalo, 2026-12-20: nada de escribir listas
// con comas o con enter). Cada valor se agrega con su botón y queda como ficha que se quita con su X.

import { useState } from "react";
import { Plus } from "../../../vendor/lucide-react";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { PulsoButton } from "../../../components/PulsoButton";
import { agregarFicha } from "./modeloFichasEscritas";
import "./fichasEscritas.css";

type Props = {
  id: string;
  valores: readonly string[];
  onCambio: (valores: string[]) => void;
  /** Nombre del campo para el lector de pantalla, p. ej. "Código de la respuesta". */
  rotulo: string;
  placeholder?: string;
  describe?: string;
};

export function FichasEscritas({ id, valores, onCambio, rotulo, placeholder = "Código, p. ej. 88", describe }: Props) {
  const [borrador, setBorrador] = useState("");
  const agregar = () => {
    const siguiente = agregarFicha(valores, borrador);
    if (siguiente !== valores) onCambio(siguiente);
    setBorrador("");
  };
  return (
    <div className="pulso-f6-fichas-escritas" data-qa="fichas-escritas">
      <div className="pulso-f6-fichas-escritas-entrada">
        <input id={id} className="pulso-f6-input" value={borrador} placeholder={placeholder} aria-label={rotulo} aria-describedby={describe}
          onChange={(e) => setBorrador(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); agregar(); } }} />
        <PulsoButton variant="secondary" size="sm" disabled={!borrador.trim()} onClick={agregar}>
          <Plus size={13} aria-hidden="true" /> Agregar
        </PulsoButton>
      </div>
      {valores.length > 0 && (
        <div className="pulso-f6-fichas-escritas-lista" role="group" aria-label={`${rotulo}: agregados`}>
          {valores.map((v) => {
            const quitar = () => onCambio(valores.filter((x) => x !== v));
            return <ChipSeleccion key={v} etiqueta={v} activo onAlternar={quitar} onQuitar={quitar} etiquetaQuitar={`Quitar ${v}`} />;
          })}
        </div>
      )}
    </div>
  );
}
