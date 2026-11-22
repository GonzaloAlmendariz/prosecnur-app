/**
 * Grupo Interacción del inspector de un bloque (plan, etapa E5; prototipo
 * `22-v15-maq-lienzo-inspector-interaccion` y `22-v18-maq-hab-interaccion-declarar`).
 *
 * - Clic sobre los demás bloques: para cada otro bloque con datos de la página,
 *   si un clic en este lo resalta (de partida), lo filtra o no lo afecta
 *   (`interaccion.destinos`, `lector/publicado/Resaltado.ts`). Filtrar solo se ofrece cuando
 *   la pregunta del bloque es un filtro del tablero, porque es lo que R acepta con
 *   su mínimo y su protección; si no lo es, se puede declarar desde aquí.
 * - Detalle del puntero: qué muestra el detalle de una barra o un segmento
 *   (`aspecto.detalle`, `lector/publicado/DetallePuntero.tsx`), con una vista previa hecha
 *   con una opción real del bloque.
 */

import { GlidingRadioGroup } from "../../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../../components/PulsoSwitch";
import { Filter } from "../../../../../vendor/lucide-react";
import { useTableroStore } from "../../estado/useTableroStore";
import { ayudaDelValor, CAMPOS_DEL_DETALLE, CON_DETALLE, conDetalle, contenidoDelDetalle, DetallePuntero, leerDetalle } from "../../lector/publicado/DetallePuntero";
import { conPermiso, leerPermisos, PERMISOS_DEL_LECTOR } from "../../lector/publicado/permisosDelLector";
import { conModoDeClic, destinosPosibles, MODOS_DE_CLIC, modoDeClic, type ModoDeClic } from "../../lector/publicado/Resaltado";
import { tituloDelBloque } from "../../bloques/BloqueMarco";
import type { CargaDeBloque } from "../../modelo/contratoVista";
import { declararFiltro } from "../../modelo/operaciones";
import { rotuloCorto } from "../../modelo/rotulos";
import type { Bloque, Pagina, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { parcharBloque } from "./accionesInspector";
import { SeccionDelInspector } from "./SeccionDelInspector";

export type InteraccionProps = {
  bloque: Bloque;
  tablero: Tablero;
  fuente: ReadonlyMap<string, VariableDeFuente>;
  carga: CargaDeBloque;
};

function paginaDe(tablero: Tablero, bloque: Bloque): Pagina | null {
  return tablero.paginas.find((p) => p.bloques.some((b) => b.id === bloque.id)) ?? null;
}

function declarar(variable: string) {
  const doc = useTableroStore.getState().documento;
  if (doc) useTableroStore.getState().editar(declararFiltro(doc, variable, true));
}

function ClicSobreLosDemas({ bloque, tablero, fuente }: InteraccionProps) {
  const pagina = paginaDe(tablero, bloque);
  const otros = pagina ? destinosPosibles(bloque, pagina) : [];
  const variable = bloque.consulta?.variables[0] ?? null;
  const esFiltro = variable !== null && tablero.cortes.variables.includes(variable);
  const puedeSerFiltro = variable !== null && fuente.get(variable)?.sirve_como_corte === true;
  const enunciado = variable ? fuente.get(variable)?.etiqueta : undefined;
  const nombre = (variable && tablero.rotulos[variable]) || (enunciado ? rotuloCorto(enunciado) : "") || "la pregunta";
  const filtran = otros.filter((b) => modoDeClic(bloque, b.id) === "filtra").length;
  const resumen = filtran ? `Filtra ${filtran} ${filtran === 1 ? "bloque" : "bloques"}` : "Resalta";
  const elegir = (destino: string, modo: ModoDeClic) => parcharBloque(bloque.id, { interaccion: conModoDeClic(bloque.interaccion, destino, modo) });
  return (
    <SeccionDelInspector titulo="Clic sobre los demás bloques" resumen={resumen}>
      {otros.length ? (
        <ul className="tablero-insp-int-lista" data-qa-geometry-group="tablero/inspector/interaccion" data-qa-geometry-contract="equal">
          {otros.map((b) => {
            const titulo = tituloDelBloque(b, tablero.rotulos);
            return (
              <li key={b.id} className="tablero-insp-int-fila">
                <span className="tablero-insp-int-nombre" title={titulo}>
                  {titulo}
                </span>
                <GlidingRadioGroup
                  value={modoDeClic(bloque, b.id)}
                  options={MODOS_DE_CLIC}
                  getOptionValue={(o) => o[0]}
                  getOptionProps={(o) => ({ disabled: o[0] === "filtra" && !esFiltro })}
                  onValueChange={(m) => elegir(b.id, m)}
                  className="tablero-insp-segmentado"
                  aria-label={`Clic sobre ${titulo}`}
                >
                  {(o) => <span>{o[1]}</span>}
                </GlidingRadioGroup>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="tablero-insp-nota">No hay otros bloques con datos en esta página.</p>
      )}
      {otros.length && variable && !esFiltro ? (
        <div className="tablero-insp-int-declarar">
          <p className="tablero-insp-nota">
            {puedeSerFiltro
              ? `Para que el clic filtre, ${nombre} tiene que ser un filtro del tablero.`
              : `El clic no puede filtrar: ${nombre} no sirve como filtro.`}
          </p>
          {puedeSerFiltro ? (
            <PulsoButton variant="secondary" size="sm" onClick={() => declarar(variable)}>
              <Filter size={14} aria-hidden="true" />
              {`Declarar ${nombre} como filtro`}
            </PulsoButton>
          ) : null}
        </div>
      ) : null}
    </SeccionDelInspector>
  );
}

function DetalleDelPuntero({ bloque, tablero, carga }: InteraccionProps) {
  if (!CON_DETALLE.has(bloque.tipo)) return null;
  const campos = leerDetalle(bloque.aspecto);
  const r = carga.estado === "listo" ? carga.resultado : null;
  const celda = r?.celdas.find((c) => c.estado === "publicable" && c.valor !== null) ?? null;
  const elegidos = CAMPOS_DEL_DETALLE.filter(([k]) => campos[k]).map(([, n]) => n);
  return (
    <SeccionDelInspector titulo="Detalle del puntero" resumen={elegidos.join(", ")} abierta={false}>
      {r && celda ? (
        <div className="tablero-insp-detalle-muestra">
          <span className="tablero-insp-detalle-rot">Vista previa</span>
          <DetallePuntero
            enLinea
            contenido={contenidoDelDetalle(celda, campos, { resultado: r, conFiltro: r.corte.length > 0, minimo: tablero.minimo_casos, mostrarCasos: tablero.mostrar_casos })}
          />
        </div>
      ) : null}
      {CAMPOS_DEL_DETALLE.map(([k, nombre, ayuda]) => (
        <PulsoSwitch
          key={k}
          size="sm"
          label={nombre}
          description={k === "valor" ? ayudaDelValor(tablero.mostrar_casos) : ayuda}
          checked={campos[k]}
          onCheckedChange={(on) => parcharBloque(bloque.id, { aspecto: conDetalle(bloque.aspecto, k, on) })}
        />
      ))}
    </SeccionDelInspector>
  );
}

/** Qué puede hacer el lector con el bloque: si responde a los filtros y sus permisos (`permisosDelLector.ts`). */
function Lector({ bloque }: InteraccionProps) {
  const consulta = bloque.consulta;
  const permisos = leerPermisos(bloque.interaccion);
  const apagados = PERMISOS_DEL_LECTOR.filter(([k]) => !permisos[k]).length + (consulta && !consulta.cortes ? 1 : 0);
  return (
    <SeccionDelInspector titulo="Lector" resumen={apagados ? `${apagados} ${apagados === 1 ? "opción apagada" : "opciones apagadas"}` : "Todo activo"}>
      {consulta ? (
        <PulsoSwitch
          size="sm"
          label="Responde a los filtros"
          description="Sin esto, el bloque muestra siempre el total del estudio."
          checked={consulta.cortes}
          onCheckedChange={(on) => parcharBloque(bloque.id, { consulta: { ...consulta, cortes: on } })}
        />
      ) : null}
      {PERMISOS_DEL_LECTOR.map(([k, nombre, ayuda]) => (
        <PulsoSwitch
          key={k}
          size="sm"
          label={nombre}
          description={ayuda}
          checked={permisos[k]}
          onCheckedChange={(on) => parcharBloque(bloque.id, { interaccion: conPermiso(bloque.interaccion, k, on) })}
        />
      ))}
    </SeccionDelInspector>
  );
}

export function Interaccion(props: InteraccionProps) {
  if (!props.bloque.consulta) return <Lector {...props} />;
  return (
    <>
      <Lector {...props} />
      <ClicSobreLosDemas {...props} />
      <DetalleDelPuntero {...props} />
    </>
  );
}
