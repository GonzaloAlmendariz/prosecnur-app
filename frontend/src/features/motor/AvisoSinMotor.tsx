// Aviso común a todos los módulos cuando el motor de la app (el backend R que
// sirve `/api/*`) deja de responder. Procesamiento cambia su sección por la
// vista propia (procesamiento/sinMotor); el resto de los módulos no tenía nada:
// cada pedido fallido pintaba "Failed to fetch" en su panel y nadie decía que
// la causa era una sola.
//
// A diferencia de la guarda de Procesamiento, este aviso NO desmonta la vista:
// el editor de formularios, una plantilla de correo o el tablero pueden tener
// cambios en pantalla que se perderían al desmontarlos. La banda queda encima y
// la vista sigue donde estaba; al volver el motor, la banda se va sola.

import { useCallback, useEffect, useState } from "react";
import { PlugZap, RefreshCw } from "lucide-react";

import { apiHealth } from "../../api/core";
import { PulsoButton } from "../../components/PulsoButton";
import { useMotorSinRespuesta } from "../procesamiento/sinMotor/SinMotor";
import { esperaDelIntento, LATIDO_DEL_MOTOR_MS, textoDeEspera } from "../procesamiento/sinMotor/modeloSinMotor";
import "./aviso-sin-motor.css";

/** Con la app quieta ningún pedido falla y la caída no se notaba: cada tanto se toca /api/system/health. */
export function useLatidoDelMotor(activo: boolean) {
  useEffect(() => {
    if (!activo) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      apiHealth().catch(() => undefined);
    }, LATIDO_DEL_MOTOR_MS);
    return () => window.clearInterval(id);
  }, [activo]);
}

export function AvisoSinMotor({ latido = true }: { latido?: boolean }) {
  const sinRespuesta = useMotorSinRespuesta();
  useLatidoDelMotor(latido && !sinRespuesta);
  if (!sinRespuesta) return null;
  return <BandaSinMotor />;
}

function BandaSinMotor() {
  const [intento, setIntento] = useState(0);
  const [restante, setRestante] = useState(() => esperaDelIntento(0));
  const [probando, setProbando] = useState(false);

  // Si responde, `apiFetch` lo publica y la banda se desmonta sola.
  const probar = useCallback(() => {
    setProbando(true);
    apiHealth().then(
      () => undefined,
      () => {
        setProbando(false);
        setIntento((n) => {
          const siguiente = n + 1;
          setRestante(esperaDelIntento(siguiente));
          return siguiente;
        });
      },
    );
  }, []);

  useEffect(() => {
    if (probando) return undefined;
    if (restante <= 0) {
      probar();
      return undefined;
    }
    const reloj = window.setTimeout(() => setRestante((s) => s - 1), 1000);
    return () => window.clearTimeout(reloj);
  }, [probando, restante, probar]);

  return (
    <div className="pulso-aviso-sin-motor" role="alert" data-audit-ready="aviso-sin-motor">
      <PlugZap size={18} aria-hidden="true" className="pulso-aviso-sin-motor-icono" />
      <div className="pulso-aviso-sin-motor-texto">
        <strong>Se perdió la conexión con el motor de la app</strong>
        <span>
          Lo que hagas mientras tanto no llega al proyecto. Si no vuelve en un minuto, cierra la app y
          ábrela de nuevo; lo que ya estaba guardado en el proyecto no cambia.
        </span>
      </div>
      <span className="pulso-aviso-sin-motor-espera" role="status" data-intento={intento}>
        <span className="pulso-states-spinner" aria-hidden="true" />
        {textoDeEspera(restante, probando)}
      </span>
      <PulsoButton variant="secondary" size="sm" disabled={probando} onClick={probar}>
        <RefreshCw size={14} aria-hidden="true" />
        Reintentar ahora
      </PulsoButton>
    </div>
  );
}
