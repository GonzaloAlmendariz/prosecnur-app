import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import type { ProjectOverview } from "../../api/client";
import { PulsoButton } from "../../components/PulsoButton";
import { toast } from "../../components/toasterStore";
import { homeModuleVars } from "../../lib/modules";
import { almacenDelEquipo } from "./desdeUltimaApertura";
import { guardarPospuestos, leerPospuestos, MAX_PENDIENTES, pendientesDelEstudio, separarPospuestos, type ModuloDelInicio, type Pospuestos } from "./modeloPendientes";
import "./pendientes.css";

export function PendientesDelEstudio({ modulos, overview, proyecto }: { modulos: readonly ModuloDelInicio[]; overview: ProjectOverview; proyecto: string }) {
  const navigate = useNavigate();
  const [guardado, setGuardado] = useState<{ proyecto: string; pospuestos: Pospuestos }>(() => ({ proyecto, pospuestos: leerPospuestos(proyecto, almacenDelEquipo()) }));
  const pospuestos = guardado.proyecto === proyecto ? guardado.pospuestos : leerPospuestos(proyecto, almacenDelEquipo());
  const { visibles, ocultos } = separarPospuestos(pendientesDelEstudio(modulos, overview), pospuestos);
  if (!visibles.length && !ocultos.length) return null;

  const poner = (siguiente: Pospuestos) => {
    guardarPospuestos(proyecto, siguiente, almacenDelEquipo());
    setGuardado({ proyecto, pospuestos: siguiente });
  };

  return (
    <section className="home-pend" aria-labelledby="home-pend-titulo">
      <header className="home-pend__cab">
        <h2 id="home-pend-titulo">Pendientes</h2>
        {ocultos.length ? (
          <button type="button" className="home-pend__quieto" onClick={() => poner({})}>
            Mostrar {ocultos.length} {ocultos.length === 1 ? "pospuesto" : "pospuestos"}
          </button>
        ) : null}
      </header>
      {visibles.length ? (
        <ul>
          {visibles.slice(0, MAX_PENDIENTES).map((p, i) => {
            const modulo = modulos.find((m) => m.module.slug === p.slug)!.module;
            const Icono = modulo.icon;
            return (
              <li key={p.clave} style={homeModuleVars(modulo) as CSSProperties}>
                <span className="home-pend__modulo"><Icono size={15} aria-hidden="true" />{modulo.cardTitle ?? modulo.shortLabel}</span>
                <span className="home-pend__motivo"><b>{p.motivo}</b>{p.base ? <> {p.base}</> : null}</span>
                <span className="home-pend__acciones">
                  <button
                    type="button"
                    className="home-pend__quieto"
                    title="Vuelve con el siguiente corte o si el dato cambia"
                    aria-label={`Posponer: ${p.motivo}`}
                    onClick={() => {
                      poner({ ...pospuestos, [p.clave]: p.marca });
                      toast.info("Pendiente pospuesto", { detalle: p.motivo, accion: { label: "Deshacer", onSelect: () => poner(pospuestos) } });
                    }}
                  >
                    Posponer
                  </button>
                  <PulsoButton size="sm" variant={i === 0 ? "primary" : "secondary"} onClick={() => navigate(p.accion.route)}>{p.accion.label}</PulsoButton>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

/** Los módulos que no corresponden a este estudio, en un renglón. */
export function ModulosQueNoAplican({ modulos, onQuitar }: { modulos: readonly ModuloDelInicio[]; onQuitar: (slug: string) => void }) {
  const navigate = useNavigate();
  return modulos.map(({ module, view }) => {
    const Icono = module.icon;
    return (
      <div key={module.slug} className="home-no-aplica" style={homeModuleVars(module) as CSSProperties} data-tarjeta-modulo={module.slug}>
        <Icono size={15} aria-hidden="true" />
        <span>{module.cardTitle ?? module.shortLabel} no aplica en este estudio.</span>
        <button type="button" onClick={() => navigate(view.action.route)}>Abrir</button>
        <button type="button" onClick={() => onQuitar(module.slug)}>Quitar del proyecto</button>
      </div>
    );
  });
}
