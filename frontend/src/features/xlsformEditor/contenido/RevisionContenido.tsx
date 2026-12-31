// Sugerencias de contenido con su cambio exacto. La misma lista se usa en los avisos y en el Resumen.

import { PulsoButton } from "../../../components/PulsoButton";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { SugerenciaDeContenido } from "./reglasDeRedaccion";
import "./contenido.css";

export type AccionesDeContenido = {
  sugerencias: readonly SugerenciaDeContenido[];
  onAplicar: (en: (draft: XlsformEditorWorkbook) => void) => void;
  onOmitir: (clave: string) => void;
  onIrAFila: (fila: number) => void;
};

const VISIBLES = 4;

export function RevisionContenido({ sugerencias, onAplicar, onOmitir, onIrAFila }: AccionesDeContenido) {
  return (
    <ul className="xf-contenido">
      {sugerencias.map((s) => (
        <li key={s.clave}>
          <div className="xf-contenido__texto">
            <strong>{s.titulo}</strong>
            <p>{s.detalle}</p>
          </div>
          {s.cambios.length ? (
            <ul className="xf-contenido__cambios" aria-label="Cambios">
              {s.cambios.slice(0, VISIBLES).map((c, i) => (
                <li key={i} className={c.rotulo ? "con-rotulo" : undefined}>
                  {c.rotulo ? <span title={c.rotulo}>{c.rotulo}</span> : null}
                  <del>{c.antes}</del>
                  <ins>{c.despues}</ins>
                </li>
              ))}
              {s.cambios.length > VISIBLES ? <li>Y {s.cambios.length - VISIBLES} más</li> : null}
            </ul>
          ) : null}
          <div className="xf-contenido__acciones">
            {s.aplicar ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => onAplicar(s.aplicar!.en)}>{s.aplicar.etiqueta}</PulsoButton>
            ) : null}
            {s.fila != null ? <PulsoButton variant="secondary" size="sm" onClick={() => onIrAFila(s.fila!)}>Abrir la pregunta</PulsoButton> : null}
            <PulsoButton variant="secondary" size="sm" onClick={() => onOmitir(s.clave)}>Omitir</PulsoButton>
          </div>
        </li>
      ))}
    </ul>
  );
}
