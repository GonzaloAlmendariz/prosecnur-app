import { useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { CheckCircle2, Loader2, Trash2, Upload, type LucideIcon } from "../../../vendor/lucide-react";
import "./tarjetaSubida.css";

/**
 * El paso de un archivo (formulario o respuestas) en la carga de una base: una
 * zona de arrastre que ocupa el paso y, con el archivo leído, su fila y lo que
 * se encontró en él.
 *
 * Tres motivos distintos lo detienen y no se mezclan (3.3 del checklist de la
 * subida): su propio archivo se está subiendo o leyendo (`enCurso`, que la zona
 * dice con un indicador de actividad); otra operación de carga está en curso
 * (`ocupado`); o le falta el formulario (`faltaFormulario`, solo las respuestas).
 */
export function PasoDeArchivo({
  kind, icon: Icon, title, accept, acceptLabel, archivo, done, ocupado, enCurso, faltaFormulario = false, resumen, alternativa, onPick, onRemove,
}: {
  kind: "xlsform" | "data";
  icon: LucideIcon;
  title: string;
  accept: string;
  /** Los formatos que admite, en palabras. */
  acceptLabel: string;
  /** El nombre del archivo cargado; `null` si no se sabe. */
  archivo: string | null;
  done: boolean;
  /** Hay una operación de carga en curso (esta u otra): no se elige ni se quita nada. */
  ocupado: boolean;
  /** La fase de la subida de este archivo ("Subiendo X", "Leyendo X"); `null` si no es la suya. */
  enCurso: string | null;
  /** Las respuestas esperan al formulario. */
  faltaFormulario?: boolean;
  resumen: ReactNode | null;
  /** Otra forma de obtener el insumo sin subir un archivo (el formulario del editor). */
  alternativa?: ReactNode;
  onPick: (file?: File) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const enEspera = faltaFormulario && !done && !enCurso;
  const inactiva = ocupado || enEspera;
  const objeto = kind === "xlsform" ? "el formulario" : "las respuestas";
  const leido = done && !enCurso;
  const arrastre = {
    onDragOver: (e: DragEvent) => { e.preventDefault(); if (!inactiva) setEncima(true); },
    onDragLeave: () => setEncima(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setEncima(false);
      if (!inactiva) onPick(e.dataTransfer.files?.[0]);
    },
  };
  return (
    <section
      className="pulso-subida"
      data-insumo={kind}
      data-leido={leido ? "" : undefined}
      aria-label={title}
      aria-busy={enCurso ? true : undefined}
      data-qa-geometry-group="carga/subida-paso"
      data-qa-geometry-contract="intrinsic"
    >
      <input
        ref={entrada}
        id={id}
        type="file"
        accept={accept}
        className="pulso-sr-only"
        // Con el archivo leído, "Reemplazar" es el control; el campo no repite la parada del teclado.
        tabIndex={leido ? -1 : undefined}
        aria-hidden={leido || undefined}
        aria-label={leido ? undefined : `${title}: elegir el archivo`}
        disabled={inactiva}
        onChange={(e) => {
          const elegido = e.target.files?.[0];
          onPick(elegido);
        }}
        onClick={(e) => { e.currentTarget.value = ""; }}
      />
      {leido ? (
        <div className="pulso-subida-archivo" data-solo={resumen ? undefined : ""} data-encima={encima ? "" : undefined} {...arrastre}>
          <span className="pulso-subida-archivo-icono" aria-hidden="true"><CheckCircle2 size={20} /></span>
          <span className="pulso-subida-archivo-texto">
            <strong title={archivo ?? undefined}>{archivo ?? title}</strong>
            <small>{archivo ? title : "Cargado"}</small>
          </span>
          <span className="pulso-subida-archivo-acciones">
            <PulsoButton variant="secondary" size="sm" disabled={ocupado} aria-label={`Reemplazar ${objeto}`} onClick={() => entrada.current?.click()}>
              <Upload size={13} aria-hidden="true" />Reemplazar
            </PulsoButton>
            <PulsoButton variant="ghost" size="sm" disabled={ocupado} aria-label={`Quitar ${objeto}`} onClick={onRemove}>
              <Trash2 size={13} aria-hidden="true" />Quitar
            </PulsoButton>
          </span>
        </div>
      ) : (
        <label
          htmlFor={id}
          className="pulso-subida-zona"
          data-encima={encima ? "" : undefined}
          data-en-curso={enCurso ? "" : undefined}
          aria-disabled={inactiva || undefined}
          {...arrastre}
        >
          <span className="pulso-subida-zona-icono" aria-hidden="true">
            {enCurso ? <Loader2 size={24} className="pulso-spin" /> : <Icon size={24} />}
          </span>
          <strong className="pulso-subida-zona-titulo">{title}</strong>
          <span className="pulso-subida-zona-accion" role="status" aria-live="polite">
            {enCurso ?? (enEspera ? "Carga primero el formulario" : "Arrastra el archivo aquí o haz clic para elegirlo")}
          </span>
          {enCurso || enEspera ? null : <small>{acceptLabel}</small>}
        </label>
      )}
      {leido || enCurso ? null : alternativa}
      {leido && resumen ? <div className="pulso-subida-resumen">{resumen}</div> : null}
    </section>
  );
}
