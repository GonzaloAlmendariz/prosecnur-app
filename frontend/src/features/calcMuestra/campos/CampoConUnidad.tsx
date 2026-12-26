import { useEffect, useId, useState } from "react";

import { conUnidad, enUnidad, leer, magnitudDe } from "./magnitudes";
import "./campoConUnidad.css";

/** Una pausa al escribir. Antes, "0.6" avisaría por el "0" de camino. */
const ESPERA_DEL_AVISO_MS = 900;

/**
 * Número con su unidad dentro del campo y sus límites a la vista.
 *
 * Es un campo de texto con teclado decimal: Chromium formatea los de tipo
 * número con el idioma del sistema y mostraba "0,5" junto a "1.96". Lo escrito
 * se conserva siempre. Si el motor no puede usarlo, no se envía y
 * `onImposible` lo dice, para que la pantalla no calcule con otro número.
 */
export function CampoConUnidad({
  clave,
  valor,
  id,
  etiqueta,
  describedBy,
  sugerido,
  invalido = false,
  vaciable = false,
  className,
  onNumero,
  onVacio,
  onImposible,
}: {
  /** El parámetro, que decide unidad y límites. */
  clave: string;
  /** Como lo guarda el motor. */
  valor: number | null | undefined;
  id?: string;
  /** Solo si el rótulo visible no es el `label` del campo. */
  etiqueta?: string;
  describedBy?: string;
  /** Lo que rige con el campo vacío, como lo guarda el motor. */
  sugerido?: number | null;
  invalido?: boolean;
  /** Vacío es una respuesta. Sin esto, al salir vuelve el valor vigente. */
  vaciable?: boolean;
  className?: string;
  onNumero: (valor: number) => void;
  onVacio?: () => void;
  onImposible?: (imposible: boolean) => void;
}) {
  const m = magnitudDe(clave);
  const propio = useId();
  const avisoId = `${id ?? propio}-limite`;
  const guardado = enUnidad(valor, m);
  const [texto, setTexto] = useState(guardado);
  const [asentado, setAsentado] = useState(true);

  // Un valor que llega de fuera reemplaza lo escrito, salvo que sea el mismo número con otra forma.
  useEffect(() => {
    setTexto((actual) => {
      const l = leer(actual, m);
      return l.estado !== "ilegible" && enUnidad(l.guardar, m) === guardado ? actual : guardado;
    });
  }, [guardado, m]);

  useEffect(() => {
    if (asentado) return undefined;
    const espera = window.setTimeout(() => setAsentado(true), ESPERA_DEL_AVISO_MS);
    return () => window.clearTimeout(espera);
  }, [asentado, texto]);

  const lectura = leer(texto, m);
  const conLimite = asentado && lectura.estado !== "ilegible" && lectura.aviso ? lectura : null;

  const escribir = (nuevo: string) => {
    setTexto(nuevo);
    setAsentado(false);
    if (vaciable && nuevo.trim() === "") {
      onImposible?.(false);
      onVacio?.();
      return;
    }
    const l = leer(nuevo, m);
    if (l.estado === "ilegible") return;
    onImposible?.(l.estado === "imposible");
    if (l.estado !== "imposible") onNumero(l.guardar);
  };

  return (
    <span className={["campo-unidad", className].filter(Boolean).join(" ")} data-limite={conLimite?.estado}>
      <span className="campo-unidad-caja">
        <input
          id={id}
          type="text"
          className="campo-unidad-entrada"
          inputMode={m.entero ? "numeric" : "decimal"}
          autoComplete="off"
          aria-label={etiqueta}
          aria-describedby={[describedBy, conLimite ? avisoId : ""].filter(Boolean).join(" ") || undefined}
          aria-invalid={invalido || conLimite?.estado === "imposible" ? true : undefined}
          placeholder={enUnidad(sugerido, m) || undefined}
          value={texto}
          onChange={(e) => escribir(e.currentTarget.value)}
          onBlur={() => {
            setAsentado(true);
            if (lectura.estado === "ilegible" && !(vaciable && texto.trim() === "")) {
              setTexto(guardado);
              onImposible?.(false);
            }
          }}
        />
        {m.unidad && <span className="campo-unidad-sufijo" aria-hidden="true">{m.unidad}</span>}
      </span>
      {conLimite && (
        <span className="campo-unidad-aviso" id={avisoId} role="status">
          <span>{conLimite.aviso}</span>
          {conLimite.probable != null && (
            <button type="button" className="cmv2-ghost" onClick={() => { escribir(String(conLimite.probable)); setAsentado(true); }}>
              Usar {conUnidad(conLimite.probable, m)}
            </button>
          )}
        </span>
      )}
    </span>
  );
}
