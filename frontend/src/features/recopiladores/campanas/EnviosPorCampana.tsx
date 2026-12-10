// Envíos por campaña: cada campaña de correo del estudio como una pila de sobres. Se elige la campaña y se ve su
// pila: arriba la invitación, debajo sus recordatorios en el orden del plan y, al final, las rondas que Mailchimp
// envió después del último envío del plan. El sobre bajo el puntero se abre y deja ver su detalle; al elegirlo, a la
// derecha sale la carta con el correo.
//
// Contrato de Superficie: C1 `material-campo/plan-del-estudio/envios-por-campana` (intrinsic); C2 la caja tiene un
// alto tope (ALTO_MAXIMO) y la pila se desplaza dentro, así que una campaña con muchas rondas no empuja la página;
// C3 solo se listan campañas con envíos; C4 todo sobre se alcanza con el puntero, la rueda dentro de la caja y el
// teclado (flechas y Enter); C5 el estado es el mismo de la línea de tiempo (modeloEnviosPorCampana usa filaDelPublico).

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import type { PlanDelEstudio } from "../../../api/materialPlanDelEstudio";
import { ChipSeleccion } from "../../../components/ChipSeleccion";
import { fechaDia, rangoDeFechas } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import {
  PLURAL_DEL_TONO,
  ROTULO_DEL_TONO,
  campanaInicial,
  campanasDelPlan,
  conteoPorTono,
  marcaDelSobre,
  sobreInicial,
  type SobreDeEnvio,
} from "./modeloEnviosPorCampana";
import { PilaConResorte } from "./pilaConResorte";
import { SobreAbierto } from "./SobreAbierto";
import "./enviosPorCampana.css";

type Props = { plan: PlanDelEstudio; ir: (campanaId: string) => void };

/** Alto visible de un sobre cerrado, del abierto, el separador "Fuera del plan", márgenes y el tope de la caja. */
const CERRADO = 58;
const ABIERTO = 148;
const SEPARADOR = 30;
const ARRIBA = 8;
const ABAJO = 10;
const ALTO_MAXIMO = 430;
const DESPLAZAMIENTO = 36;

const reducido = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Un id válido en HTML a partir de la clave del sobre (lleva el nombre del público, que puede tener espacios). */
const idDelSobre = (clave: string) => `rec-sobre-${clave.replace(/[^A-Za-z0-9_-]/g, "_")}`;

