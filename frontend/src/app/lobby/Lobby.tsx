import { useCallback, useEffect, useRef, useState } from "react";
import type { BootManifestPeekItem } from "../../api/bootClient";
import type { ProyectosAbiertosApi, RecentProject, ResultadoAperturaProyecto } from "../../features/project/types";
import { EscaparateLobby } from "./EscaparateLobby";
import { SelectorProyectos } from "./SelectorProyectos";
import { TrabajoRecuperado } from "./TrabajoRecuperado";
import { useProyectosAbiertos } from "./useProyectosAbiertos";
import "../pantalla-de-carga.css";
import "./lobby.css";

/**
 * El lobby de proyectos (ADR 0154): el BootGate en Electron cuando existe `prosecnurApi.projects`. A la izquierda el
 * recorrido de los módulos; a la derecha el selector. Abrir, crear, entrar y cerrar pasan sólo por el IPC; el
 * proceso principal decide la cola de preparación, el tope y la entrada automática.
 */
export function Lobby({
  api,
  version,
  recientes,
  peeks,
  onRecientesCambian,
  onQuitarReciente,
  comando,
  errorArranque = "",
}: {
  api: ProyectosAbiertosApi;
  version: string;
  recientes: RecentProject[];
  peeks: Record<string, BootManifestPeekItem>;
  /** Main agrega a recientes al abrir: se vuelven a leer cuando cambia el juego de abiertos. */
  onRecientesCambian: () => void;
  onQuitarReciente: (path: string) => void;
  /** Comando del menú nativo que llega mientras el lobby está a la vista (`project:open`, `project:new`). */
  comando: { id: number; nombre: string } | null;
  /** Un fallo al conectar con el backend del lobby. */
  errorArranque?: string;
}) {
  const { lista } = useProyectosAbiertos(api);
  const [error, setError] = useState("");
  const [enfocado, setEnfocado] = useState<string | null>(null);
  const tope = Number.isFinite(api.tope) && api.tope > 0 ? api.tope : 3;

  const resolver = useCallback((resultado: ResultadoAperturaProyecto) => {
    if (resultado.ok) {
      setError("");
      // Un .pulso que ya estaba abierto devuelve su id: se enfoca su tarjeta.
      setEnfocado(resultado.id);
      return;
    }
    if (resultado.code === "E_CANCELADO") return;
    setError(resultado.message || "No se pudo abrir el proyecto.");
  }, []);

  const abrir = useCallback((path?: string) => {
    void api.open(path).then(resolver).catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, [api, resolver]);

  const crear = useCallback(() => {
    void api.create().then(resolver).catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, [api, resolver]);

  const ultimoComando = useRef(0);
  useEffect(() => {
    if (!comando || comando.id === ultimoComando.current) return;
    ultimoComando.current = comando.id;
    if (comando.nombre === "project:open") abrir();
    else if (comando.nombre === "project:new") crear();
  }, [abrir, comando, crear]);

  const firmaAbiertos = lista.map((p) => p.path).join("\n");
  useEffect(() => {
    if (firmaAbiertos) onRecientesCambian();
  }, [firmaAbiertos, onRecientesCambian]);

  const entrar = useCallback((id: string) => {
    void api.enter(id).catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, [api]);
  useEffect(() => window.prosecnurApi?.avisos?.alEntrar(entrar), [entrar]);

  return (
    <div className="lobby" data-boot-gate="sin-proyecto" data-lobby-abiertos={lista.length}>
      <EscaparateLobby />
      <SelectorProyectos
        version={version}
        abiertos={lista}
        tope={tope}
        recientes={recientes}
        peeks={peeks}
        error={error || errorArranque}
        recuperado={<TrabajoRecuperado abiertos={lista} lleno={lista.length >= tope} onAbrir={abrir} />}
        enfocado={enfocado}
        onAbrir={() => abrir()}
        onCrear={crear}
        onAbrirReciente={(path) => abrir(path)}
        onQuitarReciente={onQuitarReciente}
        onEntrar={entrar}
        onGuardar={api.save ? (id) => {
          void api.save?.(id)
            .then((r) => setError(r.ok ? "" : r.message ?? "No se pudo guardar el proyecto."))
            .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
        } : undefined}
        onCerrar={(id) => {
          void api.close(id).catch(() => undefined);
        }}
      />
    </div>
  );
}
