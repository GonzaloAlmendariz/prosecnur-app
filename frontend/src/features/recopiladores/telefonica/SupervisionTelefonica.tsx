// Telefónica › Supervisión (ADR 0155 §2, etapa 6; vistas `telefonica.supervision.cortes` y
// `telefonica.supervision.columnas` del prototipo). Material define los cortes fechados y arma la base
// del supervisor; Monitoreo elige los casos de cada corte.
//
// Lo guardado vive en el backend (`material_telefonica_supervision`) y se escribe con la revisión leída;
// tras un guardado rechazado se relee para no pisar un cambio ajeno. Un backend sin estas rutas devuelve la
// lectura vacía con su causa (api/materialTelefonicaSupervision.ts): la vista la muestra sin romperse.
//
// Contrato de Superficie: los paneles son miembros del grupo `material-campo/telefonica/supervision/<pestaña>`
// (intrinsic) que declara el shell; el scroll es del panel de la sección (C4).

import { useCallback, useEffect, useState } from "react";

import type { ConfigTelefonica } from "../../../api/materialTelefonica";
import type { FilaDelLibro } from "../../../api/materialTelefonicaCasos";
import {
  apiTelefonicaSupervision,
  apiTelefonicaSupervisionGuardar,
  type CambioDeSupervision,
  type SupervisionTelefonica as DatosDeSupervision,
} from "../../../api/materialTelefonicaSupervision";
import { useColumnasSupervision } from "../supervision/useColumnasSupervision";
import { BaseDelSupervisor } from "./BaseDelSupervisor";
import { CortesDeSupervision } from "./CortesDeSupervision";
import { hoyIso } from "./modeloCortes";
import "./supervision.css";
import { mensajeDeError } from "../../../components/errorPresentation";

function mensaje(e: unknown, porDefecto: string): string {
  return mensajeDeError(e, porDefecto);
}

export type GuardarSupervision = (cambio: CambioDeSupervision) => Promise<boolean>;

/** Los cortes y la base de la campaña: se leen al abrir y se guardan con la revisión leída. */
export function useSupervisionTelefonica(campaignId: string) {
  const [datos, setDatos] = useState<DatosDeSupervision | null>(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      setDatos(await apiTelefonicaSupervision(campaignId));
      setError("");
    } catch (e: unknown) {
      setError(mensaje(e, "No se pudo leer la supervisión de la campaña."));
    } finally {
      setCargando(false);
    }
  }, [campaignId]);

  useEffect(() => { void recargar(); }, [recargar]);

  const guardar = useCallback<GuardarSupervision>(async (cambio) => {
    if (!datos || datos.causa) return false;
    setGuardando(true);
    setError("");
    try {
      setDatos(await apiTelefonicaSupervisionGuardar(campaignId, cambio, datos.revision));
      return true;
    } catch (e: unknown) {
      setError(mensaje(e, "No se pudo guardar la supervisión."));
      try {
        setDatos(await apiTelefonicaSupervision(campaignId));
      } catch {
        // El error del guardado ya explica el fallo; lo leído antes sigue en pantalla.
      }
      return false;
    } finally {
      setGuardando(false);
    }
  }, [campaignId, datos]);

  return { datos, cargando, guardando, error, recargar, guardar };
}

type Props = {
  campaignId: string;
  /** Las primeras filas del libro, para la vista previa de la base del supervisor. */
  primeras?: readonly FilaDelLibro[];
  pestana: string;
  config: ConfigTelefonica | null;
  /** Avisa al shell cuando lo que muestra la pestaña ya llegó (readiness). */
  onListo: (listo: boolean) => void;
  /** Fecha de hoy (ISO); se inyecta en las pruebas. */
  hoy?: string;
  /** El corte que pide la dirección (`foco`), p. ej. `lote-ronda-2` de una supervisión de antes. */
  foco?: string | null;
  /** Multiactor: el público de la campaña telefónica. */
  publico?: string | null;
};

export function SupervisionTelefonica({ campaignId, primeras, pestana, config, onListo, hoy = hoyIso(), foco = null, publico = null }: Props) {
  const sup = useSupervisionTelefonica(campaignId);
  const columnas = useColumnasSupervision(campaignId);
  const supListo = Boolean(sup.datos) || Boolean(sup.error);
  const columnasListas = Boolean(columnas.columnas) || Boolean(columnas.error);
  const listo = supListo && (pestana !== "columnas" || columnasListas);

  useEffect(() => { onListo(listo); }, [listo, onListo]);
  useEffect(() => () => onListo(false), [onListo]);

  if (pestana === "columnas") {
    return <BaseDelSupervisor primeras={primeras} sup={sup} columnas={columnas} config={config} />;
  }
  return <CortesDeSupervision campaignId={campaignId} sup={sup} hoy={hoy} foco={foco} publico={publico} />;
}

export type DatosDeLaSupervision = ReturnType<typeof useSupervisionTelefonica>;
