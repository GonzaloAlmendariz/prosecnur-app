// Ajustes, Proyecto: la protección del diseño con clave (ADR 0162).

import { useState, type FormEvent } from "react";

import { getSession } from "../../../api/core";
import { Alert } from "../../../components/Alert";
import { Panel } from "../../../components/Panel";
import { toast } from "../../../components/toasterStore";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { useProteccionDiseno } from "../../proteccionDiseno/store";
import { LockKeyhole, LockKeyholeOpen } from "../../../vendor/lucide-react";


function mensajeDeError(error: unknown): string {
  const texto = String((error as Error)?.message ?? error);
  // El código E_* va al final del mensaje, tras un separador: aquí basta la frase.
  return texto.replace(/\s\u00b7\s.*$/, "");
}

function fechaCorta(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return fecha.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
}

export function SeccionProyecto() {
  const { estado, cargando, activar, desbloquear, bloquear, quitar } = useProteccionDiseno();
  const [clave, setClave] = useState("");
  const [repetida, setRepetida] = useState("");
  const [claveQuitar, setClaveQuitar] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  if (!getSession()) {
    return (
      <div className="ajustes-seccion">
        <Alert kind="info">Abre un proyecto para proteger su diseño.</Alert>
      </div>
    );
  }

  async function hacer(accion: () => Promise<void>, ok: string) {
    setOcupado(true);
    setError("");
    try {
      await accion();
      setClave("");
      setRepetida("");
      setClaveQuitar("");
      toast.exito(ok);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  const noCoinciden = Boolean(repetida) && clave !== repetida;
  const corta = Boolean(clave) && clave.length < 4;

  function proteger(e: FormEvent) {
    e.preventDefault();
    if (!clave || corta || clave !== repetida) return;
    void hacer(() => activar(clave), "Diseño protegido. Guarda el proyecto para que el archivo lleve la clave.");
  }

  function desbloquearAqui(e: FormEvent) {
    e.preventDefault();
    if (!clave) return;
    void hacer(() => desbloquear(clave), "Desbloqueado en esta sesión.");
  }

  function quitarProteccion(e: FormEvent) {
    e.preventDefault();
    if (!claveQuitar) return;
    void hacer(() => quitar(claveQuitar), "Protección quitada. Guarda el proyecto para que el archivo quede sin clave.");
  }

  const desde = estado.activa ? fechaCorta(estado.desde) : "";

  return (
    <div className="ajustes-seccion" aria-busy={cargando}>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <Panel
        className="ajustes-grupo"
        aria-labelledby="ajustes-proteccion"
        title={<span id="ajustes-proteccion">Protección del diseño</span>}
        hint="Con la clave puesta, Cálculo de muestra, Hojas de ruta y el tipo de estudio de la Ficha se pueden ver pero no cambiar."
      >
        {!estado.activa ? (
          <form className="ajustes-proteccion" onSubmit={proteger}>
            <PulsoFieldRow geometryGroup="ajustes/proteccion/clave">
              <PulsoField label="Clave" error={corta ? "Al menos 4 caracteres." : undefined}>
                <PulsoInput type="password" autoComplete="new-password" maxLength={64} value={clave} onChange={(e) => setClave(e.target.value)} />
              </PulsoField>
              <PulsoField label="Repite la clave" error={noCoinciden ? "No coincide con la clave." : undefined}>
                <PulsoInput type="password" autoComplete="new-password" maxLength={64} value={repetida} onChange={(e) => setRepetida(e.target.value)} />
              </PulsoField>
            </PulsoFieldRow>
            <p className="ajustes-nota">La app no puede recuperar una clave olvidada. Anótala antes de enviar el proyecto.</p>
            <div className="ajustes-proteccion-acciones">
              <PulsoButton variant="primary" type="submit" disabled={ocupado || !clave || corta || clave !== repetida}>
                <LockKeyhole size={15} aria-hidden="true" /> Proteger el diseño
              </PulsoButton>
            </div>
          </form>
        ) : (
          <div className="ajustes-proteccion">
            <p className="ajustes-proteccion-estado" data-estado={estado.bloqueada ? "bloqueado" : "abierto"}>
              {estado.bloqueada ? <LockKeyhole size={16} aria-hidden="true" /> : <LockKeyholeOpen size={16} aria-hidden="true" />}
              <span>
                <strong>{estado.bloqueada ? "Bloqueado en esta sesión" : "Desbloqueado en esta sesión"}</strong>
                {desde ? <span>Protegido desde el {desde}. El archivo guardado se abre siempre bloqueado.</span> : null}
              </span>
            </p>
            {estado.bloqueada ? (
              <form className="ajustes-proteccion-fila" onSubmit={desbloquearAqui}>
                <PulsoField label="Clave">
                  <PulsoInput type="password" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} />
                </PulsoField>
                <PulsoButton variant="primary" type="submit" disabled={ocupado || !clave}>
                  Desbloquear
                </PulsoButton>
              </form>
            ) : (
              <div className="ajustes-proteccion-acciones">
                <PulsoButton variant="secondary" disabled={ocupado} onClick={() => void hacer(bloquear, "Bloqueado en esta sesión.")}>
                  <LockKeyhole size={15} aria-hidden="true" /> Volver a bloquear
                </PulsoButton>
              </div>
            )}
          </div>
        )}
      </Panel>
      {estado.activa ? (
        <Panel
          className="ajustes-grupo"
          aria-labelledby="ajustes-proteccion-quitar"
          title={<span id="ajustes-proteccion-quitar">Quitar la protección</span>}
          hint="El diseño vuelve a poder cambiarse por cualquiera que abra el proyecto."
        >
          <form className="ajustes-proteccion-fila" onSubmit={quitarProteccion}>
            <PulsoField label="Clave">
              <PulsoInput type="password" autoComplete="off" value={claveQuitar} onChange={(e) => setClaveQuitar(e.target.value)} />
            </PulsoField>
            <PulsoButton variant="danger" type="submit" disabled={ocupado || !claveQuitar}>
              <LockKeyholeOpen size={15} aria-hidden="true" /> Quitar la protección
            </PulsoButton>
          </form>
        </Panel>
      ) : null}
    </div>
  );
}
