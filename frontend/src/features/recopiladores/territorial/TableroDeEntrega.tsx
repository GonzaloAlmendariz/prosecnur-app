// Territorial › Entrega, vista faro (2 nov 2026): cifras de la entrega, el reparto
// por distrito con cada UMP teñida del encuestador que la lleva, y el equipo con
// su carga. Modelo puro en `modeloTablero.ts`. Cada bloque es un `Panel` del kit y las
// cifras y barras son `CifrasEnTarjeta` y `BarraDeAvance` (components/).
//
// Contrato de Superficie: C1 `material-campo/territorial/entrega/tablero`; cada
// bloque es una tarjeta con cabecera propia (C3) y las listas van completas, sin
// «…y N más» (Sistema Pabellón).

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { MapPinned, UsersRound } from "../../../vendor/lucide-react";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { BarraDeAvance } from "../../../components/BarraDeAvance";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { Panel } from "../../../components/Panel";
import type { DistritoDelTablero, PersonaDelEquipo, TableroDeEntrega as Tablero } from "./modeloTablero";
import "./tableroEntrega.css";

const miles = (n: number) => n.toLocaleString("es-PE");

function Distrito({ d, elegido, hrefDeUmp }: { d: DistritoDelTablero; elegido: string | null; hrefDeUmp?: (id: string) => string }) {
  const nombre = nombreDistrito(d.distrito);
  const deElegido = elegido ? d.umps.filter((u) => u.codigo === elegido).length : 0;
  return (
    <article className="rec-tab-distrito" data-atenuado={elegido && !deElegido ? "" : undefined}>
      <header>
        <h4>{nombre}</h4>
        <span className="rec-tab-distrito-cuenta">
          {elegido ? `${miles(deElegido)} de ${miles(d.total)} suyas` : `${miles(d.asignadas)} de ${miles(d.total)}`}
        </span>
      </header>
      <BarraDeAvance valor={d.asignadas} total={d.total} etiqueta={`UMP con encuestador en ${nombre}`} />
      <ul className="rec-tab-umps">
        {d.umps.map((u) => {
          const rotulo = u.label.replace(/^UMP\s+/i, "");
          const titulo = u.encuestador ? `${u.label}: ${u.encuestador}` : `${u.label}: sin encuestador`;
          const clase = u.tono === null ? "rec-tab-ump" : `rec-tab-ump es-tono-${u.tono}`;
          const marca = elegido ? (u.codigo === elegido ? "si" : "no") : undefined;
          return (
            <li key={u.unitId}>
              {hrefDeUmp ? (
                <Link className={clase} to={hrefDeUmp(u.unitId)} title={titulo} aria-label={titulo} data-elegida={marca}>{rotulo}</Link>
              ) : (
                <span className={clase} title={titulo} data-elegida={marca}>{rotulo}</span>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}

function Persona({ p, maximo, elegida, onElegir }: { p: PersonaDelEquipo; maximo: number; elegida: boolean; onElegir: () => void }) {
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
          <BarraDeAvance valor={p.asignadas} total={Math.max(maximo, 1)} etiqueta={`UMP de ${p.nombre}`} />
        </span>
      </button>
    </li>
  );
}

type Props = {
  tablero: Tablero;
  /** Lleva a la UMP en Unidades, con su inspector abierto. */
  hrefDeUmp?: (id: string) => string;
};

export function TableroDeEntrega({ tablero, hrefDeUmp }: Props) {
  // Elegir a una persona resalta sus UMP en el reparto; volver a elegirla lo quita.
  const [elegido, setElegido] = useState<string | null>(null);
  const reparto = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // La cámara va a la primera UMP de la persona elegida (a 1024 px el equipo queda debajo del reparto).
    if (!elegido) return;
    const primera = reparto.current?.querySelector('[data-elegida="si"]');
    const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    primera?.scrollIntoView({ block: "nearest", behavior: reducido ? "auto" : "smooth" });
  }, [elegido]);
  const maximo = tablero.equipo.reduce((m, p) => Math.max(m, p.asignadas), 0);
  const distritos = tablero.distritos.length;
  const sinAsignar = tablero.total - tablero.asignadas;
  return (
    <div className="rec-tab" data-qa-geometry-group="material-campo/territorial/entrega/tablero" data-qa-geometry-contract="intrinsic">
      <CifrasEnTarjeta
        cifras={[
          { id: "umps", rotulo: "UMP titulares", valor: miles(tablero.total), nota: `en ${miles(distritos)} ${distritos === 1 ? "distrito" : "distritos"}` },
          { id: "equipo", rotulo: "Equipo", valor: miles(tablero.equipo.length), nota: "en la lista de Monitoreo" },
          {
            id: "asignadas", rotulo: "Asignadas", valor: miles(tablero.asignadas), de: tablero.total,
            avance: { valor: tablero.asignadas, total: tablero.total, etiqueta: "UMP con encuestador" },
          },
          {
            id: "sin", rotulo: "Sin encuestador", valor: miles(sinAsignar),
            nota: sinAsignar > 0 ? "por asignar antes de salir" : "todas tienen quien las haga",
            tono: sinAsignar > 0 ? "aviso" : "listo",
          },
        ]}
      />
      <div className="rec-tab-cuerpo">
        <Panel
          data-qa-geometry-member
          title={<><MapPinned size={16} aria-hidden /> Reparto por distrito</>}
          hint="Cada UMP lleva el color de su encuestador; en gris, las que aún no tienen. Una UMP abre su detalle en Unidades."
        >
          <div className="rec-tab-distritos" ref={reparto}>
            {tablero.distritos.map((d) => <Distrito key={d.distrito} d={d} elegido={elegido} hrefDeUmp={hrefDeUmp} />)}
          </div>
        </Panel>
        <Panel
          data-qa-geometry-member
          title={<><UsersRound size={16} aria-hidden /> Equipo</>}
          hint="UMP asignadas a cada persona. Elige a una para ver las suyas en el reparto."
        >
          {tablero.equipo.length ? (
            <ul className="rec-tab-equipo">
              {tablero.equipo.map((p) => (
                <Persona key={p.codigo} p={p} maximo={maximo} elegida={elegido === p.codigo} onElegir={() => setElegido((e) => (e === p.codigo ? null : p.codigo))} />
              ))}
            </ul>
          ) : (
            <p className="rec-terr-nota">Monitoreo todavía no publica la lista de encuestadores.</p>
          )}
        </Panel>
      </div>
    </div>
  );
}
