/**
 * El escenario de Presentar cuando la app ofrece responder en vivo (contrato de escenas, 4.1; prototipo aprobado,
 * `presentar.js`; capturas `en-vivo/01` a `12`). Sobre la escena que está en pantalla y sin salir a otra vista:
 *
 * - "Preguntar" (botón de la barra, teclas P o /) abre el buscador: filtrar, comparar por, traer un gráfico.
 * - Clic, toque o teclado en una opción de un gráfico: abre su menú (`opcion/MenuDeOpcion.tsx`); filtrar los demás
 *   gráficos es una de sus acciones. Comparar abre la tarjeta de diferencias en una columna a la derecha de la escena
 *   (`escenas/TarjetaDeDiferencias.tsx`) y los gráficos se reacomodan en lo que queda.
 * - Fuera del guion la barra lo dice y ofrece "Guardar como escena" y "Volver al guion" (también Esc, por capas:
 *   primero el menú, después la tarjeta y después el guion; el foco vuelve a la opción).
 * - Un aviso dice que la escena se guardó o por qué el motor no pudo responder; la escena queda como estaba.
 *
 * El estado vive en la app (`estado/useVivoStore.ts`) y llega por la capacidad en vivo de la fuente: este componente
 * no importa ningún store y el visor nunca lo carga (solo lo nombra `estado/useCargasEnVivo.ts`).
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, CircleHelp, Plus } from "../../../../vendor/lucide-react";
import { claveDeEntrada } from "../escenas/entradas";
import { Escenario } from "../escenas/Escenario";
import type { AccionesDeTarjeta, ControlDelVivo, OpcionDeEscena, PropsDelVivo } from "../escenas/fuente";
import { ANCHO_DE_LA_TARJETA, CLAVE_DE_LA_TARJETA, type LateralDeEscena } from "../escenas/lateral";
import { ZONA } from "../escenas/reparto";
import { TarjetaDeDiferencias } from "../escenas/TarjetaDeDiferencias";
import { unirRects, type Rect } from "./opcion/colocacion";
import type { HechoDelMenu } from "./opcion/modeloDelMenu";
import { MenuDeOpcion } from "./opcion/MenuDeOpcion";
import type { AccionDelBuscador } from "./accionesDelBuscador";
import { BuscadorEnVivo } from "./BuscadorEnVivo";
import "./vivo.css";

const enCampo = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT");

/** Un valor dentro de un selector de atributo entre comillas dobles. */
const escaparAtributo = (v: string) => v.replace(/["\\]/g, "\\$&");

/** Lo que dura a la vista el aviso de una escena guardada y el de un error. */
const AVISO_MS = { guardada: 3600, error: 6500 } as const;

export function EscenarioConVivo({ vivo, fuente, escenas, indice, movimientoReducido, mapa, ranura, inactivo, alGuardada, alCambiar, enlazar, alEsperar, alListo }: PropsDelVivo) {
  const c = vivo.usar({ fuente, escenas, indice, activa: vivo.activa });
  const [declarar, setDeclarar] = useState<string | null>(null);
  const control = useRef(c);
  control.current = c;
  const inactivoRef = useRef(inactivo);
  inactivoRef.current = inactivo;
  const declararRef = useRef(declarar);
  declararRef.current = declarar;
  const confirmar = useRef<HTMLButtonElement | null>(null);

  // La opción pulsada (para colocar su menú y devolverle el foco) y la de la tarjeta abierta.
  const origen = useRef<{ elemento: Element; punto: { x: number; y: number } | null } | null>(null);
  const origenDeLaTarjeta = useRef<Element | null>(null);
  const devolverALaTarjeta = useRef(false);
  const enfocar = (el: Element | null) => {
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      if (el.isConnected) el.focus({ preventScroll: true });
    }
  };
  const alOpcion = (op: OpcionDeEscena) => {
    origen.current = { elemento: op.elemento, punto: op.punto };
    c.alOpcion(op);
  };
  const cerrarMenu = (devolverFoco: boolean) => {
    const el = origen.current?.elemento ?? null;
    c.cerrarMenu();
    if (devolverFoco) enfocar(el);
  };
  const capa = () => document.querySelector<HTMLElement>(".tb-esc-vivo .tb-esc-capa:not(.is-saliendo)");
  // La opción de la tarjeta que se ve: quien la abrió o, en una tarjeta guardada, su marca en el gráfico.
  const opcionDeLaTarjeta = useRef<ControlDelVivo["opcionDeLaTarjeta"]>(null);
  if (c.opcionDeLaTarjeta) opcionDeLaTarjeta.current = c.opcionDeLaTarjeta;
  const enfocarLaOpcion = () => {
    const o = opcionDeLaTarjeta.current;
    const abrio = origenDeLaTarjeta.current;
    if (abrio?.isConnected) return enfocar(abrio);
    if (!o) return undefined;
    const bloque = `[data-esc-clave="${escaparAtributo(claveDeEntrada(o))}"]`;
    const ancla = `[data-ancla="${escaparAtributo(o.codigo)}"]`;
    return enfocar(capa()?.querySelector(`${bloque} ${ancla}[data-marca="si"][tabindex], ${bloque} ${ancla} [data-marca="si"][tabindex]`) ?? null);
  };
  const cerrarTarjeta = () => {
    devolverALaTarjeta.current = true;
    c.cerrarTarjeta();
  };
  // La guardada se cierra en vivo con su botón: el foco también vuelve a la opción.
  const { guardada } = c;
  const accionesDeLaGuardada = useMemo(
    (): AccionesDeTarjeta | null =>
      guardada
        ? {
            alFicha: (por, otra) => {
              origenDeLaTarjeta.current = null;
              guardada.alFicha(por, otra);
            },
            alCerrar: () => {
              origenDeLaTarjeta.current = null;
              devolverALaTarjeta.current = true;
              guardada.alCerrar();
            },
          }
        : null,
    [guardada],
  );
  // Al cerrarse la tarjeta, el foco vuelve a la opción que se estaba comparando.
  const hayTarjeta = c.opcionDeLaTarjeta !== null;
  const enfocarOpcionRef = useRef(enfocarLaOpcion);
  enfocarOpcionRef.current = enfocarLaOpcion;
  useEffect(() => {
    if (hayTarjeta || !devolverALaTarjeta.current) return;
    devolverALaTarjeta.current = false;
    enfocarOpcionRef.current();
  }, [hayTarjeta]);
  // Al abrirse desde el menú (que tenía el foco y se cerró), el foco va a la tarjeta: a la ficha del grupo elegido. Si
  // la respuesta no se pudo mostrar, vuelve a la opción.
  const enfocarTarjeta = useRef(false);
  useEffect(() => {
    if (!enfocarTarjeta.current || c.calculando || c.menu) return;
    enfocarTarjeta.current = false;
    const tarj = c.tarjeta ? capa()?.querySelector<HTMLElement>(".tb-tarj") : null;
    if (tarj) enfocar(tarj.querySelector('.tb-tarj-ficha[aria-pressed="true"]') ?? tarj);
    else enfocar(origen.current?.elemento ?? null);
  });

  const menuAbierto = c.menu !== null;
  const cambiar = useRef(alCambiar);
  cambiar.current = alCambiar;
  useEffect(() => {
    // La reproducción automática se detiene fuera del guion y mientras el menú está abierto.
    cambiar.current(c.enVivo || c.calculando || menuAbierto);
  }, [c.enVivo, c.calculando, menuAbierto]);

  // Un toque fuera del menú lo cierra y no hace nada más (no avanza la escena); sobre otra opción, abre el suyo. El
  // clic llega después de que el menú se cerró: lo atiende un oyente que no depende de que el menú siga abierto.
  const tragar = useRef(false);
  useEffect(() => {
    const alClic = (e: MouseEvent) => {
      if (!tragar.current) return;
      tragar.current = false;
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("click", alClic, true);
    return () => window.removeEventListener("click", alClic, true);
  }, []);
  useEffect(() => {
    if (!menuAbierto) return undefined;
    const alBajar = (e: PointerEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(".tb-menu")) return;
      tragar.current = !t?.closest('.tb-esc-vivo [data-marca="si"]');
      control.current.cerrarMenu();
    };
    const alCambiarTamano = () => control.current.cerrarMenu();
    document.addEventListener("pointerdown", alBajar, true);
    window.addEventListener("resize", alCambiarTamano);
    return () => {
      document.removeEventListener("pointerdown", alBajar, true);
      window.removeEventListener("resize", alCambiarTamano);
    };
  }, [menuAbierto]);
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
  const enfocarRef = useRef(enfocar);
  enfocarRef.current = enfocar;
  useEffect(() => {
    enlazarRef.current({
      escape: () => {
        const k = control.current;
        const ya = k.ahora();
        if (ya.menu) {
          k.cerrarMenu();
          enfocarRef.current(origen.current?.elemento ?? null);
        } else if (declararRef.current) setDeclarar(null);
        else if (ya.buscador) k.cerrarBuscador();
        else if (ya.tarjeta) {
          devolverALaTarjeta.current = true;
          k.cerrarTarjeta();
        } else if (ya.fuera) k.volver();
        else return false;
        return true;
      },
      capaAbierta: () => declararRef.current !== null || control.current.ahora().buscador || control.current.ahora().menu,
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
  const elegirDelMenu = (h: HechoDelMenu) => {
    if (h.tipo === "tarjeta") {
      origenDeLaTarjeta.current = origen.current?.elemento ?? null;
      enfocarTarjeta.current = true;
    }
    if (h.tipo === "guardar") {
      c.cerrarMenu();
      guardar();
    } else c.elegirDelMenu(h);
  };

  // La tarjeta abierta, en la columna lateral de la escena.
  const cerrarTarjetaRef = useRef(cerrarTarjeta);
  cerrarTarjetaRef.current = cerrarTarjeta;
  const { tarjeta, alFicha } = c;
  const lateral: LateralDeEscena | null = useMemo(
    () =>
      tarjeta
        ? {
            clave: CLAVE_DE_LA_TARJETA,
            ancho: ANCHO_DE_LA_TARJETA,
            nodo: <TarjetaDeDiferencias tarjeta={tarjeta.tarjeta} carga={tarjeta.carga} fichas={tarjeta.fichas} opcion={tarjeta.opcion} alto={ZONA.h} alFicha={alFicha} alCerrar={() => cerrarTarjetaRef.current()} />,
          }
        : null,
    [tarjeta, alFicha],
  );

  // Dónde va el menú: junto a la opción (sus formas en el gráfico: rótulo, barra y cifra; segmento y leyenda), dentro
  // del escenario. Se mide al dibujar, con la escena quieta.
  const lugarDelMenu = (() => {
    const o = origen.current;
    if (!c.menu || !o || !o.elemento.isConnected) return null;
    const contenedor = o.elemento.closest(".tb-pres-lamina");
    const marco = o.elemento.closest(".tb-esc-marco");
    if (!contenedor || !marco) return null;
    const slot = o.elemento.closest(".tb-esc-bloque");
    const ancla = o.elemento.closest("[data-ancla]");
    const formas = [o.elemento, ...(ancla && slot ? [...slot.querySelectorAll(`[data-ancla="${escaparAtributo((ancla as HTMLElement).dataset.ancla ?? "")}"]`)] : [])];
    const rect = (e: Element): Rect => {
      const r = e.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    const unida = unirRects(formas.map(rect));
    return unida ? { ancla: unida, limite: rect(marco), contenedor: rect(contenedor), punto: o.punto } : null;
  })();

  const fuera = c.enVivo || c.calculando;
  return (
    <>
      <Escenario
        fuente={c.fuente}
        escenas={c.escenas}
        indice={indice}
        movimientoReducido={movimientoReducido}
        mapa={mapa}
        alOpcion={c.disponible ? alOpcion : undefined}
        esperan={c.calculando ? c.esperan : undefined}
        resaltados={c.resaltados}
        lateral={lateral}
        accionesDeTarjeta={accionesDeLaGuardada}
        alListo={alListo}
        className="tb-esc-vivo"
      />
      {c.menu && lugarDelMenu ? (
        <MenuDeOpcion
          modelo={c.menu}
          ancla={lugarDelMenu.ancla}
          limite={lugarDelMenu.limite}
          contenedor={lugarDelMenu.contenedor}
          punto={lugarDelMenu.punto}
          alElegir={elegirDelMenu}
          alCerrar={cerrarMenu}
        />
      ) : null}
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
              <button
                type="button"
                className="tb-pres-b is-texto"
                disabled={!c.enVivo || c.calculando || c.causaSinGuardar !== null}
                title={c.causaSinGuardar ?? undefined}
                onClick={() => guardar()}
              >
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
