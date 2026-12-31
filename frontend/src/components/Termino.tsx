// Un rótulo con su definición del vocabulario (lib/vocabulario.ts): subrayado de puntos y globo de ayuda al pasar el
// cursor o llegar con el teclado. Si el rótulo no está en el vocabulario, se dibuja tal cual.
import { terminoDelVocabulario } from "../lib/vocabulario";
import { Tooltip } from "./Tooltip";
import "./termino.css";

export function Termino({ children }: { children: string }) {
  const entrada = terminoDelVocabulario(children);
  if (!entrada) return <>{children}</>;
  return (
    <Tooltip titulo={entrada.termino} texto={entrada.definicion} lado="top">
      <span className="pulso-termino" tabIndex={0}>{children}</span>
    </Tooltip>
  );
}
