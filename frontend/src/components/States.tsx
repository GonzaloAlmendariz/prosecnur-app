import { useState, type ReactNode } from "react";
import { AlertTriangle, Check, Copy } from "lucide-react";

import { detalleParaSoporte } from "../api/detalleParaSoporte";
import { CopiarDetalleParaSoporte } from "./CopiarDetalleParaSoporte";
import { splitErrorDetail } from "./errorPresentation";
import { BarraDeAvance } from "./BarraDeAvance";
import { PulsoButton } from "./PulsoButton";
import { IsotipoCarga } from "../app/marca/IsotipoCarga";
import { copiarTexto } from "../lib/portapapeles";
import "./states.css";

// Componentes de estado compartidos entre editores. Antes vivían inline en
// cada editor con copias divergentes — extraerlos acá unifica el look y
// facilita ajustes globales.
//
// Estilos en states.css. Los min-height de LoadingBlock siguen inline
// porque son prop (minHeight) con default por variante.

/** La espera se escribe con un solo carácter "…": tres puntos sueltos ("...") se cuelan al tipear. */
export function rotuloDeEspera(label: string): string {
  return label.replace(/\.{3}\s*$/, "…");
}

export function LoadingBlock({
  label: crudo = "Cargando…",
  minHeight,
  variant = "panel",
}: {
  label?: string;
  minHeight?: number;
  // "panel" — centrado, generoso (260px) para cargas de sección completa.
  // "inline" — altura mínima (60px) para cargas dentro de un pane
  //   que ya tiene otros elementos visibles.
  variant?: "panel" | "inline";
}) {
  const label = rotuloDeEspera(crudo);
  const effectiveMinHeight = minHeight ?? (variant === "inline" ? 60 : 260);
  return (
    <div
      role="status"
      className={`pulso-loading-block pulso-loading-block--${variant}`}
      style={{ minHeight: effectiveMinHeight }}
    >
      {/* 6 nov 2026 (pulido de UI): la carga de una sección completa habla como la pantalla de carga en chico
          (isotipo que gira, rótulo y barra en el tono del módulo); la inline conserva el anillo pequeño. */}
      {variant === "panel" ? (
        <>
          <IsotipoCarga />
          <span className="pulso-loading-block-rotulo">{label}</span>
          <BarraDeAvance indeterminada etiqueta={label} />
        </>
      ) : (
        <>
          <span className="pulso-states-spinner" aria-hidden="true" />
          {label}
        </>
      )}
    </div>
  );
}

// Contrato de presentación de errores (identidad verbal v1.2): el heading
// dice qué pasó en tono sereno; el detalle explica; el código `E_*` va al
// final, en mono y atenuado — nunca encabezando ni como único contenido.
//
// Error con causa (ADR 0142, etapa P1). Con `causa`, `queda`, `acciones` o
// `identificador` el mismo bloque pasa a su forma centrada: emblema, qué pasó,
// por qué, qué no cambió (con check), acciones e identificador copiable. Sin
// ninguna de esas props rinde EXACTAMENTE como antes: la franja compacta.
export type ErrorBlockProps = {
  label?: string;
  detail?: string;
  /** Por qué pasó, en una frase. Si falta, se usa el mensaje de `detail`. */
  causa?: ReactNode;
  /** Qué no cambió: va con un check ("La base sigue como estaba"). */
  queda?: ReactNode;
  /** Botones para salir del error: reintentar, volver a conectar. */
  acciones?: ReactNode;
  /** Identificador del error para soporte. Se muestra con un botón que lo copia. */
  identificador?: string;
  /**
   * Solo en la forma con causa. `en-superficie` (por defecto): centrado y sin
   * marco, que es de la superficie que lo contiene. `enmarcado`: con su propio
   * marco, para ir entre otros bloques (un panel lateral).
   */
  variante?: "en-superficie" | "enmarcado";
};

