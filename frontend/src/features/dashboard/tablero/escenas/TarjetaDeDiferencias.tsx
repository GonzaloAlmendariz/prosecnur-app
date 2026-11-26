/**
 * Tarjeta de diferencias de una escena (diseño del menú de una opción, "Tarjeta de diferencias"; prototipo aprobado,
 * `tarjeta.js`; contrato E3, 21.5 "Dibujo"): una respuesta partida por un grupo, o con el total, con la cifra de cada
 * grupo, su base, la diferencia con el resto y la marca de las significativas.
 *
 * Vive en la lámina, en la columna lateral de la escena, y todas sus medidas van en `em`: busca la letra más grande con
 * la que entra en el alto de la zona (de 18 px de lámina al piso de 10 px de pantalla a tamaño de lectura y de 11 px de
 * lámina en una miniatura o en Armar, `letraEnFoco.ts`) sin que ninguna fila pida más ancho del que tiene. Si con el piso
 * no entra, suelta su nota; si ni así, su cuerpo se desplaza dentro de la tarjeta.
 *
 * Recibe todo por props. Sin `alFicha`, las fichas son texto marcado (sin botón ni foco) y no hay "Con otra
 * respuesta" que elegir; sin `alCerrar`, no hay botón de cerrar. Su marco se mantiene con cualquier estado (C2) y dice
 * dentro su propio vacío (C3): "Calculando", la causa de un error o que el tablero publicado no la trae.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`, y nada del modo en vivo.
 */

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ChevronDown, X } from "../../../../vendor/lucide-react";
import {
  cejaDeLaTarjeta,
  POR_EL_TOTAL,
  tituloConOtra,
  vistaDeLaTarjeta,
  type CargaDeTarjeta,
  type FichasDeTarjeta,
  type FilaDeTarjeta,
  type MarcaDeFila,
  type OpcionDeTarjeta,
  type PiezaDeNota,
  type TarjetaDibujable,
} from "../modelo/tarjetaDeDiferencias";
import { AVISO_SIN_ESTE_FILTRO } from "./fuente";
import { letraEnEscena, letraEnFoco } from "./letraEnFoco";
import "./tarjeta.css";

export type TarjetaDeDiferenciasProps = {
  tarjeta: TarjetaDibujable | null;
  carga: CargaDeTarjeta;
  fichas: FichasDeTarjeta;
  opcion: OpcionDeTarjeta;
  /** Alto que la tarjeta puede ocupar, en píxeles de lámina. */
  alto: number;
  /** Junto a un gráfico en foco: cabecera de letra fija, sin la pregunta y, en una lámina chica o con el dedo, dos listas. */
  enFoco?: boolean;
  alFicha?: (por: string, otra: string | null) => void;
  alCerrar?: () => void;
  /**
   * Avisa si la tarjeta no entra en su columna ni con el piso de letra ni sin su nota: quien la monta suelta el lateral
   * (la escena se dibuja sin la columna). Mientras tanto el cuerpo se desplaza dentro de la tarjeta.
   */
  alNoCabe?: (noCabe: boolean) => void;
};

export const FRENTE_AL_RESTO = "Frente al resto";
export const CERRAR_LA_TARJETA = "Cerrar la tarjeta de diferencias";
export const CON_OTRA_RESPUESTA = "Con otra respuesta";
export const SIN_PUBLICAR = "El tablero publicado no trae la tarjeta de diferencias de esta escena.";

/** Escalones de letra de la tarjeta, en píxeles de lámina. */
export const LETRA_MAYOR = 18;
export const LETRA_MENOR = 11;
const PASO = 0.5;

/** ¿Alguna fila pide más ancho del que tiene? */
const sePasaDeAncho = (el: HTMLElement) =>
  [...el.querySelectorAll<HTMLElement>(".tb-tarj-fila, .tb-tarj-cols, .tb-tarj-fichas, .tb-tarj-otra")].some((n) => n.scrollWidth > n.clientWidth + 1);

/**
 * ¿El cuerpo pide más alto del que tiene? La tarjeta tiene un alto máximo, así que su propio alto nunca lo pasa: lo que
 * no entra queda dentro del cuerpo, que se desplaza. Sin esta medida, la letra se quedaba en la mayor y solo se veía
 * el primer grupo.
 */
const sePasaDeAlto = (el: HTMLElement) => {
  const cuerpo = el.querySelector<HTMLElement>(".tb-tarj-cuerpo");
  return cuerpo !== null && cuerpo.scrollHeight > cuerpo.clientHeight + 1;
};

/** La escala del escenario (`--k`) donde está la tarjeta. */
const escalaDe = (el: HTMLElement): number => Number(el.closest<HTMLElement>(".tb-esc-marco")?.style.getPropertyValue("--k")) || 1;

