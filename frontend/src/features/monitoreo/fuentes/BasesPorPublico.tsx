import { Termino } from "../../../components/Termino";
import type { MonitoreoActorUnit } from "../../../api/monitoreo";
import { AlertTriangle, Check, ClipboardCheck, Layers3, ListChecks, Minus, PhoneCall } from "../../../vendor/lucide-react";
import type { LucideIcon } from "../../../vendor/lucide-react";

import { inicialesDeActor } from "./inicialesDeActor";
import { ROTULO_DEL_ESTADO, motivoDeNoPedir } from "./guionDeConexion";
import type { EstadoDelPublico, PapelDeFuente, PiezaConEstado } from "./guionDeConexion";
import { canalesDelPublico } from "./rosterDeActores";

const ICONO_DE_PAPEL_EN_TABLA: Record<PapelDeFuente, LucideIcon> = {
  universo: Layers3,
  barrido: PhoneCall,
  respuestas: ListChecks,
  supervision: ClipboardCheck,
  control: ClipboardCheck,
};

/** El ícono de cada estado: el visto solo donde la fuente ya entra. */
export function IconoDelEstado({ estado }: { estado: EstadoDelPublico }) {
  if (estado === "conectada") return <Check size={12} aria-hidden="true" />;
  if (estado === "falta") return <AlertTriangle size={12} aria-hidden="true" />;
  return <Minus size={12} aria-hidden="true" />;
}

/**
 * Qué base tiene cada público, en una tabla: una fila por público con sus canales (la razón de lo que se le
 * pide) y una columna por pieza. Reemplaza a los vistos sueltos sobre las tarjetas, que no decían de qué eran.
 */
export function BasesPorPublico({
  piezas,
  elenco,
  publicoElegido,
}: {
  piezas: readonly PiezaConEstado[];
  elenco: readonly MonitoreoActorUnit[];
  /** El público del formulario, que se marca en la tabla. */
  publicoElegido?: string;
}) {
  const columnas = piezas.filter((pieza) => pieza.porPublico.length);
  if (!columnas.length) return null;
  const publicos = columnas[0].porPublico.map((item) => item.publico);
  const elegido = (publicoElegido ?? "").trim().toLocaleLowerCase("es-PE");

  return (
    <section className="fuentes-conectar-bases" aria-labelledby="fuentes-conectar-bases-titulo">
      <h3 id="fuentes-conectar-bases-titulo">Bases por público</h3>
      <table>
        <thead>
          <tr>
            <th scope="col"><Termino>Público</Termino></th>
            <th scope="col">Canales</th>
            {columnas.map((pieza) => {
              const Icono = ICONO_DE_PAPEL_EN_TABLA[pieza.papel];
              return (
                <th key={pieza.papel} scope="col">
                  <span><Icono size={12} aria-hidden="true" /> {pieza.titulo.replace(/ del actor$| por actor$/u, "")}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {publicos.map((publico) => (
            <tr key={publico} className={publico.trim().toLocaleLowerCase("es-PE") === elegido ? "is-elegido" : undefined}>
              <th scope="row">
                <span className="fuentes-conectar-bases-publico">
                  <i aria-hidden="true">{inicialesDeActor(publico)}</i>
                  {publico}
                </span>
              </th>
              <td className="fuentes-conectar-bases-canales">
                {canalesDelPublico(elenco, publico).split(", ").map((canal, i) => <span key={i}>{canal}</span>)}
              </td>
              {columnas.map((pieza) => {
                const estado = pieza.porPublico.find((item) => item.publico === publico)?.estado ?? "no-se-pide";
                const motivo = estado === "no-se-pide" ? motivoDeNoPedir(pieza.papel) : "";
                return (
                  <td key={pieza.papel}>
                    <span className={`fuentes-conectar-estado is-${estado}`} title={motivo || undefined}>
                      <IconoDelEstado estado={estado} />
                      {ROTULO_DEL_ESTADO[estado]}
                    </span>
                    {motivo ? <small>{motivo}</small> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
