// U2 · «Diferencias entre grupos» en la tarjeta del gráfico (ADR 0128; propuesta de significancia §3.5). Reemplaza la
// fila «Nivel de significancia» de Cifras: el nivel ya no es de cada lámina sino de la regla del estudio. El interruptor
// es el `mostrar_significancia` del gráfico; el resumen sale de GET /api/graficos/diferencias?slide=<id>.
//
// Seis estados, cada uno con `data-estado` legible: con marcas · sin cruce (vacío) · calculando · ninguna diferencia ·
// abstención · error. Apagado es el séptimo, sin pedir nada. La marca de readiness sólo vale `false` mientras calcula.

import { AyudaGlobo } from "../AyudaGlobo";
import { useId } from "react";
import { AlertTriangle, Copy, RotateCcw, Scale } from "../../../../vendor/lucide-react";
import { REGLA_DIFERENCIAS_POR_DEFECTO, type ReglaDiferencias, type ResultadoDiferencias } from "../../../../api/graficosDiferencias";
import { Switch } from "../../../../components/Switch";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Skeleton } from "../../../../components/Skeleton";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { copiarTexto } from "../../../../lib/portapapeles";
import { toast } from "../../../../components/toasterStore";
import { PANEL_DIFERENCIAS_LAMINA, PANEL_DIFERENCIAS_REGLA } from "../../panelesGraficos";
import { CajaDiferencias } from "./CajaDiferencias";
import { CodigoError } from "./CodigoError";
import { Capsula } from "./Capsula";
import {
  conteosLamina,
  descripcionComparacion,
  estadoInspector,
  gruposNoComparables,
  notaBasesChicas,
  parInicial,
  redaccionLamina,
  resumenRegla,
  type CargaDiferencias,
  type EstadoInspector,
} from "./modeloDiferencias";
import { ranuraDelGrafico } from "./modeloRanuras";
import { useClaveDiferencias, useDiferenciasLamina } from "./useDiferencias";
import { useDiferenciasUi } from "./store";
import "./diferencias.css";

type Props = {
  slideId: string;
  /** La ranura del gráfico de esta tarjeta: el inspector muestra sólo la suya (la lámina puede traer varias). */
  slot: string;
  /** El `mostrar_significancia` efectivo del gráfico (guardado o, sin guardar, el default del registro). */
  encendido: boolean;
  /** La pregunta que divide (`cruces`); vacía = sin cruce. */
  cruce: string;
  /** Su etiqueta legible, si se conoce. */
  etiquetaCruce: string | null;
  onAlternar: (encendido: boolean) => void;
  /** "Elegir variable": lleva al campo "Variable de grupo" de la tarjeta. */
  onAgregarCruce: () => void;
  /** "Quitar la variable de grupo" cuando no muestra diferencias. */
  onQuitarCruce: () => void;
};

export function DiferenciasInspector({ slideId, slot, encendido, cruce, etiquetaCruce, onAlternar, onAgregarCruce, onQuitarCruce }: Props) {
  const tieneCruce = cruce.trim() !== "";
  // La huella de la lámina entera (sus ranuras): la comparte «Por qué», que pide lo mismo.
  const clave = useClaveDiferencias(slideId);
  const { carga, reintentar } = useDiferenciasLamina(slideId, clave, tieneCruce && encendido);
  const reglaPanel = usePanelDireccionable(PANEL_DIFERENCIAS_REGLA);
  const porQuePanel = usePanelDireccionable(PANEL_DIFERENCIAS_LAMINA);
  const elegirPar = useDiferenciasUi((s) => s.elegirPar);
  const datos = carga && carga.estado !== "error" ? carga.datos : undefined;
  const ranura = datos ? ranuraDelGrafico(datos.lamina, slot) : null;
  // El cálculo llegó pero sin este gráfico (ADR 0128 «Familia por base»): se dice, no se cuelga en «calculando».
  const faltaRanura = !!datos && !ranura && tieneCruce && encendido;
  const cargaRanura: CargaDiferencias<{ lamina: ResultadoDiferencias }> | undefined = !carga || carga.estado === "error" ? carga
    : !ranura ? { estado: "cargando" }
      : carga.estado === "listo" ? { estado: "listo", datos: { lamina: ranura } } : { estado: "cargando", datos: { lamina: ranura } };
  const estado: EstadoInspector = faltaRanura ? "error" : estadoInspector({ tieneCruce, encendido, carga: cargaRanura });
  const error = carga?.estado === "error"
    ? { code: carga.code, message: carga.message, error_id: carga.error_id }
    : faltaRanura ? { code: "", message: "El cálculo de la lámina no trae este gráfico. Se guarda el plan y se vuelve a intentar.", error_id: null } : null;
  return (
    <DiferenciasInspectorVista
      estado={estado}
      encendido={encendido}
      lamina={ranura}
      regla={datos?.regla ?? null}
      errorCarga={error}
      etiquetaCruce={etiquetaCruce}
      onAlternar={onAlternar}
      onAgregarCruce={onAgregarCruce}
      onQuitarCruce={onQuitarCruce}
      onReintentar={reintentar}
      onAbrirRegla={reglaPanel.abrir}
      onVerPorQue={() => {
        if (ranura) elegirPar(slideId, parInicial(ranura.pares), ranura.ranura);
        porQuePanel.abrir();
      }}
    />
  );
}

