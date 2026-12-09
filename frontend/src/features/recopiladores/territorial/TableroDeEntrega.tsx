// Territorial › Entrega, vista faro (2 nov 2026): cifras de la entrega, el reparto
// por distrito con cada UMP teñida del encuestador que la lleva, y el equipo con
// su carga. Modelo puro en `modeloTablero.ts`. Cada bloque es un `Panel` del kit y las
// cifras y barras son `CifrasEnTarjeta` y `BarraDeAvance` (components/).
//
// Contrato de Superficie: C1 `material-campo/territorial/entrega/tablero`; cada
// bloque es una tarjeta con cabecera propia (C3) y las listas van completas, sin
// «…y N más» (Sistema Pabellón).

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";

import { ChevronRight, MapPinned, Search, UsersRound } from "../../../vendor/lucide-react";
import { PulsoInput } from "../../../components/PulsoInput";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { BarraDeAvance } from "../../../components/BarraDeAvance";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { Panel } from "../../../components/Panel";
import { ESTADOS_EN_CAMPO, type DistritoDelTablero, type PersonaDelEquipo, type TableroDeEntrega as Tablero } from "./modeloTablero";
import "./tableroEntrega.css";

const miles = (n: number) => n.toLocaleString("es-PE");

/** Cómo se nombra lo que se reparte: UMP por distrito (envío aleatorio) o fichas por sede o zona (cuotas). */
export type VocabularioDelTablero = {
  /** "UMP" o "fichas": lo que se asigna, en plural. */
  piezas: string;
  /** "UMP titulares" o "Fichas": el rótulo de la primera cifra. */
  rotuloTotal: string;
  /** "distrito"/"distritos" o "sede o zona"/"sedes o zonas". */
  grupo: [string, string];
  /** Prefijo que se quita del rótulo para el chip ("UMP 12" → "12"). */
  prefijo: RegExp;
  /** Dónde abre el detalle de una pieza. */
  destino: string;
};

const ROTULO_ESTADO = new Map<string, string>(ESTADOS_EN_CAMPO.map((e) => [e.id, e.rotulo]));

/**
 * Leyenda del estado que campo declaró en el Excel de asignación: una marca por estado y cuántas piezas lo tienen.
 * Sin estados declarados no se dibuja (el reparto solo dice quién lleva cada pieza).
 */
