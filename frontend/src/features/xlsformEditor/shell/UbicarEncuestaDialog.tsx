// Diálogo del bloque "Ubicar la encuesta" (9 dic 2026): elige qué formulario del proyecto es la encuesta, qué pregunta
// tiene el código, dónde está el punto GPS y qué respuestas ve el supervisor. La escritura la hace
// state/ubicarEncuesta.ts; este diálogo solo junta las elecciones.

import { useEffect, useMemo, useState } from "react";
import { Dialog } from "../../../components/Dialog";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { apiXlsformFormGet, apiXlsformFormsList, type FormLibraryEntry } from "../../../api/xlsformEditor";
import type { XlsformEditorWorkbook } from "../types";
import { rowToRecord } from "../parsing/sheetUtils";
import { SelectorPreguntaFiltro, type PreguntaElegible } from "../choiceFilters/SelectorPreguntaFiltro";
import { codigoProbable, gpsProbable, preguntasDeEncuesta, type OpcionesUbicarEncuesta } from "../state/ubicarEncuesta";

const NUEVO = "__nuevo__";
// Datos que la plataforma llena sola: no sirven de referencia para el supervisor.
const METADATOS = new Set(["start", "end", "deviceid", "username"]);
const SIN_GPS = "__sin__";

type Props = {
  /** Formulario de control que se está editando: no se ofrece como encuesta. */
  formIdActivo: string | null;
  control: XlsformEditorWorkbook;
  onInsertar: (op: OpcionesUbicarEncuesta) => void;
  onCerrar: () => void;
};