type VistaProps = {
  estado: EstadoInspector;
  encendido: boolean;
  /** El resultado de la ranura de esta tarjeta. */
  lamina: ResultadoDiferencias | null;
  regla: ReglaDiferencias | null;
  /** Fallo de la llamada misma (no de la prueba dentro de la lámina). */
  errorCarga: { code: string; message: string; error_id: string | null } | null;
  etiquetaCruce: string | null;
  onAlternar: (encendido: boolean) => void;
  onAgregarCruce: () => void;
  onQuitarCruce: () => void;
  onReintentar: () => void;
  onAbrirRegla: () => void;
  onVerPorQue: () => void;
};

/** La sección por estado, sin red ni dirección: lo que pintan los tests. */
export function DiferenciasInspectorVista(props: VistaProps) {
  const { estado, encendido, regla, onAlternar, onAbrirRegla } = props;
  const id = useId();
  return (
    <div
      className="pulso-sig-inspector"
      data-estado={estado}
      data-audit-ready={estado === "calculando" ? "false" : "graficos-diferencias"}
      data-qa-surface="graficos/f6-diferencias"
      data-qa-geometry-group="graficos/f6-diferencias"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="pulso-f6-dato" data-qa-geometry-member="">
        <span className="pulso-f6-dato-rotulo" id={`${id}-rotulo`}>
          Marcas de diferencias
          <AyudaGlobo rotulo="Marcas de diferencias" detalle="Una letra junto a la cifra cuando la prueba estadística de la regla del estudio encuentra una diferencia entre grupos." />
        </span>
        <Switch checked={encendido} ariaLabel="Marcar diferencias entre grupos en este gráfico" onToggle={() => onAlternar(!encendido)} />
      </div>
      <div className="pulso-sig-cuerpo" data-qa-geometry-member="" aria-live="polite" aria-busy={estado === "calculando"}>
        <CuerpoPorEstado {...props} />
      </div>
      {estado !== "apagado" && estado !== "sin_cruce" && <div className="pulso-sig-regla-linea" data-qa-geometry-member="">
        <span>{regla ? `Regla del informe: ${resumenRegla(regla)}.` : ""}</span>
        <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DIFERENCIAS_REGLA.id} onClick={onAbrirRegla}>
          <Scale size={14} aria-hidden="true" /> Regla del estudio
        </PulsoButton>
      </div>}
    </div>
  );
}

function CuerpoPorEstado({ estado, encendido, lamina, regla, errorCarga, etiquetaCruce, onAgregarCruce, onQuitarCruce, onReintentar, onAbrirRegla, onVerPorQue }: VistaProps) {
  switch (estado) {
    case "apagado":
      return null;
    case "sin_cruce":
      return encendido ? (
        <div className="pulso-f6-estado-accion">
          <span>El gráfico no tiene una variable de grupo que comparar.</span>
          <PulsoButton variant="secondary" size="sm" onClick={onAgregarCruce}>Elegir variable</PulsoButton>
        </div>
      ) : null;
    case "calculando":
      return (
        <CajaDiferencias role="status">
          <div className="pulso-sig-chips" aria-hidden="true">
            <Skeleton forma="texto" ancho={84} alto={22} />
            <Skeleton forma="texto" ancho={64} alto={22} />
            <Skeleton forma="texto" ancho={72} alto={22} />
          </div>
          <p className="pulso-sig-texto">Comparando los grupos{etiquetaCruce ? ` de ${etiquetaCruce}` : ""}</p>
        </CajaDiferencias>
      );
    case "error": {
      const e = lamina?.error ?? errorCarga;
      return (
        <CajaDiferencias tono="peligro" role="alert">
          <strong className="pulso-sig-titulo">La prueba no pudo ejecutarse</strong>
          <p className="pulso-sig-texto">{e?.message || "El cálculo de diferencias falló."}</p>
          {(e?.code || e?.error_id) && (
            <p className="pulso-sig-codigo"><CodigoError code={e?.code} errorId={e?.error_id} /></p>
          )}
          <div className="pulso-sig-acciones">
            <PulsoButton variant="secondary" size="sm" onClick={onReintentar}><RotateCcw size={14} aria-hidden="true" /> Reintentar</PulsoButton>
            <PulsoButton variant="ghost" size="sm" onClick={onAbrirRegla}>Revisar la regla</PulsoButton>
          </div>
        </CajaDiferencias>
      );
    }
    case "abstencion":
      return (
        <CajaDiferencias tono="aviso" role="note">
          <strong className="pulso-sig-titulo"><AlertTriangle size={14} aria-hidden="true" /> No se marcan diferencias</strong>
          <p className="pulso-sig-texto">{lamina?.motivo ?? lamina?.nota ?? "Esta pregunta no admite la comparación entre grupos."} La lámina lo explica en la nota.</p>
        </CajaDiferencias>
      );
    case "ninguna":
    case "con_marcas":
      return lamina ? <Resumen lamina={lamina} regla={regla} estado={estado} etiquetaCruce={etiquetaCruce} onQuitarCruce={onQuitarCruce} onVerPorQue={onVerPorQue} /> : null;
  }
}

