// Telefónica › Material › Libro de barrido: el libro de barrido (ADR 0155 §4, etapa 4; vista
// `telefonica.material.plantilla` del prototipo aprobado). Las tres hojas que ve el operador
// (Barrido, Información, Incidencias) y, con Barrido, el panel de sus columnas.
//
// Cada cambio se guarda con el PUT de la configuración. Mientras viaja, la vista ya lo muestra; los
// cambios que llegan entre tanto esperan en fila y salen uno tras otro con la revisión que dejó el
// anterior. Si R rechaza uno, se descartan los que esperaban, queda el error a la vista y la
// configuración se relee: lo que se ve es lo confirmado.
//
// Contrato de Superficie: los dos paneles son miembros del grupo `material-campo/telefonica/material/plantilla`
// (intrinsic) que declara el shell; cada hoja declara sus propios grupos. El scroll es del panel de la
// sección (C4); la vista previa solo desplaza a lo ancho.

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  apiMaterialTelefonicaGuardarConfig,
  type CambioTelefonico,
  type ConfigTelefonica,
} from "../../../api/materialTelefonica";
import { mensajeDeError } from "../../../components/errorPresentation";
import type { FilaDelLibro } from "../../../api/materialTelefonicaCasos";
import { GlidingTabList } from "../../../components/GlidingTabList";
import { Panel } from "../../../components/Panel";
import { ColumnasDelBarrido } from "./ColumnasDelBarrido";
import { HojaBarrido } from "./HojaBarrido";
import { HojaIncidencias } from "./HojaIncidencias";
import { HojaInformacion } from "./HojaInformacion";
import { aplicarCambioAlLibro } from "./modeloLibro";
import "./libro.css";

export const HOJAS_DEL_LIBRO = [
  { id: "barrido", label: "Barrido" },
  { id: "informacion", label: "Información" },
  { id: "incidencias", label: "Incidencias" },
] as const;

export type HojaDelLibro = (typeof HOJAS_DEL_LIBRO)[number]["id"];

export type GuardarLibro = (cambio: CambioTelefonico) => void;

function mensaje(e: unknown): string {
  return mensajeDeError(e, "No se pudo guardar el libro.");
}

type Pendiente = { id: number; cambio: CambioTelefonico };

/**
 * El guardado del libro. `config` es la del hook de la campaña; `onCambio` la relee cuando la fila queda
 * vacía, así las otras pestañas parten de la revisión nueva.
 */
export function useGuardadoDelLibro(config: ConfigTelefonica, campaignId: string, onCambio: () => void) {
  const [confirmada, setConfirmada] = useState<ConfigTelefonica | null>(null);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [error, setError] = useState("");
  const base = confirmada && confirmada.revision >= config.revision ? confirmada : config;
  const revision = useRef(base.revision);
  revision.current = Math.max(revision.current, base.revision);
  const cadena = useRef<Promise<void>>(Promise.resolve());
  const generacion = useRef(0);
  const enFila = useRef(0);
  const siguiente = useRef(0);
  const releer = useRef(onCambio);
  releer.current = onCambio;

  const vigente = useMemo(() => pendientes.reduce((c, p) => aplicarCambioAlLibro(c, p.cambio), base), [base, pendientes]);

  const guardar = useCallback<GuardarLibro>((cambio) => {
    const id = (siguiente.current += 1);
    const gen = generacion.current;
    enFila.current += 1;
    setPendientes((p) => [...p, { id, cambio }]);
    setError("");
    cadena.current = cadena.current.then(async () => {
      try {
        if (gen !== generacion.current) return;
        const nueva = await apiMaterialTelefonicaGuardarConfig(campaignId, cambio, revision.current);
        revision.current = Math.max(revision.current, nueva.revision);
        setConfirmada(nueva);
        setPendientes((p) => p.filter((x) => x.id !== id));
      } catch (e: unknown) {
        // Los que esperaban llevan la revisión vieja: se descartan y la vista vuelve a lo confirmado.
        generacion.current += 1;
        setError(mensaje(e));
        setPendientes([]);
        setConfirmada(null);
      } finally {
        enFila.current -= 1;
        if (enFila.current === 0) releer.current();
      }
    });
  }, [campaignId]);

  return { vigente, guardando: pendientes.length > 0, error, guardar };
}

type Props = {
  config: ConfigTelefonica;
  /** Las primeras filas del libro con los casos de la campaña; sin ellas, la vista previa es un esquema. */
  primeras?: readonly FilaDelLibro[];
  campaignId: string;
  /** Relee la configuración de la campaña. */
  onCambio: () => void;
  /** Salida a campo › Entrega al equipo, donde el libro se crea y se descarga. */
  hrefEntrega: string;
};

/** Qué es el libro y, si el Sheets ya existe, a qué alcanza un cambio hecho aquí. */
export function notaDelLibro({ barrido }: ConfigTelefonica): string {
  if (barrido.del_cliente) return "La campaña usa el Sheets que lee Monitoreo y sus columnas se cambian ahí. Este diseño es el de los archivos en Excel.";
  if (barrido.construido) return "El Sheets ya creado conserva sus columnas. Un cambio aquí vale para los archivos en Excel y para una pestaña nueva.";
  return "Las hojas donde trabajan los operadores: una fila por caso y, al final, las columnas donde anotan cada llamada.";
}

export function LibroDeBarrido({ config, primeras, campaignId, onCambio, hrefEntrega }: Props) {
  const { vigente, guardando, error, guardar } = useGuardadoDelLibro(config, campaignId, onCambio);
  const [hoja, setHoja] = useState<HojaDelLibro>("barrido");
  const base = useId();
  const idTab = (h: HojaDelLibro) => `${base}-hoja-${h}`;
  const idPanel = (h: HojaDelLibro) => `${base}-panel-${h}`;
  return (
    <>
      <Panel
        className="rec-tel-tarjeta rec-tel-libro"
        data-entra="sube"
        data-qa-geometry-member
        aria-label="Libro de barrido"
        actions={(
          <Link className="pulso-button pulso-button--secondary pulso-button--sm" to={hrefEntrega}>Entrega al equipo</Link>
        )}
      >
        <p className="rec-terr-nota">{notaDelLibro(vigente)}</p>
        <GlidingTabList
          className="rec-tel-libro-hojas"
          role="tablist"
          aria-label="Hojas del libro"
          activeKey={hoja}
          snapOnLayoutChange
          onRovingKeyChange={(k) => setHoja(k as HojaDelLibro)}
        >
          {HOJAS_DEL_LIBRO.map((h) => (
            <button
              key={h.id}
              type="button"
              role="tab"
              id={idTab(h.id)}
              aria-controls={idPanel(h.id)}
              aria-selected={hoja === h.id}
              data-gliding-key={h.id}
              className={`rec-tel-libro-hoja${hoja === h.id ? " is-on" : ""}`}
              onClick={() => setHoja(h.id)}
            >
              {h.label}
            </button>
          ))}
        </GlidingTabList>
        <div
          className="rec-tel-libro-panel"
          role="tabpanel"
          id={idPanel(hoja)}
          aria-labelledby={idTab(hoja)}
          aria-busy={guardando}
        >
          {hoja === "barrido" ? <HojaBarrido config={vigente} primeras={primeras} guardar={guardar} /> : null}
          {hoja === "informacion" ? <HojaInformacion config={vigente} guardar={guardar} /> : null}
          {hoja === "incidencias" ? <HojaIncidencias /> : null}
        </div>
        {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
      </Panel>
      {hoja === "barrido" ? <ColumnasDelBarrido config={vigente} guardar={guardar} /> : null}
    </>
  );
}
