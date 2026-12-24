// "Agregar base" desde archivos (propuesta F): una base nueva con su nombre, su formulario (XLSForm) y sus respuestas.
// Sube los dos archivos y registra la base (`POST /api/estudio/base`); las demás bases no se tocan.
// C-05: dos zonas de arrastre grandes que muestran el archivo elegido (nombre y tamaño) y "Reemplazar"; la acción
// "Crear la base" va al pie del diálogo (`destinoAccion`), primaria y con el motivo mientras no se puede.

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { apiUpload, uploadKindForDataFile } from "../../../api/client";
import { apiEstudioAddBase, apiEstudioGet, type EstudioPayload } from "../../../api/estudio";
import { useArchivoEnTraslado } from "../../../lib/archivoEnTraslado";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { ErrorBlock } from "../../../components/States";
import { CheckCircle2, FileSpreadsheet, Upload } from "../../../vendor/lucide-react";
import "../pestanas/bases/bases.css";

export function errorNombreBase(nombre: string, existentes: readonly string[]): string | null {
  const n = nombre.trim();
  if (!n) return null; // vacío: el motor le pone uno
  if (/\s|\$/.test(n)) return 'Sin espacios ni "$": por ejemplo "egresados" o "docentes_tp".';
  if (existentes.includes(n)) return "Ya hay una base con ese nombre.";
  return null;
}