function EstadosEnCampo({ tablero, voc }: { tablero: Tablero; voc: VocabularioDelTablero }) {
  const presentes = ESTADOS_EN_CAMPO.filter((e) => (tablero.enCampo[e.id] ?? 0) > 0);
  if (!presentes.length) return null;
  const declaradas = presentes.reduce((n, e) => n + (tablero.enCampo[e.id] ?? 0), 0);
  return (
    <div className="rec-tab-estados" role="group" aria-label="Estado declarado por campo">
      <span className="rec-tab-estados-titulo">Estado declarado por campo, {miles(declaradas)} de {miles(tablero.total)} {voc.piezas}</span>
      <ul>
        {presentes.map((e) => (
          <li key={e.id}>
            <span className="rec-tab-ump es-muestra" data-en-campo={e.id} aria-hidden>12</span>
            {e.rotulo} <b>{miles(tablero.enCampo[e.id] ?? 0)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

const conMayuscula = (t: string) => `${t.charAt(0).toLocaleUpperCase("es-PE")}${t.slice(1)}`;

export const VOCABULARIO_UMP: VocabularioDelTablero = {
  piezas: "UMP", rotuloTotal: "UMP titulares", grupo: ["distrito", "distritos"], prefijo: /^UMP\s+/i, destino: "Una UMP abre su detalle en Origen de la muestra.",
};

export const VOCABULARIO_FICHAS: VocabularioDelTablero = {
  piezas: "fichas", rotuloTotal: "Fichas", grupo: ["sede o zona", "sedes o zonas"], prefijo: /^Ficha\s+/i, destino: "Una ficha abre su sede o zona en Zonas y cuotas.",
};

function Distrito({ d, elegido, hrefDeUmp, voc }: { d: DistritoDelTablero; elegido: string | null; hrefDeUmp?: (id: string) => string; voc: VocabularioDelTablero }) {
  // Los distritos del motor llegan en mayúsculas ("SAN JUAN DE LURIGANCHO"); un nombre ya escrito (una sede, "Sin sede
  // o zona declarada") se respeta tal cual.
  const nombre = nombreDeGrupo(d);
  const deElegido = elegido ? d.umps.filter((u) => u.codigo === elegido).length : 0;
  return (
    <article className="rec-tab-distrito" tabIndex={-1} data-distrito={d.distrito} data-atenuado={elegido && !deElegido ? "" : undefined}>
      <header>
        <h4>{nombre}</h4>
        <span className="rec-tab-distrito-cuenta">
          {elegido ? `${miles(deElegido)} de ${miles(d.total)} suyas` : `${miles(d.asignadas)} de ${miles(d.total)}`}
        </span>
      </header>
      <BarraDeAvance valor={d.asignadas} total={d.total} etiqueta={`${conMayuscula(voc.piezas)} con encuestador en ${nombre}`} />
      <ul className="rec-tab-umps">
        {d.umps.map((u) => {
          const rotulo = u.label.replace(voc.prefijo, "");
          const estado = u.enCampo ? ROTULO_ESTADO.get(u.enCampo) : null;
          const titulo = `${u.label}: ${u.encuestador ?? "sin encuestador"}${estado ? `, ${estado.toLocaleLowerCase("es-PE")}` : ""}`;
          const clase = u.tono === null ? "rec-tab-ump" : `rec-tab-ump es-tono-${u.tono}`;
          const marca = elegido ? (u.codigo === elegido ? "si" : "no") : undefined;
          return (
            <li key={u.unitId}>
              {hrefDeUmp ? (
                <Link className={clase} to={hrefDeUmp(u.unitId)} title={titulo} aria-label={titulo} data-elegida={marca} data-en-campo={u.enCampo ?? undefined}>{rotulo}</Link>
              ) : (
                <span className={clase} title={titulo} data-elegida={marca} data-en-campo={u.enCampo ?? undefined}>{rotulo}</span>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function Persona({ p, maximo, elegida, onElegir, voc }: { p: PersonaDelEquipo; maximo: number; elegida: boolean; onElegir: () => void; voc: VocabularioDelTablero }) {
  return (
    <li>
      <button type="button" className="rec-tab-persona" aria-pressed={elegida} onClick={onElegir} data-sin-carga={p.asignadas ? undefined : ""}>
        <span className={`rec-tab-avatar es-tono-${p.tono}`} aria-hidden>{p.iniciales}</span>
        <span className="rec-tab-persona-texto">
          <strong>{p.nombre}</strong>
          <small>{p.codigo}</small>
        </span>
        <span className="rec-tab-persona-carga">
          <b>{miles(p.asignadas)}</b>
          <BarraDeAvance valor={p.asignadas} total={Math.max(maximo, 1)} etiqueta={`${conMayuscula(voc.piezas)} de ${p.nombre}`} />
        </span>
      </button>
    </li>
  );
}

type Props = {
  tablero: Tablero;
  /** Lleva a la UMP en Unidades, con su inspector abierto (o a la sede o zona de la ficha, en cuotas). */
  hrefDeUmp?: (id: string) => string;
  vocabulario?: VocabularioDelTablero;
};

/** Desde cuántos grupos el reparto lleva búsqueda y tarjetas de alto propio (en columnas, como un muro). */
export const MUCHOS_GRUPOS = 12;

const sinTildes = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es-PE");

/** El nombre que se lee: los distritos del motor llegan en mayúsculas; un nombre ya escrito se respeta. */
function nombreDeGrupo(d: Pick<DistritoDelTablero, "distrito">): string {
  return d.distrito === d.distrito.toLocaleUpperCase("es-PE") ? nombreDistrito(d.distrito) : d.distrito;
}

/** Los grupos cuyo nombre contiene lo buscado, sin distinguir tildes ni mayúsculas. */
export function filtrarGrupos<T extends Pick<DistritoDelTablero, "distrito">>(grupos: readonly T[], busqueda: string): T[] {
  const q = sinTildes(busqueda.trim());
  return q ? grupos.filter((d) => sinTildes(nombreDeGrupo(d)).includes(q)) : [...grupos];
}

/** Columnas para que las filas queden parejas, hasta 4 por fila: 6 → 3 + 3, 5 → 3 + 2, 4 → 4, 8 → 4 + 4. */
export function columnasParejas(n: number): number {
  if (n <= 0) return 1;
  const filas = Math.ceil(n / 4);
  return Math.ceil(n / filas);
}

/** Lo que falta asignar, por distrito (o sede o zona), con la cuenta; sin pendientes lo dice con la base. */
function FaltanPorAsignar({ distritos, voc, irA }: { distritos: readonly DistritoDelTablero[]; voc: VocabularioDelTablero; irA: (distrito: string) => void }) {
  const pendientes = distritos.map((d) => ({ d, faltan: d.total - d.asignadas })).filter((x) => x.faltan > 0);
  const total = distritos.reduce((n, d) => n + d.total, 0);
  if (!total) return null;
  return (
    <section className="rec-tab-faltan" aria-label="Faltan por asignar">
      <h4>{pendientes.length ? "Faltan por asignar" : `Las ${miles(total)} ${voc.piezas} tienen encuestador`}</h4>
      {pendientes.length ? (
        <ul>
          {pendientes.map(({ d, faltan }) => {
            const nombre = nombreDeGrupo(d);
            return (
              <li key={d.distrito}>
                <button type="button" className="rec-tab-faltan-item" onClick={() => irA(d.distrito)}>
                  <b>{nombre}</b>
                  <span>{miles(faltan)} de {miles(d.total)} sin encuestador</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

export function TableroDeEntrega({ tablero, hrefDeUmp, vocabulario: voc = VOCABULARIO_UMP }: Props) {
  // Elegir a una persona resalta sus UMP en el reparto; volver a elegirla lo quita.
  const [elegido, setElegido] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const muchos = tablero.distritos.length > MUCHOS_GRUPOS;
  const mostrados = muchos ? filtrarGrupos(tablero.distritos, busqueda) : tablero.distritos;
  const reparto = useRef<HTMLDivElement>(null);
  const irADistrito = (distrito: string) => {
    // Si la búsqueda lo esconde, se limpia primero y se va a la tarjeta en el cuadro siguiente.
    if (busqueda && !mostrados.some((d) => d.distrito === distrito)) {
      setBusqueda("");
      requestAnimationFrame(() => irALaTarjeta(distrito));
      return;
    }
    irALaTarjeta(distrito);
  };
  const irALaTarjeta = (distrito: string) => {
    const tarjeta = [...(reparto.current?.querySelectorAll<HTMLElement>("[data-distrito]") ?? [])].find((el) => el.dataset.distrito === distrito);
    const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    tarjeta?.scrollIntoView({ block: "nearest", behavior: reducido ? "auto" : "smooth" });
    tarjeta?.focus({ preventScroll: true });
  };
  useEffect(() => {
    // La cámara va a la primera UMP de la persona elegida (a 1024 px el equipo queda debajo del reparto).
    if (!elegido) return;
    const primera = reparto.current?.querySelector('[data-elegida="si"]');
    const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    primera?.scrollIntoView({ block: "nearest", behavior: reducido ? "auto" : "smooth" });
  }, [elegido]);
  const maximo = tablero.equipo.reduce((m, p) => Math.max(m, p.asignadas), 0);
  const conCarga = tablero.equipo.filter((p) => p.asignadas > 0);
  const sinCarga = tablero.equipo.filter((p) => p.asignadas === 0);
  // Se pliega sólo si hay gente con carga y más de tres sin ella: con poca gente la lista entera se lee de un vistazo.
  const plegarSinCarga = conCarga.length > 0 && sinCarga.length > 3;
  const distritos = tablero.distritos.length;
  const sinAsignar = tablero.total - tablero.asignadas;
  return (
    <div className="rec-tab" data-qa-geometry-group="material-campo/territorial/entrega/tablero" data-qa-geometry-contract="intrinsic">
      <CifrasEnTarjeta
        cifras={[
          { id: "umps", rotulo: voc.rotuloTotal, valor: miles(tablero.total), nota: `en ${miles(distritos)} ${distritos === 1 ? voc.grupo[0] : voc.grupo[1]}` },
          { id: "equipo", rotulo: "Equipo", valor: miles(tablero.equipo.length), nota: "en la lista de Monitoreo" },
          {
            id: "asignadas", rotulo: "Asignadas", valor: miles(tablero.asignadas), de: tablero.total,
            avance: { valor: tablero.asignadas, total: tablero.total, etiqueta: `${conMayuscula(voc.piezas)} con encuestador` },
          },
          {
            id: "sin", rotulo: "Sin encuestador", valor: miles(sinAsignar),
            nota: sinAsignar > 0 ? "por asignar antes de salir" : "todas tienen quien las haga",
            tono: sinAsignar > 0 ? "aviso" : "listo",
          },
        ]}
        grupo="material-campo/territorial/entrega/cifras"
      />
      <div className="rec-tab-cuerpo">
        <Panel
          className="rec-tab-reparto"
          data-qa-geometry-member
          title={<><MapPinned size={16} aria-hidden /> Reparto por {voc.grupo[0]}</>}
          hint={`Cada ${voc.piezas === "UMP" ? "UMP" : "ficha"} lleva el color de su encuestador; en gris, las que aún no tienen.${Object.keys(tablero.enCampo).length ? " La marca de la esquina es el estado que declaró campo." : ""} ${voc.destino}`}
        >
          {muchos ? (
            <label className="rec-terr-buscar rec-tab-buscar">
              <Search size={14} aria-hidden />
              <PulsoInput type="search" aria-label={`Buscar ${voc.grupo[0]}`} placeholder={`Buscar ${voc.grupo[0]}`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
          ) : null}
          <div className="rec-tab-distritos" ref={reparto} data-muchos={muchos ? "" : undefined} data-qa-geometry-group="material-campo/territorial/entrega/distritos" data-qa-geometry-contract="intrinsic" style={{ "--rec-tab-columnas": String(columnasParejas(tablero.distritos.length)) } as CSSProperties}>
            {mostrados.map((d) => <Distrito key={d.distrito} d={d} elegido={elegido} hrefDeUmp={hrefDeUmp} voc={voc} />)}
          </div>
          {muchos && !mostrados.length ? <p className="rec-terr-nota" role="status">{`Ningún ${voc.grupo[0]} coincide con "${busqueda.trim()}".`}</p> : null}
          {/* El pie del reparto: lo que falta asignar por distrito, bajo las tarjetas. Cada uno lleva la cámara a su
              tarjeta. */}
          <EstadosEnCampo tablero={tablero} voc={voc} />
          <FaltanPorAsignar distritos={tablero.distritos} voc={voc} irA={irADistrito} />
        </Panel>
        <Panel
          className="rec-tab-equipo-panel"
          data-qa-geometry-member
          title={<><UsersRound size={16} aria-hidden /> Equipo</>}
          hint={`${conMayuscula(voc.piezas)} asignadas a cada persona. Elige a una para ver las suyas en el reparto.`}
        >
          {tablero.equipo.length ? (
            <div className="rec-tab-equipo-scroll">
              <ul className="rec-tab-equipo">
                {(plegarSinCarga ? conCarga : tablero.equipo).map((p) => (
                  <Persona key={p.codigo} p={p} maximo={maximo} voc={voc} elegida={elegido === p.codigo} onElegir={() => setElegido((e) => (e === p.codigo ? null : p.codigo))} />
                ))}
              </ul>
              {/* Quien no tiene carga no empuja el resto de la Entrega: va plegado, con su cuenta, y se puede abrir. */}
              {plegarSinCarga ? (
                <details className="rec-tab-sin-carga">
                  <summary><ChevronRight size={14} aria-hidden className="rec-tab-sin-carga-icono" />{miles(sinCarga.length)} {sinCarga.length === 1 ? "persona" : "personas"} sin {voc.piezas} todavía</summary>
                  <ul className="rec-tab-equipo">
                    {sinCarga.map((p) => (
                      <Persona key={p.codigo} p={p} maximo={maximo} voc={voc} elegida={elegido === p.codigo} onElegir={() => setElegido((e) => (e === p.codigo ? null : p.codigo))} />
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : (
            <p className="rec-terr-nota">Monitoreo todavía no publica la lista de encuestadores.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