/**
 * ¿El escenario de la tarjeta se ve a tamaño de lectura (`lectura` del escenario: Presentar, Leer, el publicado)? Solo
 * entonces rige el piso de pantalla; en una miniatura o en la vista previa de Armar la tarjeta escala con la escena.
 */
const enLectura = (el: HTMLElement): boolean => el.closest(".tb-esc-marco")?.hasAttribute("data-lectura") === true;

/** Escala bajo la que las fichas de grupo quedan muy chicas para un dedo o un puntero. */
const ESCALA_COMPACTA = 0.9;

/** ¿Las fichas pasan a dos listas? Con el dedo o en una lámina chica. */
function useCompacta(caja: RefObject<HTMLElement | null>, posible: boolean): boolean {
  const [compacta, setCompacta] = useState(false);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el || !posible) {
      setCompacta(false);
      return undefined;
    }
    const medir = () => setCompacta(escalaDe(el) < ESCALA_COMPACTA || el.closest("[data-tactil]") !== null);
    medir();
    const marco = el.closest(".tb-esc-marco");
    if (!marco || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(marco);
    return () => ro.disconnect();
  }, [caja, posible]);
  return compacta;
}

/** Quita la nota de la vista (sigue para el lector de pantalla) o la devuelve. */
const conNota = (el: HTMLElement, si: boolean) => (si ? el.removeAttribute("data-sin-nota") : el.setAttribute("data-sin-nota", ""));

/**
 * La letra más grande con que la tarjeta entra en `alto` (mide por layout, en píxeles de lámina), sin bajar del piso de
 * pantalla (`pisoDeLetra`, con la escala del escenario) cuando la escena se ve a tamaño de lectura. Si con el piso no entra, suelta la nota y vuelve a buscar. Si ni así
 * entra, lo marca (`data-no-cabe`): el cuerpo se desplaza dentro de la tarjeta y ninguna fila queda recortada.
 */
export function letraQueCabe(el: HTMLElement, alto: number): number {
  conNota(el, true);
  const r = letraEnEscena(escalaDe(el), LETRA_MAYOR, PASO, {
    lectura: enLectura(el),
    poner: (u) => el.style.setProperty("--tarj-letra", String(u)),
    cabe: () => el.offsetHeight <= alto && !sePasaDeAlto(el) && !sePasaDeAncho(el),
    soltarNota: () => conNota(el, false),
  });
  el.toggleAttribute("data-no-cabe", !r.cabe);
  return r.letra;
}

function Marca({ m, decorativa = false }: { m: MarcaDeFila; decorativa?: boolean }) {
  return (
    <span
      className={`tb-tarj-marca${m.sube ? "" : " is-menor"}${m.fragil ? " is-fragil" : ""}`}
      role={decorativa ? undefined : "img"}
      aria-label={decorativa ? undefined : m.texto}
      aria-hidden={decorativa || undefined}
    >
      <svg viewBox="0 0 10 9" aria-hidden="true">
        <path d={m.sube ? "M5 0l5 9H0z" : "M0 0h10L5 9z"} />
      </svg>
    </span>
  );
}

function Barra({ ancho, total, otra = false }: { ancho: number; total: number | null; otra?: boolean }) {
  return (
    <span className={`tb-tarj-pista${otra ? " is-otra" : ""}`} aria-hidden="true">
      <i className="tb-tarj-barra" style={{ width: `${ancho.toFixed(2)}%` }} />
      {total !== null ? <i className="tb-tarj-raya" style={{ left: `${total.toFixed(2)}%` }} /> : null}
    </span>
  );
}

function Fila({ f }: { f: FilaDeTarjeta }) {
  const nombre = (
    <span className="tb-tarj-rot" title={f.base ? `${f.nombre} (${f.base})` : f.nombre}>
      <b>{f.nombre}</b>
      {f.base ? <small>{` (${f.base})`}</small> : null}
    </span>
  );
  const clase = `tb-tarj-fila${f.otra ? " is-doble" : ""}${f.referencia ? " is-referencia" : ""}${f.marca ? " is-marcada" : ""}${f.esTotal ? " is-total" : ""}`;
  if (f.otra) {
    return (
      <div className={clase} role="listitem">
        {nombre}
        <Barra ancho={f.barra.ancho} total={null} />
        <b className="tb-tarj-valor">{f.barra.valor}</b>
        <Barra ancho={f.otra.ancho} total={null} otra />
        <b className="tb-tarj-valor is-otra">{f.otra.valor}</b>
        {f.motivo ? <span className="tb-tarj-motivo">{f.motivo}</span> : null}
      </div>
    );
  }
  return (
    <div className={clase} role="listitem">
      {nombre}
      <Barra ancho={f.barra.ancho} total={f.total} />
      <b className="tb-tarj-valor">{f.barra.valor}</b>
      <span className="tb-tarj-dif">{f.diferencia}</span>
      <span className="tb-tarj-lugar-marca">{f.marca ? <Marca m={f.marca} /> : null}</span>
      {f.motivo ? <span className="tb-tarj-motivo">{f.motivo}</span> : null}
    </div>
  );
}