/** Tamaño de un archivo para leerlo de un vistazo: "820 KB", "3.4 MB". */
export function tamanoDeArchivo(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Por qué todavía no se puede crear la base; `null` si se puede. */
export function motivoParaNoCrear(estado: { formulario: boolean; respuestas: boolean; problemaDelNombre: string | null }): string | null {
  if (!estado.formulario && !estado.respuestas) return "Faltan el formulario y las respuestas";
  if (!estado.formulario) return "Falta el formulario";
  if (!estado.respuestas) return "Faltan las respuestas";
  if (estado.problemaDelNombre) return "Revisa el nombre de la base";
  return null;
}

function ZonaDeArchivo({ rotulo, ayuda, aceptar, archivo, deshabilitada, onArchivo }: {
  rotulo: string;
  ayuda: string;
  aceptar: string;
  archivo: File | null;
  deshabilitada: boolean;
  onArchivo: (f: File | null) => void;
}) {
  const id = useId();
  const [encima, setEncima] = useState(false);
  return (
    <label
      htmlFor={id}
      className="pulso-bases-zona"
      data-listo={archivo ? "" : undefined}
      data-encima={encima ? "" : undefined}
      data-qa-geometry-member=""
      aria-disabled={deshabilitada || undefined}
      onDragOver={(e) => { e.preventDefault(); if (!deshabilitada) setEncima(true); }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => {
        e.preventDefault();
        setEncima(false);
        const elegido = e.dataTransfer.files?.[0];
        if (elegido && !deshabilitada) onArchivo(elegido);
      }}
    >
      <span className="pulso-bases-zona-icono" aria-hidden="true">
        {archivo ? <CheckCircle2 size={20} /> : <FileSpreadsheet size={20} />}
      </span>
      <strong className="pulso-bases-zona-rotulo">{rotulo}</strong>
      {archivo ? (
        <>
          <span className="pulso-bases-zona-archivo" title={archivo.name}>{archivo.name}</span>
          <small className="pulso-bases-zona-ayuda">{tamanoDeArchivo(archivo.size)}</small>
          <span className="pulso-bases-zona-accion">Reemplazar</span>
        </>
      ) : (
        <>
          <span className="pulso-bases-zona-ayuda">Arrastra el archivo aquí o haz clic para elegirlo</span>
          <small className="pulso-bases-zona-ayuda">{ayuda}</small>
        </>
      )}
      <input
        id={id}
        type="file"
        accept={aceptar}
        className="pulso-sr-only"
        disabled={deshabilitada}
        onChange={(e) => {
          const elegido = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (elegido) onArchivo(elegido);
        }}
      />
    </label>
  );
}

export function NuevaBaseArchivos({ estudio, onCambio, destinoAccion = null }: {
  estudio: EstudioPayload;
  onCambio: (p: EstudioPayload) => Promise<void> | void;
  /** El pie del diálogo, donde va "Crear la base". Sin él, la acción va debajo de las zonas. */
  destinoAccion?: HTMLElement | null;
}) {
  const idMotivo = useId();
  const [nombre, setNombre] = useState("");
  const [formulario, setFormulario] = useState<File | null>(null);
  const [respuestas, setRespuestas] = useState<File | null>(() => useArchivoEnTraslado.getState().archivo);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");
  const [cambiados, setCambiados] = useState(false);
  // El archivo que llegó de otro módulo ya está elegido aquí.
  useEffect(() => useArchivoEnTraslado.getState().retirar(), []);
  const problema = errorNombreBase(nombre, Object.keys(estudio.bases ?? {}));
  const motivo = motivoParaNoCrear({ formulario: !!formulario, respuestas: !!respuestas, problemaDelNombre: problema });
  const listo = motivo === null && !subiendo;

  const crear = async () => {
    if (!formulario || !respuestas) return;
    setSubiendo(true);
    setError("");
    setCambiados(false);
    try {
      const xls = await apiUpload(formulario, "xlsform");
      const data = await apiUpload(respuestas, uploadKindForDataFile(respuestas));
      await apiEstudioAddBase({ nombre: nombre.trim() || undefined, xlsform_file_id: xls.file_id, data_file_id: data.file_id });
      // El recorrido se cierra aquí: lo elegido no se vacía, para que el diálogo no quede en blanco mientras sale.
      await onCambio(await apiEstudioGet());
    } catch (e) {
      setCambiados((e as { code?: string })?.code === "E_DATA_ES_CUESTIONARIO");
      setError(e instanceof Error ? e.message : "No se pudo crear la base.");
    } finally {
      setSubiendo(false);
    }
  };

  const accion = (
    <span className="pulso-bases-crear">
      {motivo && !subiendo ? <small id={idMotivo} className="pulso-bases-crear-motivo">{motivo}</small> : null}
      <PulsoButton
        variant="primary"
        size="md"
        disabled={!listo}
        aria-describedby={motivo && !subiendo ? idMotivo : undefined}
        onClick={() => void crear()}
      >
        <Upload size={14} aria-hidden="true" />{subiendo ? "Creando la base" : "Crear la base"}
      </PulsoButton>
    </span>
  );

  return (
    <div className="pulso-bases-nueva">
      <div className="pulso-bases-nueva-nombre">
        <PulsoField label="Nombre de la base" hint="Si lo dejas vacío, las bases se numeran: Base 1, Base 2." error={problema ?? undefined}>
          <PulsoInput size="md" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Por ejemplo, egresados" />
        </PulsoField>
      </div>
      <div className="pulso-bases-zonas" data-qa-geometry-group="carga/bases-nueva-zonas" data-qa-geometry-contract="equal">
        <ZonaDeArchivo rotulo="Formulario" ayuda="XLSForm en Excel (.xlsx)" aceptar=".xlsx,.xls" archivo={formulario} deshabilitada={subiendo} onArchivo={setFormulario} />
        <ZonaDeArchivo rotulo="Respuestas" ayuda="Excel, CSV, SPSS o ZIP" aceptar=".xlsx,.csv,.sav,.zip" archivo={respuestas} deshabilitada={subiendo} onArchivo={setRespuestas} />
      </div>
      {error ? (
        <ErrorBlock
          label="No se pudo crear la base"
          detail={error}
          variante="enmarcado"
          acciones={cambiados ? (
            <PulsoButton
              variant="secondary"
              size="md"
              onClick={() => { setFormulario(respuestas); setRespuestas(formulario); setError(""); setCambiados(false); }}
            >
              Intercambiar los archivos
            </PulsoButton>
          ) : undefined}
        />
      ) : null}
      {destinoAccion ? createPortal(accion, destinoAccion) : <div className="pulso-bases-acciones">{accion}</div>}
    </div>
  );
}
