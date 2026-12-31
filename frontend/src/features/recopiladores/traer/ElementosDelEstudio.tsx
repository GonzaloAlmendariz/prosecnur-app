// Lo que el otro estudio ofrece, por tipo de campaña: qué es, a qué campaña va y qué reemplaza.

import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import type { OfertaDeEstudio, PiezaImportable } from "../../../api/materialTraer";
import { destinoPropuesto, elegirGrupo, gruposDeLaOferta, motivoDelGrupo, quitarGrupo, sePuedeCopiar, type Eleccion } from "./modeloTraer";

type Props = { oferta: OfertaDeEstudio; eleccion: Eleccion; ocupado: boolean; onCambiar: (e: Eleccion) => void };

const CON_CONTENIDO_DE_PARTIDA: readonly string[] = ["guion", "status", "libro", "codigos", "formatos", "ficha"];

/** Lo que pasa en el destino elegido, o por qué no se puede. */
function consecuencia(p: PiezaImportable, destino: string | undefined): string {
  if (!p.destinos.length) return p.motivo;
  if (!sePuedeCopiar(p)) return "Este estudio ya lo tiene igual";
  const d = p.destinos.find((x) => x.id === destino) ?? destinoPropuesto(p);
  if (!d) return "";
  if (p.pieza === "correo") {
    const enlaces = p.enlaces ? `. ${p.enlaces === 1 ? "Tiene 1 enlace escrito" : `Tiene ${p.enlaces} enlaces escritos`} por revisar` : "";
    return `${d.nueva ? "Crea una campaña" : `Reemplaza el texto y los asuntos de "${d.name}"; las fechas se conservan`}${enlaces}`;
  }
  if (p.pieza === "secciones" || p.pieza === "logos") return "Se suman a los de este estudio";
  if (d.actual) return `Reemplaza lo actual: ${d.actual.charAt(0).toLowerCase()}${d.actual.slice(1)}`;
  if (d.nueva) return "Crea la campaña";
  // Lo que la campaña trae sin que nadie lo haya editado también cambia a la vista.
  return CON_CONTENIDO_DE_PARTIDA.includes(p.pieza) ? "Reemplaza el contenido de partida" : "";
}

/** "Guion de llamada, estados del barrido, textos para el operador", cada uno una vez; los correos, con su nombre propio. */
const nombresDe = (piezas: readonly PiezaImportable[]) => [...new Set(piezas.map((p) => (p.pieza === "correo" && p.campana ? p.campana : p.titulo)))]
  .map((nombre, i) => (i && piezas[0].pieza !== "correo" ? nombre.charAt(0).toLowerCase() + nombre.slice(1) : nombre))
  .join(", ");

function ElegirTodos({ piezas, grupo, eleccion, ocupado, onCambiar }: Pick<Props, "eleccion" | "ocupado" | "onCambiar"> & { piezas: readonly PiezaImportable[]; grupo: string }) {
  const todos = elegirGrupo(piezas, eleccion);
  const completo = Object.keys(todos).length === Object.keys(eleccion).length;
  if (completo && !piezas.some((p) => eleccion[p.id])) return null;
  return (
    <PulsoButton variant="ghost" size="sm" disabled={ocupado} aria-label={`${completo ? "Quitar" : "Elegir"} todos, ${grupo}`} onClick={() => onCambiar(completo ? quitarGrupo(piezas, eleccion) : todos)}>
      {completo ? "Quitar todos" : "Elegir todos"}
    </PulsoButton>
  );
}

export function ElementosDelEstudio({ oferta, eleccion, ocupado, onCambiar }: Props) {
  const alternar = (p: PiezaImportable) => {
    const { [p.id]: marcada, ...resto } = eleccion;
    onCambiar(marcada ? resto : { ...eleccion, [p.id]: destinoPropuesto(p)?.id ?? "" });
  };
  return (
    <>
      {gruposDeLaOferta(oferta).map((g) => (motivoDelGrupo(g.piezas) ? (
        <section key={g.titulo} className="rec-traer-grupo" aria-label={g.titulo}>
          <h3>{g.titulo}</h3>
          <p className="rec-traer-nota">{nombresDe(g.piezas)}. {motivoDelGrupo(g.piezas).replace(/\.?$/, ".")}</p>
        </section>
      ) : (
        <section key={g.titulo} className="rec-traer-grupo" aria-label={g.titulo}>
          <div className="rec-traer-cabeza">
            <h3>{g.titulo}</h3>
            {g.piezas.filter(sePuedeCopiar).length > 2 ? <ElegirTodos piezas={g.piezas} grupo={g.titulo} eleccion={eleccion} ocupado={ocupado} onCambiar={onCambiar} /> : null}
          </div>
          <ul>
            {g.piezas.map((p) => {
              const libre = sePuedeCopiar(p);
              const destino = eleccion[p.id];
              const nombre = p.pieza === "correo" ? p.campana || p.titulo : p.titulo;
              const varias = g.piezas.some((q) => q.id !== p.id && q.pieza === p.pieza);
              const nota = consecuencia(p, destino);
              return (
                <li key={p.id} className={`rec-traer-elemento${libre ? "" : " is-apagado"}`}>
                  <PulsoSwitch size="sm" ariaLabel={`Importar ${nombre}`} checked={Boolean(destino)} disabled={!libre || ocupado} onCheckedChange={() => alternar(p)} />
                  <div className="rec-traer-texto">
                    <span><b>{nombre}</b><small>{[p.pieza !== "correo" && varias ? p.campana : "", p.resumen].filter(Boolean).join(", ")}</small></span>
                    {nota ? <small className={libre && (p.destinos.find((d) => d.id === destino) ?? destinoPropuesto(p))?.actual ? "is-reemplaza" : undefined}>{nota}</small> : null}
                    {p.detalle.length ? (
                      <details>
                        <summary>Contenido</summary>
                        <ul>{p.detalle.map((t, i) => <li key={i}>{t}</li>)}</ul>
                      </details>
                    ) : null}
                  </div>
                  {libre && p.destinos.length > 1 ? (
                    <PulsoSelect
                      size="sm"
                      className="rec-traer-destino"
                      ariaLabel={`Campaña de destino de ${nombre}`}
                      value={destino ?? destinoPropuesto(p)?.id}
                      onValueChange={(v) => onCambiar({ ...eleccion, [p.id]: v })}
                      disabled={ocupado}
                      options={p.destinos.map((d) => ({ value: d.id, label: d.name, disabled: d.igual }))}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      )))}
    </>
  );
}