export function ErrorBlock({
  label,
  detail,
  causa,
  queda,
  acciones,
  identificador,
  variante = "en-superficie",
}: ErrorBlockProps) {
  // Qué identificador se intentó copiar y si se pudo: al cambiar de error, el aviso no se arrastra.
  const [copia, setCopia] = useState<{ id: string; lograda: boolean } | null>(null);
  const parsed = detail ? splitErrorDetail(detail) : null;
  const conCausa = causa != null || queda != null || acciones != null || Boolean(identificador);

  if (!conCausa) {
    return (
      <div role="alert" className="pulso-error-block">
        <span className="pulso-error-block-icon" aria-hidden="true">
          <AlertTriangle size={14} />
        </span>
        <span className="pulso-error-block-copy">
          <strong>{label ?? "No se pudo completar"}</strong>
          {parsed && (
            <span className="pulso-error-block-detail">
              {parsed.message}
              {parsed.code && (
                <code className="pulso-error-block-code">{parsed.code}</code>
              )}
            </span>
          )}
          {detail ? <CopiarDetalleParaSoporte error={detail} /> : null}
        </span>
      </div>
    );
  }

  const copiaDeEste = copia && copia.id === identificador ? copia : null;
  const copiado = copiaDeEste?.lograda === true;
  const explicacion = causa ?? (parsed ? parsed.message : undefined);
  return (
    <div
      className="pulso-error-block pulso-error-block--con-causa"
      data-variante={variante}
      // Como en EmptyState: la altura mínima de la forma en superficie es capacidad
      // reservada a propósito y su contenido es fijo y centrado. La enmarcada mide lo suyo.
      data-qa-geometry-capacity={variante === "en-superficie" ? "owned" : undefined}
    >
      {/* Solo el mensaje es la alerta: las acciones y el identificador quedan fuera para que
          copiar no haga releer el error entero. */}
      <div className="pulso-error-block-mensaje" role="alert">
        <span className="pulso-error-block-emblema" aria-hidden="true">
          <AlertTriangle size={20} />
        </span>
        <strong className="pulso-error-block-titulo">{label ?? "No se pudo completar"}</strong>
        {explicacion || parsed?.code ? (
          <p className="pulso-error-block-causa">
            {explicacion}
            {parsed?.code && <code className="pulso-error-block-code">{parsed.code}</code>}
          </p>
        ) : null}
        {queda != null ? (
          <p className="pulso-error-block-queda">
            <Check size={13} aria-hidden="true" />
            <span>{queda}</span>
          </p>
        ) : null}
      </div>
      {acciones != null ? <div className="pulso-error-block-acciones">{acciones}</div> : null}
      {identificador ? (
        <div className="pulso-error-block-id">
          <span>Identificador del error</span>
          <code>{identificador}</code>
          <PulsoButton
            variant="icon"
            size="sm"
            aria-label={copiado ? "Identificador copiado" : "Copiar el identificador"}
            onClick={() => {
              copiarTexto(detalleParaSoporte(`(ref. ${identificador})`) ?? identificador).then(
                () => setCopia({ id: identificador, lograda: true }),
                () => setCopia({ id: identificador, lograda: false }),
              );
            }}
          >
            {copiado ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          </PulsoButton>
          <span className="pulso-error-block-id-aviso" role="status">
            {copiaDeEste ? (copiaDeEste.lograda ? "Copiado" : "No se pudo copiar") : null}
          </span>
        </div>
      ) : detail ? <CopiarDetalleParaSoporte error={detail} /> : null}
    </div>
  );
}

/**
 * Variantes de `EmptyState`.
 *
 * - `"en-superficie"` — grande, para el cuerpo de una sección o panel. NO
 *   dibuja marco: el marco del vacío es de la SUPERFICIE que lo contiene
 *   (decisión D4 de la remasterización, L24). Si el vacío necesita borde, se
 *   lo da el panel/carril que lo aloja, no el estado.
 * - `"inline"` — compacto, con borde discontinuo, para columnas o sidebars.
 * - `"panel"` — **@deprecated** alias de `"en-superficie"`. El nombre prometía
 *   un panel que nunca se dibujó. No usar en código nuevo; lo vigila
 *   `estadosDelKit.contract.test.ts`.
 */
export type EmptyStateVariant = "en-superficie" | "inline" | "panel"; // "panel": deprecado

/**
 * Clases de la variante. `en-superficie` emite también la clase vieja
 * `pulso-empty-state--panel` como alias de transición: hay hojas de feature
 * que aún la seleccionan (bitácora, cálculo de muestra) y no se migran en L24.
 */
export function emptyStateClasses(variant: EmptyStateVariant): string {
  if (variant === "inline") return "pulso-empty-state pulso-empty-state--inline";
  return "pulso-empty-state pulso-empty-state--en-superficie pulso-empty-state--panel";
}

/**
 * Vacío honesto: dice qué falta y cómo se llena. El MARCO es de la superficie
 * que lo contiene (D4): `EmptyState` aporta contenido centrado y su capacidad
 * mínima, nunca un borde que simule un panel.
 */
export function EmptyState({
  icon,
  title,
  hint,
  cta,
  variant = "en-superficie",
}: {
  icon: JSX.Element;
  title: string;
  hint?: string;
  cta?: JSX.Element;
  variant?: EmptyStateVariant;
}) {
  return (
    <div
      className={emptyStateClasses(variant)}
      /*
       * La altura mínima del vacío (240 px en `en-superficie`, 140 en `inline`) es
       * capacidad RESERVADA a propósito: un estado vacío sin presencia se lee
       * como una franja rota. El gate visual audita «capacidad interior que
       * nadie usa» y un `min-height` deliberado la produce siempre que el
       * contenido es más corto, así que se declara como poseída en vez de
       * dejar el issue abierto o encoger el diseño para complacer al gate.
       *
       * Lo que esta declaración APAGA: la vigilancia de deriva vertical dentro
       * del vacío. Es aceptable porque su contenido es fijo —ícono, título,
       * pista, cta— y se centra; no crece con los datos. No copiar el atributo
       * a superficies cuyo alto sí dependa de lo que traiga el motor.
       */
      data-qa-geometry-capacity="owned"
    >
      <span className="pulso-empty-state-icon">{icon}</span>
      <h4 className="pulso-empty-state-title">{title}</h4>
      {hint && <p className="pulso-empty-state-hint">{hint}</p>}
      {cta && <div className="pulso-empty-state-cta">{cta}</div>}
    </div>
  );
}

// Header tipo "eyebrow" con label uppercase + hint opcional. Usado
// arriba de la sidebar / columnas para contextualizar el contenido.
export function SectionEyebrow({
  label,
  hint,
}: {
  label: string;
  hint?: string;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <span
        style={{
          fontSize: 11, fontWeight: 600,
          color: "var(--pulso-text-soft)",
        }}
      >
        {label}
      </span>
      {hint && (
        <p style={{
          margin: 0, fontSize: 11, lineHeight: 1.5,
          color: "var(--pulso-text-soft)",
        }}>
          {hint}
        </p>
      )}
    </div>
  );
}
