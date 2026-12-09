// Piezas comunes de la ficha del Constructor: el bloque con su rótulo, el campo de texto que crece con su contenido
// (sin asa, C9) y el botón que lleva a otra pestaña.

import { useEffect, useId, useReducer, type ReactNode } from "react";
import { ArrowRight } from "../../../../vendor/lucide-react";
import type { ColumnaRegla, LecturaRegla } from "../../reglas/piezas";
import { PiezasLectura } from "../../kit/CuerpoPanelMarca";
import { borradorCampo } from "./modeloFicha";

export function BloqueFicha({ titulo, accion, children, className }: { titulo: string; accion?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section className={className ? `xfh-bloque ${className}` : "xfh-bloque"} aria-labelledby={id}>
      <h3 className="xfh-bloque__tit">
        <span id={id}>{titulo}</span>
        {accion}
      </h3>
      {children}
    </section>
  );
}

export function CampoTexto({
  etiqueta,
  valor,
  onCambio,
  grande,
  multilinea,
  placeholder,
  ayuda,
  enterConfirma,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  grande?: boolean;
  multilinea?: boolean;
  placeholder?: string;
  ayuda?: ReactNode;
  /** Un título de una línea que ajusta al ancho: Enter lo da por escrito en vez de meter un salto de línea. */
  enterConfirma?: boolean;
}) {
  const id = useId();
  const [borrador, enviar] = useReducer(borradorCampo, { texto: valor, enFoco: false });
  useEffect(() => enviar({ tipo: "valor", valor }), [valor]);
  const comun = {
    id,
    value: borrador.texto,
    placeholder,
    onFocus: () => enviar({ tipo: "foco" }),
    onBlur: () => enviar({ tipo: "desenfoque" }),
    onChange: (e: { target: { value: string } }) => { enviar({ tipo: "tecleo", texto: e.target.value }); onCambio(e.target.value); },
  };
  return (
    <div className="xfh-campo">
      <label htmlFor={id}>{etiqueta}</label>
      {multilinea ? (
        <textarea
          {...comun}
          className={grande ? "xfh-texto is-grande" : "xfh-texto"}
          rows={1}
          onKeyDown={enterConfirma ? (e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.blur();
          } : undefined}
        />
      ) : (
        <input {...comun} className="xfh-texto" />
      )}
      {ayuda ? <small className="xfh-campo__ayuda">{ayuda}</small> : null}
    </div>
  );
}

export function BotonIr({ children, onClick, primario }: { children: ReactNode; onClick: () => void; primario?: boolean }) {
  return (
    <button type="button" className={primario ? "xfh-boton is-primario" : "xfh-boton"} onClick={onClick}>
      {children}
      <ArrowRight size={13} aria-hidden="true" className="xfh-boton__flecha" />
    </button>
  );
}

export function EnlaceIr({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="xfh-enlace" onClick={onClick}>
      {children}
      <ArrowRight size={12} aria-hidden="true" className="xfh-boton__flecha" />
    </button>
  );
}

/** La frase del motor; si no la traduce lo dice, sin inventar una. */
export function Lectura({ lectura, corta }: { lectura: LecturaRegla; corta?: boolean }) {
  if (lectura.tecnica) {
    return <span className="xfh-lectura__tecnica">{corta ? "El motor todavía no traduce esta regla" : "El motor todavía no traduce esta regla."}</span>;
  }
  return <PiezasLectura piezas={lectura.piezas} />;
}

const NOMBRE_COLUMNA: Readonly<Record<ColumnaRegla, string>> = {
  relevant: "relevant",
  constraint: "constraint",
  calculation: "calculation",
  choice_filter: "choice_filter",
  required: "required",
};

/** Código XLSForm de la regla, siempre a la vista con su rótulo: sin triángulo que despliega (E20). */
export function CodigoXlsform({ lineas }: { lineas: { columna: ColumnaRegla | string; raw: string }[] }) {
  if (!lineas.length) return null;
  return (
    <div className="xfh-codigo-xls">
      <span className="xfh-codigo-xls__rot">Código XLSForm</span>
      {lineas.map((l, i) => (
        <code key={i}>{`${NOMBRE_COLUMNA[l.columna as ColumnaRegla] ?? l.columna}: ${l.raw}`}</code>
      ))}
    </div>
  );
}
