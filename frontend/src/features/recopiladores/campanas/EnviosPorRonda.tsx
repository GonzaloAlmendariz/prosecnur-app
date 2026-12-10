// Envíos por ronda: los envíos del plan del estudio como sobres apilados en una caja, una ronda a la vez. Las pestañas son las rondas (la invitación, cada recordatorio y lo
// enviado fuera del plan); en cada una, un sobre por público con su fecha, su estado y cuántos lo recibieron. El
// sobre bajo el puntero se abre y deja ver su detalle; al elegirlo, a la derecha sale la carta con el correo.
//
// Contrato de Superficie: C1 `material-campo/plan-del-estudio/envios-por-ronda` (intrinsic); C2 la caja mide lo que
// su ronda pide (un alto fijo por sobre, uno abierto) y no salta al pasar el puntero; C3 una ronda vacía por filtro
// no existe porque las pestañas salen de los envíos; C4 todo sobre se alcanza con el puntero, el teclado (flechas)
// y las pestañas; C5 el estado es el mismo de la línea de tiempo (modeloEnviosPorRonda usa filaDelPublico).

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import type { PlanDelEstudio } from "../../../api/materialPlanDelEstudio";
import { fechaDia, rangoDeFechas } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { PLURAL_DEL_TONO, ROTULO_DEL_TONO, conteoPorTono, rondaInicial, rondasDelPlan, sobreInicial, type SobreDeEnvio } from "./modeloEnviosPorRonda";
import { PilaConResorte } from "./pilaConResorte";
import { SobreAbierto, marcaDelSobre } from "./SobreAbierto";
import "./enviosPorRonda.css";

type Props = { plan: PlanDelEstudio; ir: (campanaId: string) => void };

/** Alto visible de un sobre cerrado, del abierto, margen de arriba y el frente de la caja. */
const CERRADO = 60;
const ABIERTO = 150;
const ARRIBA = 10;
const FRENTE = 14;
const DESPLAZAMIENTO = 36;

/** Un id válido en HTML a partir de la clave del sobre (lleva el nombre del público, que puede tener espacios). */
const idDelSobre = (clave: string) => `rec-sobre-${clave.replace(/[^A-Za-z0-9_-]/g, "_")}`;