export function EnviosPorCampana({ plan, ir }: Props) {
  const pilas = useMemo(() => campanasDelPlan(plan), [plan]);
  const [campana, setCampana] = useState(() => campanaInicial(pilas, plan.hoy));
  const actual = pilas.find((p) => p.clave === campana) ?? pilas[0];
  const [elegido, setElegido] = useState<string | null>(() => (actual ? sobreInicial(actual)?.clave ?? null : null));
  const [encima, setEncima] = useState<string | null>(null);
  const [apretado, setApretado] = useState<string | null>(null);
  const direccion = useRef(1);
  const pila = useRef<PilaConResorte | null>(null);
  const nodos = useRef(new Map<string, HTMLElement>());
  const visibles = useRef(new Set<string>());
  const pozo = useRef<HTMLDivElement | null>(null);
  const lienzo = useRef<HTMLDivElement | null>(null);

  if (!pila.current) pila.current = new PilaConResorte(reducido);
  // Un callback de ref estable por sobre: uno nuevo en cada render haría que React lo llame con null y el resorte
  // olvidara al sobre a mitad de camino. Así solo se olvida cuando el sobre de verdad se desmonta.
  const refs = useRef(new Map<string, (el: HTMLDivElement | null) => void>());
  const nodoDe = (clave: string) => {
    let f = refs.current.get(clave);
    if (!f) {
      f = (el) => {
        if (el) { nodos.current.set(clave, el); return; }
        nodos.current.delete(clave);
        refs.current.delete(clave);
        pila.current?.olvidar(clave);
      };
      refs.current.set(clave, f);
    }
    return f;
  };
  useEffect(() => () => pila.current?.detener(), []);

  // Si el plan cambia y la campaña o el sobre abiertos ya no existen, se abren los que corresponden.
  useEffect(() => {
    const p = pilas.find((x) => x.clave === campana) ?? pilas.find((x) => x.clave === campanaInicial(pilas, plan.hoy));
    if (!p) return;
    if (p.clave !== campana) setCampana(p.clave);
    if (!p.sobres.some((x) => x.clave === elegido)) setElegido(sobreInicial(p)?.clave ?? null);
  }, [pilas, campana, elegido, plan.hoy]);

  const sobres = actual?.sobres ?? [];
  const delPlan = actual?.delPlan ?? 0;
  const foco = sobres.findIndex((s) => s.clave === (encima ?? elegido));
  // De arriba abajo en el orden de la pila; cada sobre tapa la base del anterior y el último se ve entero.
  const tops: number[] = [];
  let separador: number | null = null;
  {
    let y = ARRIBA;
    sobres.forEach((_, k) => {
      if (k === delPlan && k > 0) { separador = y; y += SEPARADOR; }
      tops.push(y);
      y += k === foco ? ABIERTO : CERRADO;
    });
  }
  const ultimo = sobres.length - 1;
  // El último se ve entero (abierto o no), así que el lienzo mide hasta su base.
  const total = sobres.length ? tops[ultimo] + ABIERTO + ABAJO : 0;

  useLayoutEffect(() => {
    const p = pila.current!;
    const ahora = new Set(sobres.map((s) => s.clave));
    sobres.forEach((s, k) => {
      const el = nodos.current.get(s.clave);
      if (!el) return;
      const entra = !visibles.current.has(s.clave);
      p.fijar(s.clave, el, 0, tops[k] - (s.clave === encima ? 3 : 0) + (s.clave === apretado ? 2 : 0), entra
        ? { entrada: { dx: direccion.current * DESPLAZAMIENTO, dy: 0 }, espera: Math.min(k, 8) * 30 }
        : {});
    });
    for (const clave of visibles.current) {
      if (ahora.has(clave)) continue;
      const el = nodos.current.get(clave);
      if (el) p.fijar(clave, el, -direccion.current * DESPLAZAMIENTO, Number.parseFloat(el.dataset.y ?? "0"));
    }
    visibles.current = ahora;
    sobres.forEach((s, k) => { const el = nodos.current.get(s.clave); if (el) el.dataset.y = String(tops[k]); });
  });

  // Con el teclado, el sobre enfocado se trae a la vista dentro de la caja.
  const porTeclado = useRef(false);
  useEffect(() => {
    if (!porTeclado.current || foco < 0 || !pozo.current) return;
    porTeclado.current = false;
    const caja = pozo.current;
    const arriba = tops[foco];
    const abajo = arriba + ABIERTO;
    if (arriba < caja.scrollTop) caja.scrollTop = arriba - ARRIBA;
    else if (abajo > caja.scrollTop + caja.clientHeight) caja.scrollTop = abajo - caja.clientHeight + ABAJO;
  });

  if (!actual) return null;

  const irACampana = (clave: string, sobre?: string) => {
    const a = pilas.findIndex((p) => p.clave === campana);
    const b = pilas.findIndex((p) => p.clave === clave);
    if (b < 0) return;
    if (clave !== campana) {
      direccion.current = b > a ? 1 : -1;
      setCampana(clave);
      setEncima(null);
      if (pozo.current) pozo.current.scrollTop = 0;
    }
    setElegido(sobre ?? sobreInicial(pilas[b])?.clave ?? null);
  };

  const enY = (clientY: number): string | null => {
    const caja = lienzo.current?.getBoundingClientRect();
    if (!caja || !sobres.length) return null;
    const y = clientY - caja.top;
    for (let k = sobres.length - 1; k >= 0; k--) if (y >= tops[k]) return sobres[k].clave;
    return sobres[0].clave;
  };

  const mover = (paso: number) => {
    const i = sobres.findIndex((s) => s.clave === (encima ?? elegido));
    const j = Math.max(0, Math.min(sobres.length - 1, (i < 0 ? 0 : i) + paso));
    porTeclado.current = true;
    setEncima(sobres[j]?.clave ?? null);
  };

  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp") { mover(-1); e.preventDefault(); }
    else if (e.key === "ArrowDown") { mover(1); e.preventDefault(); }
    else if ((e.key === "Enter" || e.key === " ") && encima) { setElegido(encima); e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const i = pilas.findIndex((p) => p.clave === campana) + (e.key === "ArrowRight" ? 1 : -1);
      if (pilas[i]) irACampana(pilas[i].clave);
      e.preventDefault();
    }
  };

  const todos = pilas.flatMap((p) => p.sobres.map((s) => ({ s, campana: p.clave })));
  const posicion = todos.findIndex((x) => x.s.clave === elegido);
  const vecino = (paso: number) => {
    const x = todos[posicion + paso];
    if (x) irACampana(x.campana, x.s.clave);
  };
  const seleccionado = todos[posicion]?.s ?? null;
  const fuera = sobres.length - delPlan;
  const tonos = conteoPorTono(actual)
    .map((t) => `${formatoConteo(t.n)} ${(t.n === 1 && t.tono !== "pasado" ? ROTULO_DEL_TONO : PLURAL_DEL_TONO)[t.tono].toLowerCase()}`)
    .join(", ");

  return (
    <section className="rec-campanas" aria-label="Envíos por campaña" data-qa-geometry-group="material-campo/plan-del-estudio/envios-por-campana" data-qa-geometry-contract="intrinsic">
      <div className="rec-campanas-cabeza">
        <h3>Envíos por campaña</h3>
        <div className="rec-campanas-elegir" role="group" aria-label="Campaña">
          {pilas.map((p) => (
            <ChipSeleccion key={p.clave} etiqueta={p.rotulo} cifra={formatoConteo(p.sobres.length)} activo={p.clave === campana} onAlternar={() => irACampana(p.clave)} />
          ))}
        </div>
      </div>
      <div className="rec-campanas-cuerpo">
        <div className="rec-campanas-caja">
          <div className="rec-campanas-franja">
            <b>{actual.rotulo}</b>
            <span>{actual.desde ? rangoDeFechas(actual.desde, actual.hasta) : "Sin fecha"}</span>
            <span className="rec-campanas-tonos">{tonos}</span>
          </div>
          <div
            ref={pozo}
            className="rec-campanas-pozo"
            style={{ height: Math.min(total, ALTO_MAXIMO) }}
            tabIndex={0}
            role="listbox"
            aria-label={`${actual.rotulo}: ${formatoConteo(sobres.length)} envíos. Flechas arriba y abajo para recorrer, izquierda y derecha para cambiar de campaña`}
            aria-activedescendant={(() => { const c = encima ?? elegido; return c ? idDelSobre(c) : undefined; })()}
            onKeyDown={teclas}
            data-clic-delegado="el pozo elige el sobre bajo el puntero; con teclado se elige desde el pozo (flechas y Enter)"
            onPointerMove={(e: PointerEvent) => { if (e.pointerType !== "touch") setEncima(enY(e.clientY)); }}
            onPointerLeave={() => { setEncima(null); setApretado(null); }}
            onPointerDown={(e: PointerEvent) => setApretado(enY(e.clientY))}
            onPointerUp={() => setApretado(null)}
            onClick={(e) => {
              const clave = enY(e.clientY);
              if (!clave) return;
              if (window.matchMedia?.("(hover: none)").matches && clave !== encima) { setEncima(clave); return; }
              setElegido(clave);
            }}
          >
            <div ref={lienzo} className="rec-campanas-lienzo" style={{ height: total }}>
              {separador !== null ? (
                <div className="rec-campanas-separador" style={{ transform: `translateY(${separador}px)` }}>
                  {sobres.slice(delPlan).every((s) => s.posterior) ? "Después del plan, enviadas desde Mailchimp" : "Enviadas desde Mailchimp sin registro en el plan"}
                </div>
              ) : null}
              {pilas.flatMap((p) => p.sobres).map((s) => {
                const k = sobres.indexOf(s);
                return (
                  <Sobre
                    key={s.clave}
                    sobre={s}
                    nodo={nodoDe(s.clave)}
                    visible={k >= 0}
                    abierto={k >= 0 && k === foco}
                    encima={s.clave === encima}
                    elegido={s.clave === elegido}
                    capa={k >= 0 ? k + 1 : 0}
                  />
                );
              })}
            </div>
          </div>
          <div className="rec-campanas-pie">
            <span>
              {formatoConteo(sobres.length)} {sobres.length === 1 ? "envío" : "envíos"}
              {fuera > 0 ? `: ${formatoConteo(delPlan)} del plan y ${formatoConteo(fuera)} fuera del plan` : ""}
            </span>
            <span className="rec-campanas-teclas" aria-hidden>
              <kbd>↑</kbd><kbd>↓</kbd> sobre, <kbd>←</kbd><kbd>→</kbd> campaña, <kbd>Enter</kbd> abrir
            </span>
          </div>
        </div>
        {seleccionado ? (
          <SobreAbierto
            key={seleccionado.clave}
            sobre={seleccionado}
            onAbrirCampana={() => ir(seleccionado.campanaId)}
            onAnterior={posicion > 0 ? () => vecino(-1) : null}
            onSiguiente={posicion < todos.length - 1 ? () => vecino(1) : null}
          />
        ) : null}
      </div>
    </section>
  );
}

