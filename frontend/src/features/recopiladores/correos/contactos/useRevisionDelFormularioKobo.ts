// Revisión del formulario de Kobo elegido en Contactos › Enlace personal
// (ADR 0150 §4): al elegirlo, o al cambiar el nombre del campo, se pregunta a
// Kobo si tiene el campo oculto y si acepta respuestas sin iniciar sesión, para
// no enterarse recién en Envíos.

import { useEffect, useState } from "react";

import { apiMailContactosRevisarFormularioKobo } from "../../../../api/mailContactos";
import { mensajeDeError } from "../../../../components/errorPresentation";

export type RevisionDelFormulario =
  | { estado: "revisando" }
  | { estado: "listo" | "falta"; mensaje: string }
  | { estado: "error"; mensaje: string };

/** Espera antes de revisar tras un cambio del campo, para no consultar a Kobo por cada tecla. */
export const ESPERA_REVISION_MS = 400;

export function useRevisionDelFormularioKobo(
  activo: boolean,
  formulario: string,
  perfil: string,
  variable: string,
): RevisionDelFormulario | null {
  const [revision, setRevision] = useState<RevisionDelFormulario | null>(null);
  const campo = variable.trim();
  const pedir = activo && Boolean(formulario) && Boolean(campo);
  useEffect(() => {
    if (!pedir) { setRevision(null); return; }
    const control = new AbortController();
    setRevision({ estado: "revisando" });
    const espera = window.setTimeout(() => {
      apiMailContactosRevisarFormularioKobo(formulario, perfil, campo, control.signal)
        .then((r) => {
          if (control.signal.aborted) return;
          setRevision({ estado: r.listo ? "listo" : "falta", mensaje: r.mensaje });
        })
        .catch((causa: unknown) => {
          if (control.signal.aborted) return;
          const detalle = mensajeDeError(causa, "Kobo no respondió.");
          setRevision({ estado: "error", mensaje: `No se pudo revisar el formulario: ${detalle}` });
        });
    }, ESPERA_REVISION_MS);
    return () => { window.clearTimeout(espera); control.abort(); };
  }, [pedir, formulario, perfil, campo]);
  return pedir ? revision : null;
}