const reducido = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export function EnviosPorRonda({ plan, ir }: Props) {
  const rondas = useMemo(() => rondasDelPlan(plan), [plan]);
  const [ronda, setRonda] = useState(() => rondaInicial(rondas, plan.hoy));
  const actual = rondas.find((r) => r.clave === ronda) ?? rondas[0];
  const [elegido, setElegido] = useState<string | null>(() => (actual ? sobreInicial(actual)?.clave ?? null : null));
  const [encima, setEncima] = useState<string | null>(null);
  const [apretado, setApretado] = useState<string | null>(null);
  const direccion = useRef(1);
  const pila = useRef<PilaConResorte | null>(null);
  const nodos = useRef(new Map<string, HTMLElement>());
  const visibles = useRef(new Set<string>());
  const pozo = useRef<HTMLDivElement | null>(null);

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

  // Si el plan cambia y la ronda o el sobre abiertos ya no existen, se abren los que corresponden.
  useEffect(() => {
    const r = rondas.find((x) => x.clave === ronda) ?? rondas.find((x) => x.clave === rondaInicial(rondas, plan.hoy));
    if (!r) return;
    if (r.clave !== ronda) setRonda(r.clave);
    if (!r.sobres.some((x) => x.clave === elegido)) setElegido(sobreInicial(r)?.clave ?? null);
  }, [rondas, ronda, elegido, plan.hoy]);

  const sobres = actual?.sobres ?? [];
  const foco = sobres.findIndex((s) => s.clave === (encima ?? elegido));
  const alto = ARRIBA + Math.max(0, sobres.length - 1) * CERRADO + ABIERTO + FRENTE;
  // Se leen de arriba abajo en orden de fecha: el sobre 0 queda al fondo y cada uno tapa la base del anterior. El
  // último, adelante, se ve entero sobre el frente de la caja.
  const tops: number[] = [];
  {
    let y = ARRIBA;
    sobres.forEach((_, k) => { tops.push(y); y += k === foco ? ABIERTO : CERRADO; });
  }

  useLayoutEffect(() => {
    const p = pila.current!;
    const ahora = new Set(sobres.map((s) => s.clave));
    sobres.forEach((s, k) => {
      const el = nodos.current.get(s.clave);
      if (!el) return;
      const entra = !visibles.current.has(s.clave);
      p.fijar(s.clave, el, 0, tops[k] - (s.clave === encima ? 4 : 0) + (s.clave === apretado ? 2 : 0), entra
        ? { entrada: { dx: direccion.current * DESPLAZAMIENTO, dy: 0 }, espera: k * 35 }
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

  if (!actual) return null;

  const irARonda = (clave: string) => {
    if (clave === ronda) return;
    const a = rondas.findIndex((r) => r.clave === ronda);
    const b = rondas.findIndex((r) => r.clave === clave);
    direccion.current = b > a ? 1 : -1;
    const r = rondas[b];
    setRonda(clave);
    setEncima(null);
    if (r && !r.sobres.some((s) => s.clave === elegido)) setElegido(sobreInicial(r)?.clave ?? null);
  };

  const enY = (clientY: number): string | null => {
    const caja = pozo.current?.getBoundingClientRect();
    if (!caja || !sobres.length) return null;
    const y = clientY - caja.top;
    for (let k = sobres.length - 1; k >= 0; k--) if (y >= tops[k]) return sobres[k].clave;
    return sobres[0].clave;
  };

  const mover = (paso: number) => {
    const i = sobres.findIndex((s) => s.clave === (encima ?? elegido));
    const j = Math.max(0, Math.min(sobres.length - 1, (i < 0 ? 0 : i) + paso));
    setEncima(sobres[j]?.clave ?? null);
  };

  const teclas = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowUp") { mover(-1); e.preventDefault(); }
    else if (e.key === "ArrowDown") { mover(1); e.preventDefault(); }
    else if ((e.key === "Enter" || e.key === " ") && encima) { setElegido(encima); e.preventDefault(); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const i = rondas.findIndex((r) => r.clave === ronda) + (e.key === "ArrowRight" ? 1 : -1);
      if (rondas[i]) irARonda(rondas[i].clave);
      e.preventDefault();
    }
  };

  const todos = rondas.flatMap((r) => r.sobres.map((s) => ({ s, ronda: r.clave })));
  const posicion = todos.findIndex((x) => x.s.clave === elegido);
  const vecino = (paso: number) => {
    const x = todos[posicion + paso];
    if (!x) return;
    irARonda(x.ronda);
    setElegido(x.s.clave);
  };
  const seleccionado = todos[posicion]?.s ?? null;
  const conteo = (n: number) => `${formatoConteo(n)} ${n === 1 ? "envío" : "envíos"}`;

  return (
    <section className="rec-rondas" aria-label="Envíos por ronda" data-qa-geometry-group="material-campo/plan-del-estudio/envios-por-ronda" data-qa-geometry-contract="intrinsic">
      <h3 className="rec-rondas-titulo">Envíos por ronda</h3>
      <div className="rec-rondas-cuerpo">
        <div className="rec-rondas-caja">
          <div className="rec-rondas-pestanas" role="tablist" aria-label="Rondas" data-gliding-opt-out="separadores de la caja: la pestaña elegida sube, sin indicador deslizante">
            {rondas.map((r) => (
              <button key={r.clave} type="button" role="tab" aria-selected={r.clave === ronda} tabIndex={-1} data-gliding-opt-out="separador de la caja" onClick={() => irARonda(r.clave)}>
                {r.rotulo}<small>{formatoConteo(r.sobres.length)}</small>
              </button>
            ))}
          </div>
          <div className="rec-rondas-franja">
            <b>{actual.rotulo}</b>
            <span>{actual.desde ? rangoDeFechas(actual.desde, actual.hasta) : "Sin fecha"}</span>
            <span className="rec-rondas-tonos">
              {conteoPorTono(actual).map((t) => `${formatoConteo(t.n)} ${(t.n === 1 && t.tono !== "pasado" ? ROTULO_DEL_TONO : PLURAL_DEL_TONO)[t.tono].toLowerCase()}`).join(", ")}
            </span>
          </div>
          <div
            ref={pozo}
            className="rec-rondas-pozo"
            tabIndex={0}
            role="listbox"
            aria-label={`${actual.rotulo}: ${conteo(sobres.length)}. Flechas arriba y abajo para recorrer, izquierda y derecha para cambiar de ronda`}
            aria-activedescendant={(() => { const c = encima ?? elegido; return c ? idDelSobre(c) : undefined; })()}
            onKeyDown={teclas}
            data-clic-delegado="el pozo elige el sobre bajo el puntero; con teclado se elige desde la caja (flechas y Enter)"
            style={{ height: alto }}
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
            {rondas.flatMap((r) => r.sobres).map((s) => {
              const k = sobres.indexOf(s);
              const abierto = k >= 0 && k === foco;
              return (
                <Sobre
                  key={s.clave}
                  sobre={s}
                  nodo={nodoDe(s.clave)}
                  visible={k >= 0}
                  abierto={abierto}
                  encima={s.clave === encima}
                  elegido={s.clave === elegido}
                  capa={k >= 0 ? k + 1 : 0}
                />
              );
            })}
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
    <div ref={nodo} id={idDelSobre(s.clave)} className={clases} style={{ zIndex: capa }} role="option" aria-selected={elegido} aria-hidden={!visible} aria-label={`${s.nombre} a ${s.publico}, ${cuando}, ${ROTULO_DEL_TONO[s.tono]}`}>
      <div className="rec-sobre-tope">
        <div className="rec-sobre-l1">
          <span className="rec-sobre-punto" aria-hidden />
          <b>{s.publico}</b>
          <em>{s.nombre}</em>
          <time>{cuando}</time>
        </div>
        <div className="rec-sobre-l2">
          {s.grupos > 1 ? <span className="rec-sobre-chip">{formatoConteo(s.grupos)} grupos</span> : null}
          {s.enviados !== null ? <span className="rec-sobre-dato">{formatoConteo(s.enviados)} {s.enviados === 1 ? "lo recibió" : "lo recibieron"}</span> : null}
          <span className="rec-sobre-estado">{ROTULO_DEL_TONO[s.tono]}</span>
        </div>
      </div>
      <div className="rec-sobre-frente" aria-hidden={!abierto}>
        <span className="rec-sobre-sello"><b>{marcaDelSobre(s)}</b></span>
        {s.tono === "enviado" && s.dia ? <span className="rec-sobre-matasellos">{fechaDia(s.dia).split(" ").slice(1).join(" ")}{s.hora ? <><br />{s.hora}</> : null}</span> : null}
        <p className="rec-sobre-campana">{s.titulos.length ? s.titulos.slice(0, 2).map((t) => `"${t}"`).join(", ") + (s.titulos.length > 2 ? " y otras" : "") : s.campana}</p>
        <p className="rec-sobre-pie">{s.destinatarios ? `Destinatarios: ${s.destinatarios.toLocaleLowerCase("es-PE")}` : "Enviado desde Mailchimp, sin envío del plan"}</p>
      </div>
    </div>
  );
}
