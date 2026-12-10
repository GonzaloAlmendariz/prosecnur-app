// La franja "Uso y Kobo" de la tarjeta de un formulario en Formularios: qué uso tiene, si un formulario de control
// cumple los campos que exige su estudio y si ya está en Kobo. Abre el diálogo donde se cambia.

import { useState } from "react";
import { ClipboardCheck, ListChecks, UploadCloud } from "../../vendor/lucide-react";
import type { FormularioDelEstudio } from "../../api/formulariosConexion";
import { UsoYKoboDialog } from "./UsoYKoboDialog";

export function UsoDelFormulario({ formId, formName, formulario, onCambio }: {
  formId: string;
  formName: string;
  formulario?: FormularioDelEstudio;
  onCambio?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const uso = formulario?.uso ?? "encuesta";
  const control = uso !== "encuesta";
  const faltan = formulario?.faltan.length ?? 0;
  const kobo = formulario?.kobo ?? null;
  return (
    <div className="fcx-franja" data-uso={formulario?.uso ?? "encuesta"}>
      <span className={`fcx-franja-dato${control && faltan ? " is-aviso" : ""}`}>
        {control ? <ClipboardCheck size={13} aria-hidden="true" /> : <ListChecks size={13} aria-hidden="true" />}
        <span>
          {uso === "control" ? "Control de campo" : uso === "registro" ? "Registro de datos" : "Encuesta del estudio"}
          {control && faltan ? <em>, falta{faltan === 1 ? "" : "n"} {faltan} campo{faltan === 1 ? "" : "s"}</em> : null}
        </span>
      </span>
      <span className={`fcx-franja-dato${kobo ? " is-ok" : ""}`}>
        <UploadCloud size={13} aria-hidden="true" />
        <span>{kobo ? (kobo.origen === "publicado" ? "En Kobo" : "Vinculado a Kobo") : "Sin Kobo"}</span>
      </span>
      <button type="button" className="fcx-franja-boton" onClick={() => setAbierto(true)} aria-label={`Uso y Kobo de ${formName}`}>
        Uso y Kobo
      </button>
      {abierto ? <UsoYKoboDialog formId={formId} abierto={abierto} onCerrar={() => setAbierto(false)} onCambio={onCambio} /> : null}
    </div>
  );
}
