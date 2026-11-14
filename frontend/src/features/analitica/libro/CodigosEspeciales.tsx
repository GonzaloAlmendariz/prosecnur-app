// "Códigos especiales" del libro: códigos como "No sabe" o "No responde" que
// traen las preguntas del estudio. Uno encendido sale en cada pregunta solo
// cuando alguien lo eligió. Cada código es un interruptor (antes, casilla) y se
// puede agregar uno propio. El plan 5.4 los lleva a Categorías; mientras esa
// pestaña no se rehaga, siguen aquí.
//
// La lectura nunca queda en "Revisando" sin salida (A2, segunda pasada): pasado el
// plazo dice que sigue y por qué tarda, si falla da la causa y "Volver a leer", y si
// llega sin conteo por pregunta lo dice.

import { useState } from "react";

import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { causaDelError, identificadorDelError } from "../../../components/errorPresentation";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { Hash, Plus, RefreshCw } from "../../../vendor/lucide-react";
import { InterruptorOpcion } from "../InterruptorOpcion";
import { codigoEscrito, textoEfecto, textoPorBase, textoUso, type OpcionCodigoEspecial } from "../panes/codigosEspecialesModel";

/** Pasado este plazo, la carga dice que la lectura sigue y por qué tarda. */
export const PLAZO_LECTURA_LENTA_MS = 6000;

export type LecturaDeCodigosEspeciales =
  | { estado: "leyendo"; lenta: boolean }
  | { estado: "error"; detalle: string }
  | { estado: "listo"; sinConteo: boolean };

export function CodigosEspeciales({ opciones, lectura, onReleer, onAlternar }: {
  opciones: OpcionCodigoEspecial[];
  lectura: LecturaDeCodigosEspeciales;
  onReleer: () => void;
  onAlternar: (code: number) => void;
}) {
  const leyendo = lectura.estado === "leyendo";
  const [nuevo, setNuevo] = useState("");
  const agregar = () => {
    const n = codigoEscrito(nuevo);
    if (n === null) return;
    if (!opciones.some((o) => o.code === n && o.marcado)) onAlternar(n);
    setNuevo("");
  };
  const marcados = opciones.filter((o) => o.marcado).length;

  return (
    <PanelDeMesa
      zona="codigos"
      titulo="Códigos especiales"
      icono={<Hash size={16} aria-hidden="true" />}
      conteo={leyendo ? undefined : marcados}
      acciones={(
        <PulsoButton
          variant="icon"
          size="sm"
          onClick={onReleer}
          disabled={leyendo}
          aria-label="Volver a leer los códigos especiales"
          title="Volver a leer los códigos especiales"
        >
          <RefreshCw size={14} className={leyendo ? "pulso-spin" : undefined} aria-hidden="true" />
        </PulsoButton>
      )}
    >
      {/* X3 H5: el estado de la lectura le dice a la pila de Entrega cuánto alto necesita el panel (libro.css). */}
      <div className="libro-codigos-cuerpo" data-lectura={lectura.estado === "leyendo" && lectura.lenta ? "lenta" : lectura.estado}>
        {lectura.estado === "leyendo" ? (
          <CargaDeBloque
            label={lectura.lenta
              ? "La lectura de las preguntas sigue en curso: Analítica atiende antes sus otras lecturas"
              : "Leyendo las preguntas del estudio"}
          />
        ) : null}
        {lectura.estado === "error" ? (
          // X3 H5: aviso compacto del kit, para que la causa y "Volver a leer" quepan en la columna lateral sin
          // desplazar (el bloque enmarcado medía 354 px y dejaba el botón bajo el pliegue a 1366).
          <div role="alert" className="libro-codigos-error">
            <Alert
              kind="error"
              acciones={<PulsoButton variant="secondary" size="sm" onClick={onReleer}>Volver a leer</PulsoButton>}
            >
              <strong>No se pudieron leer los códigos especiales.</strong> {causaDelError(lectura.detalle)} Los códigos que ya marcaste se conservan.
              {identificadorDelError(lectura.detalle) ? (
                <span className="libro-codigos-referencia">Referencia {identificadorDelError(lectura.detalle)}</span>
              ) : null}
            </Alert>
          </div>
        ) : null}
        {lectura.estado === "listo" && opciones.length === 0 ? <p className="libro-nota">Las preguntas del estudio no usan códigos de este tipo.</p> : null}
        {lectura.estado === "listo" && lectura.sinConteo ? (
          <p className="libro-nota">Sin conteo por pregunta: la base de Analítica todavía se está preparando.</p>
        ) : null}
        {opciones.length > 0 ? (
          <div className="libro-codigos-lista" data-qa-geometry-group="analitica/libro-codigos" data-qa-geometry-contract="intrinsic">
            {opciones.map((o) => (
              <InterruptorOpcion
                key={o.code}
                variante="linea"
                checked={o.marcado}
                onToggle={() => onAlternar(o.code)}
                titulo={`${o.code} ${o.label}${o.otras.length > 0 ? ` (y ${o.otras.length} ${o.otras.length === 1 ? "etiqueta más" : "etiquetas más"})` : ""}`}
                descripcion={[textoUso(o), textoEfecto(o)].filter(Boolean).join(". ") || (o.origen === "configurado" ? "No aparece en las preguntas del estudio" : undefined)}
                title={[
                  o.ambiguo ? `Etiquetas según la pregunta: ${[o.label, ...o.otras].join(" / ")}. Si lo enciendes, se aplica en todas.` : o.label,
                  textoPorBase(o),
                ].filter(Boolean).join("\n")}
              />
            ))}
          </div>
        ) : null}
        <div className="libro-codigos-agregar">
          <PulsoInput
            size="sm"
            value={nuevo}
            inputMode="numeric"
            placeholder="Código"
            aria-label="Agregar otro código especial"
            onChange={(e) => setNuevo(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") agregar(); }}
          />
          <PulsoButton variant="secondary" size="sm" disabled={codigoEscrito(nuevo) === null} onClick={agregar}>
            <Plus size={13} aria-hidden="true" />
            Agregar
          </PulsoButton>
        </div>
      </div>
    </PanelDeMesa>
  );
}
