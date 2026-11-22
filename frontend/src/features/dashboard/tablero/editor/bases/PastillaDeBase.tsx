/**
 * La base de una página o de un bloque dicha en una pastilla: el ícono de base y su rótulo. Solo se dibuja en
 * un estudio con varias bases; con una sola, nadie habla de bases.
 */

import { Database } from "../../../../../vendor/lucide-react";
import "./bases.css";

export function PastillaDeBase({ rotulo, tono = "neutro" }: { rotulo: string; tono?: "neutro" | "acento" | "falta" }) {
  return (
    <span className="tablero-base-pastilla" data-tono={tono} title={`Base ${rotulo}`}>
      <Database size={11} strokeWidth={2} aria-hidden="true" />
      <span className="pulso-sr-only">Base </span>
      {rotulo}
    </span>
  );
}
