// Candado de la barra de Cálculo de muestra y Hojas de ruta (ADR 0162).
//
// Con el diseño protegido aparece cerrado, en el color del módulo, y pide la
// clave para desbloquear en esta sesión. Desbloqueado aparece abierto y
// permite volver a bloquear. Sin clave en el proyecto no se dibuja.

import { useId, useState } from "react";

import { useProteccionDiseno } from "./store";
import { LockKeyhole, LockKeyholeOpen } from "../../vendor/lucide-react";
import { Popover } from "../../components/Popover";
import { PulsoButton } from "../../components/PulsoButton";
import { PulsoField } from "../../components/PulsoField";
import { PulsoInput } from "../../components/PulsoInput";
import "./candado-del-diseno.css";

function mensajeDeError(error: unknown): string {
  const texto = String((error as Error)?.message ?? error);
  // El código E_* va al final del mensaje, tras un separador: aquí basta la frase.
  return texto.replace(/\s\u00b7\s.*$/, "");
}

export function CandadoDelDiseno({ compacto = false }: { compacto?: boolean }) {
  const { estado, desbloquear, bloquear } = useProteccionDiseno();
  const [abierto, setAbierto] = useState(false);
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const idTitulo = useId();

  if (!estado.activa) return null;
  const bloqueada = estado.bloqueada;
  const Icono = bloqueada ? LockKeyhole : LockKeyholeOpen;
  const rotulo = bloqueada ? "Diseño protegido" : "Diseño desbloqueado";

  function cambiarAbierto(siguiente: boolean) {
    setAbierto(siguiente);
    if (!siguiente) {
      setClave("");
      setError("");
    }
  }

  async function enviar() {
    if (!clave || ocupado) return;
    setOcupado(true);
    setError("");
    try {
      await desbloquear(clave);
      cambiarAbierto(false);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  async function volverABloquear() {
    setOcupado(true);
    try {
      await bloquear();
      cambiarAbierto(false);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Popover
      open={abierto}
      onOpenChange={cambiarAbierto}
      align="end"
      maxWidth={300}
      enfocarPanel
      ariaLabel={rotulo}
      className="candado-diseno-panel"
      trigger={(
        <button
          type="button"
          className="candado-diseno"
          data-estado={bloqueada ? "bloqueado" : "abierto"}
          data-compacto={compacto ? "true" : undefined}
          aria-label={`${rotulo}. ${bloqueada ? "Desbloquear con la clave" : "Volver a bloquear"}`}
          aria-expanded={abierto}
        >
          <Icono size={15} strokeWidth={2} aria-hidden="true" />
          {compacto ? null : <span>{bloqueada ? "Protegido" : "Desbloqueado"}</span>}
        </button>
      )}
    >
      <div className="candado-diseno-cuerpo" aria-labelledby={idTitulo} data-protegido-libre>
        <p className="candado-diseno-titulo" id={idTitulo}>{rotulo}</p>
        {bloqueada ? (
          <div className="candado-diseno-form">
            <p className="candado-diseno-texto">
              Cálculo de muestra, Hojas de ruta y el tipo de estudio se pueden ver pero no cambiar.
            </p>
            <PulsoField label="Clave" error={error || undefined}>
              <PulsoInput
                type="password"
                size="sm"
                autoComplete="off"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  void enviar();
                }}
              />
            </PulsoField>
            <div className="candado-diseno-acciones">
              <PulsoButton variant="primary" size="sm" disabled={!clave || ocupado} onClick={() => void enviar()}>
                Desbloquear
              </PulsoButton>
            </div>
          </div>
        ) : (
          <div className="candado-diseno-form">
            <p className="candado-diseno-texto">
              Desbloqueado en esta sesión. El archivo guardado se sigue abriendo protegido.
            </p>
            {error ? <p className="candado-diseno-error" role="alert">{error}</p> : null}
            <div className="candado-diseno-acciones">
              <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => void volverABloquear()}>
                Volver a bloquear
              </PulsoButton>
            </div>
          </div>
        )}
      </div>
    </Popover>
  );
}
