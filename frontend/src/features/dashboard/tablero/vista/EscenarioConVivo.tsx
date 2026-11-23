/**
 * El escenario de Presentar cuando la app ofrece responder en vivo (contrato de escenas, 4.1; prototipo aprobado,
 * `presentar.js`; capturas `en-vivo/01` a `12`). Sobre la escena que está en pantalla y sin salir a otra vista:
 *
 * - "Preguntar" (botón de la barra, teclas P o /) abre el buscador: filtrar, comparar por, traer un gráfico.
 * - Clic en una opción de un gráfico: los demás gráficos muestran solo a quienes dieron esa respuesta.
 * - Fuera del guion la barra lo dice y ofrece "Guardar como escena" y "Volver al guion" (también Esc).
 * - Un aviso dice que la escena se guardó o por qué el motor no pudo responder; la escena queda como estaba.
 *
 * El estado vive en la app (`estado/useVivoStore.ts`) y llega por la capacidad en vivo de la fuente: este componente
 * no importa ningún store y el visor nunca lo carga (solo lo nombra `estado/useCargasEnVivo.ts`).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, CircleHelp, Plus } from "../../../../vendor/lucide-react";
import { Escenario } from "../escenas/Escenario";
import type { PropsDelVivo } from "../escenas/fuente";
import type { AccionDelBuscador } from "./accionesDelBuscador";
import { BuscadorEnVivo } from "./BuscadorEnVivo";
import "./vivo.css";

const enCampo = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

/** Lo que dura a la vista el aviso de una escena guardada y el de un error. */
const AVISO_MS = { guardada: 3600, error: 6500 } as const;

