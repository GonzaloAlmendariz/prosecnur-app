import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { Check, FolderOpen, Pencil, Plus, Settings2 } from "lucide-react";
import type { BootManifestPeekItem } from "../../api/bootClient";
import type { ProyectoAbierto, RecentProject } from "../../features/project/types";
import { nombreDeAtajo } from "../../lib/teclado";
import { IsotipoCarga } from "../marca/IsotipoCarga";
import { useAhora } from "../WarmupReloj";
import { FilaReciente } from "./FilaReciente";
import { lecturaDeProyecto, proyectoDesplegado, textoEspera } from "./lecturaProyecto";
import { TarjetaProyectoAbierto } from "./TarjetaProyectoAbierto";

// Configuración se carga diferida (trae theme.css), igual que en el selector de un proyecto.
const ChooserSettings = lazy(() => import("../../features/home/ChooserSettings"));

function normalizarRuta(ruta: string) {
  return ruta.replace(/\\/g, "/").toLowerCase();
}

/**
 * La columna derecha del lobby (ADR 0154): cabecera con la marca y Ajustes, "Proyectos" con abrir y crear,
 * los proyectos abiertos con su estado y los recientes. Un solo dueño de scroll: el cuerpo.
 */
export function SelectorProyectos({
  version,
  abiertos,
  tope,
  recientes,
  peeks,
  error,
  recuperado,
  enfocado,
  onAbrir,
  onCrear,
  onAbrirReciente,
  onQuitarReciente,
  onEntrar,
  onGuardar,
  onCerrar,
}: {
  version: string;
  abiertos: ProyectoAbierto[];
  tope: number;
  recientes: RecentProject[];
  peeks: Record<string, BootManifestPeekItem>;
  error: string;
  /** Copias que dejó un cierre inesperado; nada si no hay. */
  recuperado?: ReactNode;
  enfocado: string | null;
  onAbrir: () => void;
  onCrear: () => void;
  onAbrirReciente: (path: string) => void;
  onQuitarReciente: (path: string) => void;
  onEntrar: (id: string) => void;
  onGuardar?: (id: string) => void;
  onCerrar: (id: string) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [ajustesAbiertos, setAjustesAbiertos] = useState(false);
  const [ajustesMontados, setAjustesMontados] = useState(false);
  const lleno = abiertos.length >= tope;
  const desplegado = proyectoDesplegado(abiertos);
  const corriendo = abiertos.some((p) => p.estado === "abriendo" || p.estado === "preparando");
  const ahora = useAhora(corriendo);
  const espera = textoEspera(abiertos);
  const rutasAbiertas = new Set(abiertos.map((p) => normalizarRuta(p.path)));
  // El color de un proyecto abierto es el vigente (la Ficha pudo cambiarlo); el del manifest, el del último guardado.
  const colorAbierto = new Map(abiertos.map((p) => [normalizarRuta(p.path), p.color]));
  // Igual con el nombre: el abierto ya trae el declarado en la Ficha, y la fila no debe llamarlo distinto.
  const nombreAbierto = new Map(abiertos.map((p) => [normalizarRuta(p.path), p.nombre]));

  useEffect(() => {
    if (!recientes.length && editando) setEditando(false);
  }, [recientes.length, editando]);

  useEffect(() => {
    if (!enfocado) return;
    const id = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(enfocado) : enfocado;
    const tarjeta = document.querySelector(`[data-proyecto-id="${id}"]`);
    tarjeta?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [enfocado]);

  return (
    <section className="lobby-selector" aria-labelledby="lobby-titulo">
      <header className="lobby-sel-cab">
        <span className="lobby-marca">
          <IsotipoCarga modo="firma" fondo="var(--pulso-primary)" />
          <b>Prosecnur</b>
          {version ? <small>{version}</small> : null}
        </span>
        <button
          type="button"
          className="lobby-boton-texto"
          onClick={() => {
            setAjustesMontados(true);
            setAjustesAbiertos(true);
          }}
        >
          <Settings2 size={16} aria-hidden="true" />
          Ajustes
        </button>
      </header>

      <div className="lobby-sel-cuerpo" data-qa-geometry-capacity="owned">
        <div className="lobby-sel-titulo">
          <h1 id="lobby-titulo">Proyectos</h1>
          <div className="lobby-acciones" data-qa-geometry-group="lobby-acciones" data-qa-geometry-contract="equal">
            <button type="button" className="lobby-accion is-primaria" onClick={onAbrir} disabled={lleno}>
              <FolderOpen size={18} aria-hidden="true" />
              Abrir proyecto
              <kbd>{nombreDeAtajo("O")}</kbd>
            </button>
            <button type="button" className="lobby-accion" onClick={onCrear} disabled={lleno}>
              <Plus size={18} aria-hidden="true" />
              Crear proyecto
              <kbd>{nombreDeAtajo("N")}</kbd>
            </button>
          </div>
          {lleno ? <p className="lobby-aviso-tope">Hay {tope} proyectos abiertos. Cierra uno para abrir otro.</p> : null}
          {error ? <p className="lobby-error" role="alert">{error}</p> : null}
        </div>

        {recuperado}

        {abiertos.length ? (
          <section className="lobby-bloque" aria-labelledby="lobby-abiertos-titulo">
            <div className="lobby-bloque-cab">
              <h2 id="lobby-abiertos-titulo">Abiertos <span>{abiertos.length}</span></h2>
            </div>
            <div className="lobby-abiertos" data-qa-geometry-group="lobby-abiertos" data-qa-geometry-contract="intrinsic">
              {abiertos.map((p) => (
                <TarjetaProyectoAbierto
                  key={p.id}
                  proyecto={p}
                  lectura={lecturaDeProyecto(p, ahora)}
                  desplegada={desplegado?.id === p.id}
                  textoEspera={espera}
                  onEntrar={() => onEntrar(p.id)}
                  onGuardar={onGuardar ? () => onGuardar(p.id) : undefined}
                  onCerrar={() => onCerrar(p.id)}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="lobby-bloque" aria-labelledby="lobby-recientes-titulo">
          <div className="lobby-bloque-cab">
            <h2 id="lobby-recientes-titulo">
              Recientes{recientes.length ? <span>{recientes.length}</span> : null}
            </h2>
            {recientes.length ? (
              <button type="button" className="lobby-boton-texto is-suave" onClick={() => setEditando((v) => !v)} aria-pressed={editando}>
                {editando ? <Check size={13} aria-hidden="true" /> : <Pencil size={13} aria-hidden="true" />}
                {editando ? "Listo" : "Editar"}
              </button>
            ) : null}
          </div>
          {recientes.length ? (
            <div
              className="lobby-recientes"
              role="list"
              aria-label="Proyectos recientes"
              data-qa-geometry-group="lobby-recientes"
              data-qa-geometry-contract="equal"
            >
              {recientes.map((r) => {
                const abierto = rutasAbiertas.has(normalizarRuta(r.path));
                return (
                  <FilaReciente
                    key={r.path}
                    path={r.path}
                    nombreGuardado={r.name}
                    nombreVigente={nombreAbierto.get(normalizarRuta(r.path)) ?? null}
                    openedAt={r.opened_at}
                    peek={peeks[r.path]}
                    color={colorAbierto.get(normalizarRuta(r.path)) ?? peeks[r.path]?.project_color ?? null}
                    abierto={abierto}
                    desactivada={lleno && !abierto}
                    editando={editando}
                    onAbrir={() => onAbrirReciente(r.path)}
                    onQuitar={() => onQuitarReciente(r.path)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="lobby-vacio">
              <b>Sin proyectos recientes</b>
              Los proyectos que abras o crees aparecerán aquí.
            </div>
          )}
        </section>
      </div>

      {ajustesMontados ? (
        <Suspense fallback={null}>
          <ChooserSettings open={ajustesAbiertos} onClose={() => setAjustesAbiertos(false)} />
        </Suspense>
      ) : null}
    </section>
  );
}
