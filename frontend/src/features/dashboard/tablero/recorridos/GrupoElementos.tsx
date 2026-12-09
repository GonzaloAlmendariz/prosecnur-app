/**
 * Grupo Elementos del panel de la escena (prototipo aprobado, `armar.js`, `grupoElementos`): la lista de la capa
 * de presentación y, debajo, "Añadir" con un botón por tipo. Lo que no se puede añadir sale apagado con su causa:
 * la cifra destacada pide un gráfico con datos, la anotación un gráfico con opciones donde anclarse y la imagen un
 * logo del tablero; con doce elementos, el tope del motor, no entra ninguno más. En una escena de clase solo la de
 * imagen lleva un elemento: su imagen. Con la tarjeta de diferencias, la escena no muestra sus elementos: no se añaden y
 * se dice por qué.
 */

import { PulsoButton } from "../../../../components/PulsoButton";
import { Layers } from "../../../../vendor/lucide-react";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { MAX_ELEMENTOS } from "../modelo/composiciones";
import { agregarElemento, type ElementoNuevo } from "../modelo/operacionesDeEscenas";
import type { ElementoDeEscena } from "../modelo/tipos";
import { useArmado } from "./armado";
import { ElementoDelPanel, ICONOS_DE_ELEMENTO, NOMBRES_DE_ELEMENTO } from "./ElementoDelPanel";
import { GrupoDelPanel } from "./GrupoDelPanel";

const SIN_ELEMENTOS = "Con la tarjeta de diferencias, la escena no muestra sus elementos.";

type Boton = { tipo: ElementoDeEscena["tipo"]; nuevo: ElementoNuevo | null; causa: string | null };

export function GrupoElementos({ nombreDe }: { nombreDe: (id: string) => string }) {
  const a = useArmado();
  const e = a.escena;
  if (e.clase !== null && e.clase !== "imagen") return null;
  const conTarjeta = e.estado.diferencias !== null;
  const lleno = e.elementos.length >= MAX_ELEMENTOS;
  const conDatos = a.resuelta.entradas.filter((x) => x.original?.consulta);
  const conAnclas = a.resuelta.entradas.find((x) => (a.anclas.get(x.clave) ?? []).length > 0);
  const logo = a.tablero.identidad.logos[0];
  const resaltada = e.estado.resaltada;
  const botones: Boton[] = [];
  if (e.clase === null) {
    const x = conDatos[0];
    botones.push({ tipo: "cifra", nuevo: x ? { tipo: "cifra", bloque: x.entrada.bloque, lado: x.entrada.lado, codigo: null } : null, causa: x ? null : "La escena no tiene un gráfico con datos." });
    const anclas = conAnclas ? (a.anclas.get(conAnclas.clave) ?? []) : [];
    const ancla = anclas.find((o) => o.codigo === resaltada)?.codigo ?? anclas[0]?.codigo;
    botones.push({
      tipo: "anotacion",
      nuevo: conAnclas && ancla ? { tipo: "anotacion", bloque: conAnclas.entrada.bloque, lado: conAnclas.entrada.lado, ancla } : null,
      causa: conAnclas ? null : "Ningún gráfico de la escena tiene opciones donde anclar una anotación.",
    });
    botones.push({ tipo: "cita", nuevo: { tipo: "cita" }, causa: null });
  }
  const yaTieneImagen = e.clase === "imagen" && e.elementos.some((el) => el.tipo === "imagen");
  botones.push({
    tipo: "imagen",
    nuevo: logo && !yaTieneImagen ? { tipo: "imagen", imagen: logo.id, alt: logo.alt } : null,
    causa: !logo ? "El tablero no tiene logos." : yaTieneImagen ? "La escena ya tiene su imagen." : null,
  });
  if (e.clase === null) botones.push({ tipo: "forma", nuevo: { tipo: "forma", figura: "flecha" }, causa: null });
  const anadir = (nuevo: ElementoNuevo) => {
    let id: string | null = null;
    const cambio = a.editar((x) => {
      const r = agregarElemento(x, nuevo);
      id = r.id;
      return r.escena;
    });
    if (cambio && id) useRecorridosStore.getState().elegirEnEscena({ paso: a.paso.id, tipo: "elemento", clave: id });
  };
  return (
    <GrupoDelPanel grupo="elementos" titulo="Elementos" icono={Layers} resumen={e.elementos.length ? `${e.elementos.length} ${e.elementos.length === 1 ? "elemento" : "elementos"}` : "Sin elementos"}>
      {e.elementos.length ? (
        <ul className="tablero-arm-lista" data-qa-geometry-group="tablero/armado-elementos" data-qa-geometry-contract="intrinsic">
          {e.elementos.map((el) => (
            <ElementoDelPanel key={el.id} elemento={el} nombreDe={nombreDe} />
          ))}
        </ul>
      ) : null}
      {conTarjeta && e.elementos.length ? <p className="tablero-rec-panel-nota">{SIN_ELEMENTOS}</p> : null}
      <p className="tablero-arm-rotulo">Añadir</p>
      <div className="tablero-arm-anadir" role="group" aria-label="Añadir un elemento">
        {botones.map((b) => {
          const Icono = ICONOS_DE_ELEMENTO[b.tipo];
          const causa = conTarjeta ? SIN_ELEMENTOS : lleno ? `La escena ya tiene ${MAX_ELEMENTOS} elementos.` : b.causa;
          return (
            <PulsoButton key={b.tipo} variant="secondary" size="sm" className="tablero-arm-anadir-boton" disabled={!b.nuevo || lleno || conTarjeta} ayuda={causa ?? undefined} onClick={() => b.nuevo && anadir(b.nuevo)}>
              <Icono size={14} aria-hidden="true" />
              {NOMBRES_DE_ELEMENTO[b.tipo]}
            </PulsoButton>
          );
        })}
      </div>
    </GrupoDelPanel>
  );
}