export function EscenarioConVivo({ vivo, fuente, escenas, indice, movimientoReducido, mapa, ranura, inactivo, alGuardada, alCambiar, enlazar, alEsperar }: PropsDelVivo) {
  const c = vivo.usar({ fuente, escenas, indice, activa: vivo.activa });
  const [declarar, setDeclarar] = useState<string | null>(null);
  const control = useRef(c);
  control.current = c;
  const inactivoRef = useRef(inactivo);
  inactivoRef.current = inactivo;
  const declararRef = useRef(declarar);
  declararRef.current = declarar;
  const confirmar = useRef<HTMLButtonElement | null>(null);

  const cambiar = useRef(alCambiar);
  cambiar.current = alCambiar;
  useEffect(() => {
    cambiar.current(c.enVivo || c.calculando);
  }, [c.enVivo, c.calculando]);
  const esperar = useRef(alEsperar);
  esperar.current = alEsperar;
  useEffect(() => {
    esperar.current(c.calculando);
  }, [c.calculando]);
  useEffect(() => () => esperar.current(false), []);

  // Otra escena: la pregunta de declarar un filtro ya no vale.
  useEffect(() => setDeclarar(null), [indice]);

  // El aviso se va solo.
  const { mensaje, callar } = c;
  useEffect(() => {
    if (!mensaje) return undefined;
    const t = window.setTimeout(callar, AVISO_MS[mensaje.tipo]);
    return () => window.clearTimeout(t);
  }, [mensaje, callar]);

  // Esc lo decide Presentar por capas (lo abierto de la presentación primero): aquí se dice cómo cerrar lo del modo en
  // vivo. Lee lo vigente en el instante de la tecla, no lo del último dibujo.
  const enlazarRef = useRef(enlazar);
  enlazarRef.current = enlazar;
  useEffect(() => {
    enlazarRef.current({
      escape: () => {
        const k = control.current;
        const ya = k.ahora();
        if (declararRef.current) setDeclarar(null);
        else if (ya.buscador) k.cerrarBuscador();
        else if (ya.fuera) k.volver();
        else return false;
        return true;
      },
      capaAbierta: () => declararRef.current !== null || control.current.ahora().buscador,
    });
    return () => enlazarRef.current(null);
  }, []);

  // Teclado: P o / abren el buscador.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const k = control.current;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || inactivoRef.current) return;
      if (enCampo(e.target)) return;
      if ((e.key === "p" || e.key === "P" || e.key === "/") && k.disponible && !k.buscador) {
        e.preventDefault();
        k.abrirBuscador();
      }
    };
    window.addEventListener("keydown", alTeclear, true);
    return () => window.removeEventListener("keydown", alTeclear, true);
  }, []);

  // La pregunta de declarar recibe el foco y, al cerrarse, lo devuelve a quien la abrió.
  const abierta = declarar !== null;
  useEffect(() => {
    if (!abierta) return undefined;
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    confirmar.current?.focus();
    return () => {
      if (previo?.isConnected) previo.focus({ preventScroll: true });
    };
  }, [abierta]);

  const guardar = (conDeclarar = false) => {
    const r = c.guardar(conDeclarar);
    if (r.tipo === "declarar") {
      c.cerrarBuscador();
      setDeclarar(r.texto);
      return;
    }
    setDeclarar(null);
    if (r.tipo === "guardada") alGuardada(r.indice);
  };
  const elegir = (a: AccionDelBuscador) => {
    if (a.hecho.tipo === "guardar") guardar();
    else c.hacer(a.hecho);
  };

  const fuera = c.enVivo || c.calculando;
  return (
    <>
      <Escenario
        fuente={c.fuente}
        escenas={c.escenas}
        indice={indice}
        movimientoReducido={movimientoReducido}
        mapa={mapa}
        alOpcion={c.disponible ? c.alOpcion : undefined}
        esperan={c.calculando ? c.esperan : undefined}
        className="tb-esc-vivo"
      />
      {c.buscador ? <BuscadorEnVivo acciones={c.acciones} alElegir={elegir} alCerrar={c.cerrarBuscador} /> : null}
      {declarar ? (
        <div
          className="tb-vivo-declarar"
          role="alertdialog"
          aria-label="Guardar como escena"
          aria-describedby="tb-vivo-declarar-txt"
          onKeyDown={(e) => {
            // Tab da la vuelta entre sus dos botones.
            if (e.key !== "Tab") return;
            const botones = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
            const i = botones.findIndex((b) => b === document.activeElement);
            const j = e.shiftKey ? (i <= 0 ? botones.length - 1 : i - 1) : i >= botones.length - 1 ? 0 : i + 1;
            e.preventDefault();
            botones[j]?.focus();
          }}
        >
          <p id="tb-vivo-declarar-txt">{declarar}</p>
          <div className="tb-vivo-declarar-acciones">
            <button type="button" className="tb-vivo-b is-primario" ref={confirmar} onClick={() => guardar(true)}>
              Declarar y guardar
            </button>
            <button type="button" className="tb-vivo-b" onClick={() => setDeclarar(null)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : null}
      <div className={`tb-vivo-aviso${c.mensaje ? " is-visible" : ""}${c.mensaje?.tipo === "error" ? " is-error" : ""}`} role="status" aria-live="polite">
        {c.mensaje?.texto ?? ""}
      </div>
      {ranura.preguntar
        ? createPortal(
            <button
              type="button"
              className="tb-pres-b is-texto"
              aria-pressed={c.buscador}
              aria-keyshortcuts="P"
              title="Preguntar (P)"
              disabled={!c.disponible}
              onClick={() => (c.buscador ? c.cerrarBuscador() : c.abrirBuscador())}
            >
              <CircleHelp size={15} aria-hidden="true" />
              <span className="tb-pres-b-txt is-clave" data-cede="5">Preguntar</span>
            </button>,
            ranura.preguntar,
          )
        : null}
      {ranura.fuera && fuera
        ? createPortal(
            <>
              <span className="tb-pres-sep" aria-hidden="true" />
              <span className="tb-pres-fuera" aria-live="polite">
                {c.calculando ? "Calculando" : "Fuera del guion"}
              </span>
              <button type="button" className="tb-pres-b is-texto" disabled={!c.enVivo || c.calculando} onClick={() => guardar()}>
                <Plus size={15} aria-hidden="true" />
                Guardar como escena
              </button>
              <button type="button" className="tb-pres-b is-texto" title="Volver al guion (Esc)" aria-keyshortcuts="Escape" onClick={c.volver}>
                <ArrowLeft size={15} aria-hidden="true" />
                Volver al guion
              </button>
            </>,
            ranura.fuera,
          )
        : null}
    </>
  );
}
