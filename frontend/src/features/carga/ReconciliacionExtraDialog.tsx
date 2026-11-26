import { useState } from "react";
import { PulsoSwitch } from "../../components/PulsoSwitch";
import { AlertTriangle, Check, Database, EyeOff, Info, Loader2 } from "../../vendor/lucide-react";
import { Dialog } from "../../components/Dialog";
import { PulsoButton } from "../../components/PulsoButton";
import type { ReconciliacionInfo } from "../../api/client";
import {
  avisoDatoPersonal,
  dialogTitle,
  fillLabel,
  initialIncluidas,
  toggleIncluida,
} from "./reconciliacionModel";
import "./reconciliacionDatoPersonal.css";
import { formatoConteo } from "../../lib/formatoNumero";

// Diálogo de reconciliación de variables data ↔ XLSForm.
//
// Se muestra cuando la data trae variables que ya no existen en el formulario
// (restos de versiones anteriores del XLSForm o columnas agregadas a propósito).
// Si aún no hay decisión vienen marcadas las que tienen dato en más de la mitad de
// los casos (`initialIncluidas`, regla `vieneMarcadaPorDefecto`). `onSave` persiste la
// decisión (POST) y devuelve el estado fresco; el diálogo maneja su propio
// estado de guardado y de error para que la página no cargue con eso.
export function ReconciliacionExtraDialog({
  info,
  onSave,
  onClose,
}: {
  info: ReconciliacionInfo;
  onSave: (incluidas: string[]) => Promise<ReconciliacionInfo>;
  onClose: () => void;
}) {
  const [incluidas, setIncluidas] = useState<string[]>(() => initialIncluidas(info));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const includedSet = new Set(incluidas);
  const nIncluidas = incluidas.length;

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      await onSave(incluidas);
      onClose();
    } catch (e: unknown) {
      setError((e as Error).message || "No se pudo guardar la decisión.");
    } finally {
      setSaving(false);
    }
  }

  const conteo =
    nIncluidas === 0
      ? "Ninguna variable se conservará"
      : `${nIncluidas} variable${nIncluidas === 1 ? "" : "s"} se conservará${nIncluidas === 1 ? "" : "n"} en la base`;

  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto) onClose();
      }}
      size="md"
      alto="contenido"
      tono="aviso"
      icon={<AlertTriangle size={18} />}
      title={dialogTitle(info.n_extra)}
      subtitle="Reconciliación de variables"
      dismissible={!saving}
      closeOnOutside={false}
      footerStatus={<span className="pulso-recon-count">{conteo}</span>}
      footer={
        <>
          <PulsoButton variant="secondary" onClick={onClose} disabled={saving}>
            Omitir
          </PulsoButton>
          <PulsoButton variant="primary" onClick={() => void handleSave()} disabled={saving}>
            {saving ? (
              <Loader2 size={15} className="pulso-spin" aria-hidden="true" />
            ) : (
              <Check size={15} aria-hidden="true" />
            )}
            Guardar
          </PulsoButton>
        </>
      }
    >
      <div className="pulso-recon-explain">
        <Info size={16} aria-hidden="true" />
        <p>
          Vienen en las respuestas pero no son preguntas del formulario. Vienen marcadas las que
          tienen dato en más de la mitad de los casos, salvo las que parecen datos personales; las
          demás suelen ser restos de una versión anterior. Puedes cambiar cualquiera.
        </p>
      </div>

      <ul
        className="pulso-recon-list"
        aria-label="Variables extra detectadas"
        data-qa-geometry-group="pulso-recon-list"
        data-qa-geometry-contract="intrinsic"
      >
        {info.extra.map((extra) => {
          const checked = includedSet.has(extra.name);
          const isEmpty = extra.kind === "vacia";
          const rowId = `pulso-recon-row-${extra.name}`;
          const personal = avisoDatoPersonal(extra);
          return (
            <li
              key={extra.name}
              className={`pulso-recon-row${isEmpty ? " is-empty" : ""}${checked ? " is-checked" : ""}`}
            >
              <label className="pulso-recon-row-label" htmlFor={rowId}>
                <PulsoSwitch
                  id={rowId}
                  size="sm"
                  className="pulso-recon-check"
                  ariaLabel={extra.name}
                  checked={checked}
                  disabled={saving}
                  onCheckedChange={() =>
                    setIncluidas((prev) => toggleIncluida(info.extra, prev, extra.name))
                  }
                />
                <span className="pulso-recon-row-name">{extra.name}</span>
                <span
                  className={`pulso-recon-badge${isEmpty ? " is-empty" : " is-data"}`}
                  title={
                    isEmpty
                      ? "Columna sin datos en esta base"
                      : `${formatoConteo(extra.n_fill)} respuestas con dato`
                  }
                >
                  {isEmpty ? (
                    <EyeOff size={12} aria-hidden="true" />
                  ) : (
                    <Database size={12} aria-hidden="true" />
                  )}
                  {fillLabel(extra)}
                </span>
              </label>
              {personal ? (
                <p className="pulso-recon-personal">
                  <strong>{personal.rotulo}</strong>
                  {personal.causa ? `. ${personal.causa}.` : "."}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      {error && (
        <div className="pulso-recon-error" role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
    </Dialog>
  );
}
