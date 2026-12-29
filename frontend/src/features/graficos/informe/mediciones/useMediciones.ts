// Lectura y guardado de las mediciones. Cada acción guarda al momento: se aplica sobre lo último pedido (dos ediciones
// seguidas no se pisan) y los envíos van en fila. Si uno falla, la pantalla vuelve a lo que tiene el motor.

import { useCallback, useEffect, useRef, useState } from "react";
import { getMediciones, guardables, guardarMediciones, type Mediciones, type VistaMediciones } from "../../../../api/graficosMediciones";
import { toast } from "../../../../components/toasterStore";
import { useDatosInformeUi } from "../../laminas/datosInforme/store";

const mensaje = (e: unknown): string => (e instanceof Error && e.message ? e.message : "El motor no respondió.");

export type ControlMediciones = {
  vista: VistaMediciones | null;
  error: string;
  guardando: boolean;
  recargar: () => void;
  /** Aplica un cambio y lo guarda. `aviso` se muestra al terminar, con "Deshacer". */
  cambiar: (f: (m: Mediciones) => Mediciones, aviso?: string) => Promise<boolean>;
  /** La respuesta de una acción que ya guardó en el motor (agregar una medición leída). */
  recibir: (v: VistaMediciones) => void;
};

export function useMediciones(): ControlMediciones {
  const [vista, setVista] = useState<VistaMediciones | null>(null);
  const [error, setError] = useState("");
  const [enCurso, setEnCurso] = useState(0);
  const ultimas = useRef<Mediciones | null>(null);
  const fila = useRef<Promise<unknown>>(Promise.resolve());
  const vivo = useRef(true);

  const recibir = useCallback((v: VistaMediciones) => {
    ultimas.current = guardables(v);
    setVista(v);
    // Las vistas previas de las láminas dependen de estas cifras.
    useDatosInformeUi.setState((s) => ({ version: s.version + 1 }));
  }, []);

  const recargar = useCallback(() => {
    setError("");
    getMediciones()
      .then((v) => { if (vivo.current) { ultimas.current = guardables(v); setVista(v); } })
      .catch((e: unknown) => { if (vivo.current) setError(mensaje(e)); });
  }, []);

  useEffect(() => {
    vivo.current = true;
    recargar();
    return () => { vivo.current = false; };
  }, [recargar]);

  const cambiar = useCallback((f: (m: Mediciones) => Mediciones, aviso?: string): Promise<boolean> => {
    const antes = ultimas.current;
    if (!antes) return Promise.resolve(false);
    const siguiente = f(antes);
    ultimas.current = siguiente;
    setEnCurso((n) => n + 1);
    const envio = fila.current.then(async () => {
      try {
        const v = await guardarMediciones(siguiente);
        // Si mientras tanto hubo otro cambio, su respuesta trae los dos.
        if (ultimas.current === siguiente) recibir(v);
        if (aviso) toast.info(aviso, { accion: { label: "Deshacer", onSelect: () => { void cambiarRef.current(() => antes); } }, duracion: 10_000 });
        return true;
      } catch (e: unknown) {
        toast.error("No se guardó el cambio", { detalle: mensaje(e) });
        recargar();
        return false;
      } finally {
        setEnCurso((n) => n - 1);
      }
    });
    fila.current = envio;
    return envio;
  }, [recargar, recibir]);
  const cambiarRef = useRef(cambiar);
  cambiarRef.current = cambiar;

  return { vista, error, guardando: enCurso > 0, recargar, cambiar, recibir };
}