function Resumen({ lamina, regla, estado, etiquetaCruce, onQuitarCruce, onVerPorQue }: {
  lamina: ResultadoDiferencias; regla: ReglaDiferencias | null; estado: "ninguna" | "con_marcas"; etiquetaCruce: string | null; onQuitarCruce: () => void; onVerPorQue: () => void;
}) {
  const c = conteosLamina(lamina);
  const chicos = gruposNoComparables(lamina.grupos);
  const redaccion = redaccionLamina(lamina.pares);
  const notaChicos = notaBasesChicas((regla ?? REGLA_DIFERENCIAS_POR_DEFECTO).base_minima);
  // La nota de la lámina puede ser la misma de las bases chicas, que abajo lleva además qué grupos son.
  const notaPropia = chicos.length > 0 && lamina.nota?.replace(/\s+/g, " ").trim() === notaChicos ? "" : lamina.nota;
  const copiar = () => {
    copiarTexto(redaccion).then(() => toast.exito("Redacción copiada")).catch(() => toast.error("No se pudo copiar la redacción"));
  };
  return (
    <CajaDiferencias>
      <ul className="pulso-sig-chips" aria-label="Resumen de las diferencias">
        <li className={`pulso-sig-chip${c.marcadas ? " is-marcada" : ""}`}>
          {c.marcadas > 0 && <Capsula letras="" decorativa />} {c.marcadas === 1 ? "1 marcada" : `${c.marcadas} marcadas`}
        </li>
        {estado === "con_marcas" && <li className="pulso-sig-chip is-fragil">{c.fragiles === 1 ? "1 frágil" : `${c.fragiles} frágiles`}</li>}
        <li className="pulso-sig-chip">{c.bajoUmbral} bajo el umbral</li>
      </ul>
      <p className="pulso-sig-texto">{estado === "ninguna" ? (notaPropia || "Ninguna diferencia entre grupos es significativa. La nota lo dice en la lámina.") : descripcionComparacion(lamina, etiquetaCruce)}</p>
      {chicos.length > 0 && (
        <p className="pulso-sig-texto is-referencia">
          {notaChicos} {chicos.join("; ")}.
        </p>
      )}
      {estado === "con_marcas" ? (
        <div className="pulso-sig-acciones">
          <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DIFERENCIAS_LAMINA.id} data-sig-ancla="" onClick={onVerPorQue}>
            Ver por qué
          </PulsoButton>
          {redaccion && <PulsoButton variant="ghost" size="sm" onClick={copiar}><Copy size={14} aria-hidden="true" /> Copiar redacción</PulsoButton>}
        </div>
      ) : (
        <CajaDiferencias tono="sugerencia">
          <p className="pulso-sig-texto">
            Este cruce no muestra diferencias. Si el informe sólo lleva cruces con diferencias relevantes, puedes quitarlo.
          </p>
          <div className="pulso-sig-acciones">
            {lamina.pares.length > 0 && (
              <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_DIFERENCIAS_LAMINA.id} data-sig-ancla="" onClick={onVerPorQue}>
                Ver por qué
              </PulsoButton>
            )}
            <PulsoButton variant="ghost" size="sm" onClick={onQuitarCruce}>Quitar la variable de grupo</PulsoButton>
          </div>
        </CajaDiferencias>
      )}
    </CajaDiferencias>
  );
}
