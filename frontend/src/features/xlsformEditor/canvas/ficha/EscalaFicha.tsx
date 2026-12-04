// Una escala numérica desde su ficha: el deslizador que ve el encuestado en la plataforma de campo, y su mínimo, máximo
// e intervalo. Escribe `parameters` (modeloEscala.ts); antes solo se cambiaban en el Editor XLSForm.

import { useEffect, useRef, useState } from "react";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { avisoEscala, escribirEscala, leerEscala, type Escala } from "./modeloEscala";

export function EscalaFicha({ parameters, onCambio }: { parameters: string | undefined; onCambio: (raw: string) => void }) {
  const escala = leerEscala(parameters);
  const aviso = avisoEscala(escala);
  // Un campo a medio escribir (vacío, o solo "-") no se guarda: queda lo último válido.
  const fijar = (clave: keyof Escala, texto: string) => {
    const n = Number(texto);
    if (texto.trim() === "" || !Number.isFinite(n)) return;
    onCambio(escribirEscala({ ...escala, [clave]: n }, parameters));
  };
  const campo = (clave: keyof Escala, etiqueta: string) => (
    <CampoEscala etiqueta={etiqueta} valor={escala[clave]} onTexto={(t) => fijar(clave, t)} />
  );
  return (
    <div className="xfh-escala">
      <div className="xfh-escala__deslizador" role="img" aria-label={`Deslizador de ${escala.start} a ${escala.end}`}>
        <span>{escala.start}</span>
        <span className="xfh-escala__riel" aria-hidden="true"><i /></span>
        <span>{escala.end}</span>
      </div>
      <div className="xfh-tres-campos">
        {campo("start", "Mínimo")}
        {campo("end", "Máximo")}
        {campo("step", "Intervalo")}
      </div>
      {aviso ? <p className="xfb-aviso" role="status">{aviso}</p> : null}
    </div>
  );
}

/** Un número que se puede dejar a medio escribir sin perderlo, y que toma el valor del archivo si cambia por fuera
 *  (deshacer, el Editor XLSForm) mientras no se está escribiendo en él. */
function CampoEscala({ etiqueta, valor, onTexto }: { etiqueta: string; valor: number; onTexto: (texto: string) => void }) {
  const [texto, setTexto] = useState(String(valor));
  const escribiendo = useRef(false);
  useEffect(() => {
    if (!escribiendo.current) setTexto(String(valor));
  }, [valor]);
  return (
    <PulsoField label={etiqueta}>
      <PulsoInput
        numeric
        type="number"
        value={texto}
        onFocus={() => { escribiendo.current = true; }}
        onBlur={() => { escribiendo.current = false; setTexto(String(valor)); }}
        onChange={(e) => { setTexto(e.target.value); onTexto(e.target.value); }}
      />
    </PulsoField>
  );
}
