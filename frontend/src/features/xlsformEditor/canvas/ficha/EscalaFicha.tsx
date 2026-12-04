// Los valores de una escala numérica, desde su ficha: una vista previa de lo que ve el encuestado y su mínimo, máximo e
// intervalo. Escribe `parameters` (modeloEscala.ts); antes solo se cambiaban en el Editor XLSForm.

import { useEffect, useRef, useState } from "react";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { avisoEscala, escribirEscala, leerEscala, valoresEscala, type Escala } from "./modeloEscala";

export function EscalaFicha({ parameters, onCambio }: { parameters: string | undefined; onCambio: (raw: string) => void }) {
  const escala = leerEscala(parameters);
  const aviso = avisoEscala(escala);
  const valores = valoresEscala(escala);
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
      {valores.length ? (
        <ol className="xfh-escala__muestra" aria-label="Valores de la escala">
          {valores.map((v, i) => <li key={i} className={v == null ? "is-salto" : undefined}>{v == null ? "…" : v}</li>)}
        </ol>
      ) : null}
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