type PropsSobre = { sobre: SobreDeEnvio; visible: boolean; abierto: boolean; encima: boolean; elegido: boolean; capa: number; nodo: (el: HTMLDivElement | null) => void };

function Sobre({ sobre: s, visible, abierto, encima, elegido, capa, nodo }: PropsSobre) {
  const clases = ["rec-sobre", `is-${s.tono}`, visible ? "" : "is-oculto", abierto ? "is-abierto" : "", encima ? "is-encima" : "", elegido ? "is-elegido" : ""].filter(Boolean).join(" ");
  const cuando = s.dia ? `${fechaDia(s.dia)}${s.hora ? `, ${s.hora}` : ""}` : "Sin fecha";
  return (
    <div ref={nodo} id={idDelSobre(s.clave)} className={clases} style={{ zIndex: capa }} role="option" aria-selected={elegido} aria-hidden={!visible} aria-label={`${s.nombre}, ${cuando}, ${ROTULO_DEL_TONO[s.tono]}`}>
      <div className="rec-sobre-tope">
        <div className="rec-sobre-l1">
          <span className="rec-sobre-punto" aria-hidden />
          <b>{s.nombre}</b>
          {s.grupos > 1 ? <span className="rec-sobre-chip">{formatoConteo(s.grupos)} grupos</span> : null}
          <time>{cuando}</time>
        </div>
        <div className="rec-sobre-l2">
          <span className="rec-sobre-dato">
            {s.enviados !== null ? `${formatoConteo(s.enviados)} ${s.enviados === 1 ? "lo recibió" : "lo recibieron"}` : s.destinatarios ? `Para: ${s.destinatarios.toLocaleLowerCase("es-PE")}` : ""}
          </span>
          <span className={`rec-sobre-estado is-${s.tono}`}>{ROTULO_DEL_TONO[s.tono]}</span>
        </div>
      </div>
      <div className="rec-sobre-frente" aria-hidden={!abierto}>
        <span className="rec-sobre-sello"><b>{marcaDelSobre(s)}</b></span>
        {(s.tono === "enviado" || s.tono === "fuera") && s.dia ? <span className="rec-sobre-matasellos">{fechaDia(s.dia).split(" ").slice(1).join(" ")}{s.hora ? <><br />{s.hora}</> : null}</span> : null}
        <p className="rec-sobre-campana">{s.titulos.length ? s.titulos.slice(0, 2).map((t) => `"${t}"`).join(", ") + (s.titulos.length > 2 ? " y otras" : "") : s.campana}</p>
        <p className="rec-sobre-pie">{s.destinatarios ? `Destinatarios: ${s.destinatarios.toLocaleLowerCase("es-PE")}` : s.posterior ? "Enviado desde Mailchimp después del último envío del plan" : "Enviado desde Mailchimp sin registro en la app"}</p>
      </div>
    </div>
  );
}