export function UbicarEncuestaDialog({ formIdActivo, control, onInsertar, onCerrar }: Props) {
  const [formularios, setFormularios] = useState<FormLibraryEntry[] | null>(null);
  const [formId, setFormId] = useState<string>("");
  const [encuesta, setEncuesta] = useState<XlsformEditorWorkbook | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [codigo, setCodigo] = useState("");
  const [gps, setGps] = useState(SIN_GPS);
  const [clave, setClave] = useState<string[]>([]);
  const [codigoControl, setCodigoControl] = useState(NUEVO);
  // Lo elegido a mano; lo que la app propone al leer la encuesta no es un cambio.
  const [tocados, setTocados] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let vivo = true;
    apiXlsformFormsList()
      .then((r) => {
        if (!vivo) return;
        const otros = r.forms.filter((f) => f.id !== formIdActivo);
        setFormularios(otros);
        if (otros.length === 1) setFormId(otros[0]!.id);
      })
      .catch((e: unknown) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo leer la lista de formularios."); });
    return () => { vivo = false; };
  }, [formIdActivo]);

  useEffect(() => {
    if (!formId) return;
    let vivo = true;
    setEncuesta(null);
    apiXlsformFormGet(formId)
      .then((r) => {
        if (!vivo) return;
        if (!r.form) { setError("Ese formulario no tiene preguntas guardadas."); return; }
        setError(null);
        setEncuesta(r.form.workbook);
        const p = preguntasDeEncuesta(r.form.workbook);
        setCodigo(codigoProbable(p) ?? "");
        setGps(gpsProbable(p) ?? SIN_GPS);
        setClave([]);
      })
      .catch((e: unknown) => { if (vivo) setError(e instanceof Error ? e.message : "No se pudo abrir ese formulario."); });
    return () => { vivo = false; };
  }, [formId]);

  const preguntas = useMemo(() => (encuesta ? preguntasDeEncuesta(encuesta) : []), [encuesta]);
  const elegibles: PreguntaElegible[] = useMemo(
    () => preguntas.filter((p) => p.name !== codigo && p.name !== gps && !METADATOS.has(p.base)).map((p) => ({ name: p.name, titulo: p.label, baseType: p.base })),
    [preguntas, codigo, gps],
  );
  const textosDelControl = useMemo(() => control.survey.rows
    .map((_, i) => rowToRecord(control.survey, i))
    .filter((r) => /^(text|barcode|integer)\b/.test((r.type ?? "").trim()) && (r.name ?? "").trim())
    .map((r) => ({ value: r.name!.trim(), label: `${r.name!.trim()}${r.label ? `: ${r.label}` : ""}` })), [control]);

  const listo = !!encuesta && !!codigo;
  const insertar = () => {
    if (!encuesta || !codigo) return;
    onInsertar({ formId, encuesta, codigoEnEncuesta: codigo, codigoEnControl: codigoControl === NUEVO ? null : codigoControl, gps: gps === SIN_GPS ? null : gps, clave });
  };
  const tocar = (dato: string, fijar: (valor: string) => void) => (valor: string) => {
    fijar(valor);
    setTocados((antes) => new Set(antes).add(dato));
  };
  const alternar = (name: string) => setClave((c) => (c.includes(name) ? c.filter((x) => x !== name) : [...c, name]));

  return (
    <Dialog
      open
      onOpenChange={(abierto) => { if (!abierto) onCerrar(); }}
      size="md"
      cambiosSinGuardar={{ cantidad: tocados.size + clave.length, guardar: insertar, etiqueta: "Agregar", puedeGuardar: listo }}
      title="Ubicar la encuesta"
      className="xcf-dialogo-kit"
      footer={(
        <>
          <PulsoButton variant="secondary" size="md" onClick={onCerrar}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" size="md" disabled={!listo} onClick={insertar}>Agregar el bloque</PulsoButton>
        </>
      )}
    >
      <div className="xcf-dialogo-kit__cuerpo">
        {formularios && formularios.length === 0 ? (
          <p className="xcf-nota" role="status">El proyecto no tiene otro formulario. Crea o importa primero la encuesta que se va a supervisar.</p>
        ) : (
          <PulsoField label="Encuesta que se supervisa">
            <PulsoSelect value={formId || undefined} onValueChange={tocar("formulario", setFormId)} placeholder={formularios ? "Elige un formulario" : "Cargando"}
              options={(formularios ?? []).map((f) => ({ value: f.id, label: f.name }))} />
          </PulsoField>
        )}
        {error ? <p className="xcf-nota" role="alert">{error}</p> : null}
        {encuesta ? (
          <>
            <PulsoFieldRow geometryGroup="xlsform/ubicar-encuesta">
            <PulsoField label="Pregunta con el código">
              <PulsoSelect value={codigo || undefined} onValueChange={tocar("codigo", setCodigo)} placeholder="Elige la pregunta"
                options={preguntas.filter((p) => p.base !== "geopoint" && p.base !== "start-geopoint").map((p) => ({ value: p.name, label: `${p.name}: ${p.label}`, textValue: `${p.name} ${p.label}` }))} />
            </PulsoField>
            <PulsoField label="Punto GPS">
              <PulsoSelect value={gps} onValueChange={tocar("gps", setGps)}
                options={[{ value: SIN_GPS, label: "La encuesta no guarda ubicación" }, ...preguntas.filter((p) => p.base === "geopoint" || p.base === "start-geopoint").map((p) => ({ value: p.name, label: `${p.name}: ${p.label}` }))]} />
            </PulsoField>
            <PulsoField label="Dónde escribe el código el supervisor">
              <PulsoSelect value={codigoControl} onValueChange={tocar("control", setCodigoControl)}
                options={[{ value: NUEVO, label: "Pregunta nueva \"Código de la encuesta\"" }, ...textosDelControl]} />
            </PulsoField>
            </PulsoFieldRow>
            <span className="xcf-campo__rot">Respuestas que ve el supervisor ({clave.length})</span>
            <SelectorPreguntaFiltro preguntas={elegibles} elegidas={clave} onElegir={alternar} etiqueta="Respuestas que ve el supervisor" multiple />
            <p className="xcf-nota">El supervisor escribe el código y el formulario busca la encuesta. Las respuestas se muestran de solo lectura. Kobo enlaza los dos proyectos al publicar este formulario, y las encuestas nuevas aparecen con unos minutos de retraso.</p>
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
