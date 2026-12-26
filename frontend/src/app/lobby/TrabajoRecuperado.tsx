import { useCallback, useEffect, useState } from "react";
import { bootApiCopiasRecuperadas, bootApiDescartarCopia, type CopiaRecuperada } from "../../api/bootClient";
import { areaDeMotivo, normalizarMotivosSinGuardar } from "../../features/project/modeloMotivosSinGuardar";
import type { ProyectoAbierto } from "../../features/project/types";
import { fechaConHora } from "../../lib/formatoFecha";
import "./trabajo-recuperado.css";

const normalizar = (ruta: string) => ruta.replace(/\\/g, "/").toLowerCase();

/** Las áreas con cambios de la copia, sin repetir: "Monitoreo, Codificación". */
export function areasDeLaCopia(motivos: unknown): string {
  const areas = [...new Set(normalizarMotivosSinGuardar(motivos).map((m) => areaDeMotivo(m.motivo)))];
  // "Otro cambio" solo informa cuando no hay un área que nombrar.
  const conNombre = areas.filter((a) => a !== "Otro cambio");
  return (conNombre.length ? conNombre : areas).join(", ");
}

/**
 * Lo que un cierre inesperado dejó sin guardar. Solo aparece si el motor encontró una copia cuyo proceso ya no
 * existe. Abrir el archivo guardado no borra la copia: sigue aquí hasta que se descarta o se abre y se guarda.
 */
export function TrabajoRecuperado({
  abiertos,
  lleno,
  onAbrir,
}: {
  abiertos: ProyectoAbierto[];
  lleno: boolean;
  onAbrir: (path: string) => void;
}) {
  const [copias, setCopias] = useState<CopiaRecuperada[]>([]);
  const [porDescartar, setPorDescartar] = useState<string | null>(null);
  const [error, setError] = useState("");

  const leer = useCallback(() => {
    // Sin respuesta no hay nada que ofrecer: el lobby ya avisa si su motor no responde.
    void bootApiCopiasRecuperadas().then(setCopias).catch(() => undefined);
  }, []);

  // Cambia al abrir un proyecto, y también cuando el motor de uno se detiene y deja su copia.
  const firma = abiertos.map((p) => `${p.path}:${p.estado}`).join("\n");
  useEffect(() => { leer(); }, [firma, leer]);

  if (!copias.length) return null;
  const rutasAbiertas = new Set(abiertos.filter((p) => p.estado !== "error").map((p) => normalizar(p.path)));

  return (
    <section className="lobby-bloque" aria-labelledby="lobby-recuperado-titulo">
      {copias.map((copia, i) => {
        const abierto = rutasAbiertas.has(normalizar(copia.ruta));
        const confirmando = porDescartar === copia.id;
        return (
          <article className="lobby-rec" key={copia.id}>
            <header>
              <h2 id={i === 0 ? "lobby-recuperado-titulo" : undefined}>Trabajo recuperado</h2>
              {confirmando ? null : (
                <button type="button" className="lobby-boton-texto is-suave" onClick={() => setPorDescartar(copia.id)}>Descartar</button>
              )}
            </header>
            <p><b>{copia.nombre}</b></p>
            <p>La app se cerró con cambios que no estaban en el archivo.</p>
            <div className="lobby-rec-versiones">
              <div className="is-cabecera" aria-hidden="true"><span>Versión</span><span>Hora</span><span>Cambios</span></div>
              <div data-version="copia">
                <b>Copia recuperada</b>
                <span>{fechaConHora(copia.hora_copia)}</span>
                <span>{areasDeLaCopia(copia.motivos)}</span>
              </div>
              <div data-version="archivo">
                <b>Archivo guardado</b>
                <span>{copia.archivo_existe ? fechaConHora(copia.hora_archivo) : ""}</span>
                <span>{copia.archivo_existe ? "Último guardado" : "El archivo ya no está en su carpeta"}</span>
              </div>
            </div>
            {confirmando ? (
              <div className="lobby-rec-pie">
                <span>La copia se borra de este equipo.</span>
                <span className="lobby-rec-botones">
                  <button type="button" className="lobby-rec-boton" onClick={() => setPorDescartar(null)}>Conservar</button>
                  <button
                    type="button"
                    className="lobby-rec-boton is-peligro"
                    onClick={() => {
                      void bootApiDescartarCopia(copia.id)
                        .then(() => { setPorDescartar(null); setError(""); leer(); })
                        .catch((e: unknown) => setError(e instanceof Error ? e.message.replace(/^\[\w+\]\s*/, "") : String(e)));
                    }}
                  >
                    Descartar la copia
                  </button>
                </span>
              </div>
            ) : (
              <div className="lobby-rec-pie">
                <span>{abierto ? "Cierra el proyecto para abrir su copia." : "El archivo no se modifica hasta guardar."}</span>
                <span className="lobby-rec-botones">
                  {copia.archivo_existe && !abierto ? (
                    <button type="button" className="lobby-rec-boton" disabled={lleno} onClick={() => onAbrir(copia.ruta)}>
                      Abrir el archivo guardado
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="lobby-rec-boton is-principal"
                    disabled={lleno || abierto}
                    onClick={() => onAbrir(copia.ruta_copia)}
                  >
                    Abrir la copia recuperada
                  </button>
                </span>
              </div>
            )}
            {error && confirmando ? <p className="lobby-error" role="alert">{error}</p> : null}
          </article>
        );
      })}
    </section>
  );
}