function LineaDeNota({ piezas }: { piezas: PiezaDeNota[] }) {
  return (
    <p>
      {piezas.map((p, i) =>
        p.tipo === "texto" ? (
          <span key={i}>{p.texto}</span>
        ) : (
          <span key={i} className="tb-tarj-clave">
            {p.marcas.map((m, j) => (
              <Marca key={j} m={m} decorativa />
            ))}{" "}
          </span>
        ),
      )}
    </p>
  );
}

export function TarjetaDeDiferencias({ tarjeta, carga, fichas, opcion, alto, enFoco = false, alFicha, alCerrar, alNoCabe }: TarjetaDeDiferenciasProps) {
  const id = useId();
  const caja = useRef<HTMLElement | null>(null);
  // El grupo se nombra como lo nombra su ficha, antes y después de que lleguen las cifras.
  const nombreDe = (por: string) => fichas.grupos.find((g) => g.por === por)?.texto ?? null;
  const vista = tarjeta ? vistaDeLaTarjeta(tarjeta, nombreDe) : null;
  const conElTotal = fichas.elegida === POR_EL_TOTAL;
  const nombreDelGrupo = nombreDe(fichas.elegida);
  const otraEtiqueta = fichas.otra ? (fichas.otras.find((o) => o.codigo === fichas.otra)?.etiqueta ?? null) : null;
  // Mientras llegan las cifras de otro grupo, el encabezado ya dice el pedido; con ellas, el del motor.
  const lista = carga.estado === "listo" && vista !== null;
  const ceja = lista ? vista.ceja : cejaDeLaTarjeta(conElTotal, nombreDelGrupo);
  const titulo = lista ? vista.titulo : tituloConOtra(opcion.etiqueta, otraEtiqueta);
  const firma = JSON.stringify([carga.estado, vista, fichas, alto]);

  const avisoNoCabe = useRef(alNoCabe);
  avisoNoCabe.current = alNoCabe;
  // La letra más grande con que entra en el alto de la zona: se vuelve a buscar con cada contenido.
  const compacta = useCompacta(caja, enFoco && alFicha !== undefined);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    if (!enFoco) {
      el.style.removeProperty("--tarj-cuerpo");
      letraQueCabe(el, alto);
      avisoNoCabe.current?.(el.hasAttribute("data-no-cabe"));
      return;
    }
    conNota(el, true);
    const r = letraEnFoco(escalaDe(el), {
      lectura: enLectura(el),
      cabe: () => el.scrollHeight <= el.clientHeight + 1 && !sePasaDeAlto(el) && !sePasaDeAncho(el),
      poner: (letra, cuerpo) => {
        el.style.setProperty("--tarj-letra", String(letra));
        el.style.setProperty("--tarj-cuerpo", String(cuerpo));
      },
      soltarNota: () => conNota(el, false),
    });
    el.toggleAttribute("data-no-cabe", !r.cabe);
    avisoNoCabe.current?.(!r.cabe);
  }, [firma, alto, enFoco, compacta]);

  const fichaDe = (por: string, texto: string, causa: string | null) => {
    const pulsada = fichas.elegida === por;
    if (!alFicha) {
      return (
        <span key={por} className="tb-tarj-ficha" data-pulsada={pulsada ? "" : undefined}>
          {texto}
        </span>
      );
    }
    return (
      <button
        key={por}
        type="button"
        className="tb-tarj-ficha"
        aria-pressed={pulsada}
        disabled={causa !== null && !pulsada}
        title={causa ?? undefined}
        onClick={() => {
          // Cambiar de grupo conserva la otra respuesta; con el total no hay otra que poner al lado.
          if (!pulsada) alFicha(por, por === POR_EL_TOTAL ? null : fichas.otra);
        }}
      >
        {texto}
      </button>
    );
  };

  const cuerpo = (() => {
    if (carga.estado === "error") return <p className="tb-tarj-vacio is-error">{carga.causa}</p>;
    if (carga.estado === "no_publicada") return <p className="tb-tarj-vacio">{carga.causa === "filtro" ? AVISO_SIN_ESTE_FILTRO.detalle : SIN_PUBLICAR}</p>;
    if (!vista) return <p className="tb-tarj-vacio">Calculando</p>;
    if (vista.sinCifras !== null) return <p className="tb-tarj-vacio">{vista.sinCifras}</p>;
    return (
      <>
        {vista.leyenda ? (
          <div className="tb-tarj-ley" aria-hidden="true">
            <span>
              <i />
              {vista.leyenda.a}
            </span>
            <span className="is-otra">
              <i />
              {vista.leyenda.b}
            </span>
          </div>
        ) : null}
        {vista.columnas ? (
          <div className="tb-tarj-cols" aria-hidden="true">
            <span>{FRENTE_AL_RESTO}</span>
          </div>
        ) : null}
        <div role="list" className="tb-tarj-filas">
          <Fila f={vista.total} />
          {vista.secciones.map((s) => (
            <div key={s.clave} role="presentation" className="tb-tarj-seccion">
              {s.titulo ? <p className="tb-tarj-sub">{s.titulo}</p> : null}
              {s.filas.map((f) => (
                <Fila key={f.clave} f={f} />
              ))}
            </div>
          ))}
        </div>
      </>
    );
  })();

  return (
    <article
      ref={caja}
      className={`tb-tarj${enFoco ? " is-foco" : ""}`}
      role="region"
      aria-labelledby={`${id}-ceja ${id}-titulo`}
      aria-busy={carga.estado === "cargando" || undefined}
      data-modo={vista?.modo ?? (conElTotal ? "total" : fichas.otra ? "otra" : "por")}
      data-carga={carga.estado}
      style={{ "--tarj-alto": `${alto}px` } as CSSProperties}
    >
      {carga.estado === "cargando" ? <span className="tb-esc-espera" aria-hidden="true" /> : null}
      <header className="tb-tarj-cab">
        <div className="tb-tarj-ceja-linea">
          <span className="tb-tarj-ceja" id={`${id}-ceja`}>
            {ceja}
          </span>
          {alCerrar ? (
            <button type="button" className="tb-tarj-cerrar" aria-label={CERRAR_LA_TARJETA} title={`${CERRAR_LA_TARJETA} (Esc)`} onClick={alCerrar}>
              <X aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <h3 className="tb-tarj-titulo" id={`${id}-titulo`}>
          {titulo}
        </h3>
        {opcion.pregunta ? <p className="tb-tarj-pregunta">{opcion.pregunta}</p> : null}
      </header>
      <div className={`tb-tarj-controles${compacta ? " is-compacta" : ""}`}>
        {compacta && alFicha ? (
          <span className="tb-tarj-sel">
            <select aria-label="Comparar por" value={fichas.elegida} onChange={(e) => alFicha(e.target.value, e.target.value === POR_EL_TOTAL ? null : fichas.otra)}>
              <option value={POR_EL_TOTAL}>Con el total</option>
              {fichas.grupos.map((g) => (
                <option key={g.por} value={g.por} disabled={g.causa !== null && g.por !== fichas.elegida}>
                  {g.texto}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        ) : (
          <div className="tb-tarj-fichas" role="group" aria-label="Comparar por">
            {fichaDe(POR_EL_TOTAL, "Con el total", null)}
            {fichas.grupos.map((g) => fichaDe(g.por, g.texto, g.causa))}
          </div>
        )}
        {compacta && alFicha && !conElTotal && fichas.otras.length ? (
          <span className="tb-tarj-sel">
            <select aria-label={CON_OTRA_RESPUESTA} value={fichas.otra ?? ""} onChange={(e) => alFicha(fichas.elegida, e.target.value || null)}>
              <option value="">Otra respuesta</option>
              {fichas.otras.map((o) => (
                <option key={o.codigo} value={o.codigo}>
                  {o.etiqueta}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        ) : null}
        {!compacta && !conElTotal && fichas.otras.length ? (
          alFicha ? (
            <label className="tb-tarj-otra">
              <span>{CON_OTRA_RESPUESTA}</span>
              <span className="tb-tarj-sel">
                <select value={fichas.otra ?? ""} onChange={(e) => alFicha(fichas.elegida, e.target.value || null)}>
                  <option value="">Ninguna</option>
                  {fichas.otras.map((o) => (
                    <option key={o.codigo} value={o.codigo}>
                      {o.etiqueta}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden="true" />
              </span>
            </label>
          ) : otraEtiqueta ? (
            <p className="tb-tarj-otra">
              <span>{CON_OTRA_RESPUESTA}</span>
              <b>{otraEtiqueta}</b>
            </p>
          ) : null
        ) : null}
      </div>
      <div className="tb-tarj-cuerpo" aria-live="polite">
        {cuerpo}
      </div>
      {vista && (carga.estado === "listo" || carga.estado === "cargando") && vista.nota.length ? (
        <div className="tb-tarj-nota">
          {vista.nota.map((l, i) => (
            <LineaDeNota key={i} piezas={l} />
          ))}
        </div>
      ) : null}
    </article>
  );
}
