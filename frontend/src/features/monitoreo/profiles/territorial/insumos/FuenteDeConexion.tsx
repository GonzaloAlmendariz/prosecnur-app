// Insumos › Conexiones, las piezas de la vista: las fuentes en una tabla dentro
// de un `Panel` del kit (N13, 09-12; antes una tarjeta por fuente), con la tira
// de lecturas en su columna. La muestra de campo es otro `Panel` con sus cuatro
// cifras. Modelo puro en `conexionesTablero.ts`.

import { AbrirEnModulo } from "../../../../../components/AbrirEnModulo";
import type { CSSProperties } from "react";
import { ClipboardList, Database, FileSpreadsheet, MapPinned, RefreshCw, RotateCcw, Settings2 } from "lucide-react";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../../components/CifrasEnTarjeta";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { Panel } from "../../../../../components/Panel";
import { PulsoButton } from "../../../../../components/PulsoButton";
import type { MuestraEnviada } from "../../../../../api/monitoreoMuestraEnviada";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { AvisoDeMuestraEnviada, origenDeLaMuestra } from "./AvisoDeMuestraEnviada";
import type { CifraDeFuente } from "./conexionesModel";
import type { FuenteDelTablero, IconoDeFuente, TiraDeLecturas } from "./conexionesTablero";

const ICONO: Record<IconoDeFuente, typeof Database> = { kobo: Database, ocurrencias: ClipboardList, hoja: FileSpreadsheet };

/** Las cifras de la tarjeta cuentan hasta su valor (M2); un valor sin cifra ("—") se pinta tal cual. */
function cifrasQueCuentan(cifras: readonly CifraDeFuente[]): CifraEnTarjeta[] {
  return cifras.map((cifra) => ({ ...cifra, valor: <CifraQueCuenta valor={cifra.valor} /> }));
}

function Tira({ tira }: { tira: TiraDeLecturas }) {
  return (
    <span className="mon-con-tira" title={`Respuestas por lectura: ${tira.resumen}`}>
      <span
        className="mon-con-tira-barras"
        role="img"
        aria-label={`Respuestas por lectura: ${tira.resumen}`}
        style={{ "--mon-con-lecturas": String(tira.alturas.length) } as CSSProperties}
      >
        {tira.alturas.map((altura, indice) => (
          <i key={indice} style={{ "--mon-con-altura": String(altura) } as CSSProperties} />
        ))}
      </span>
    </span>
  );
}

/** La cifra que cuenta registros de la fuente (respuestas o partes) y su nota. */
const PRINCIPALES = ["respuestas", "partes"];
const SECUNDARIAS = ["en-fase", "ump-citadas"];
const ROTULO_SECUNDARIO: Record<string, string> = { "en-fase": "en la fase", "ump-citadas": "UMP citadas" };

function cifra(fuente: FuenteDelTablero, ids: readonly string[]): CifraDeFuente | undefined {
  return fuente.cifras.find((item) => ids.includes(item.id));
}

/**
 * Insumos › Conexiones como tabla (auditoría estética N13, 09-12): una fila
 * por fuente con su estado, lo que trajo y cuándo, como Fuentes del
 * telefónico. Antes eran tres tarjetas con cajas de dato a medio ancho y la
 * mitad de la vista vacía. "Traer nuevas" y "Traer todo de nuevo" son del
 * modo y van en la cabecera; releer la ficha o cambiar el formulario, en la
 * fila de cada fase.
 */
export function TablaDeConexiones({
  fuentes,
  ocupado,
  onTraerNuevas,
  onTraerTodo,
  onAdministrar,
}: {
  fuentes: readonly FuenteDelTablero[];
  ocupado: boolean;
  onTraerNuevas?: () => void;
  onTraerTodo?: () => void;
  onAdministrar?: () => void;
}) {
  const conTraer = fuentes.some((fuente) => fuente.traer);
  const conFicha = fuentes.some((fuente) => fuente.cifras.some((item) => item.id === "ficha-leida"));
  // Una columna de rayas no dice nada: la tira aparece cuando alguna fuente tiene dos lecturas o más.
  const conTira = fuentes.some((fuente) => fuente.tira);
  return (
    <Panel
      className="mon-cnx-fuentes"
      aria-label="Fuentes del proyecto"
      data-qa-geometry-member="fuentes"
      eyebrow={<RotuloDePestana />}
      actions={conTraer ? (
        <>
          {onTraerNuevas ? (
            <PulsoButton variant="primary" size="sm" disabled={ocupado} onClick={onTraerNuevas}>
              <RefreshCw size={14} aria-hidden="true" />Traer nuevas
            </PulsoButton>
          ) : null}
          {onTraerTodo ? (
            <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={onTraerTodo}>
              <RotateCcw size={14} aria-hidden="true" />Traer todo de nuevo
            </PulsoButton>
          ) : null}
        </>
      ) : undefined}
    >
      <div className="mon-cnx-marco">
        <table className="mon-cnx-tabla">
          <thead>
            <tr>
              <th scope="col">Fuente</th>
              <th scope="col">Estado</th>
              <th scope="col" className="is-num">Registros</th>
              {conTira ? <th scope="col">Lecturas</th> : null}
              <th scope="col">Última lectura</th>
              <th scope="col" aria-label="Acción" />
            </tr>
          </thead>
          <tbody>
            {fuentes.map((fuente) => {
              const Icono = ICONO[fuente.icono];
              const principal = cifra(fuente, PRINCIPALES);
              const secundaria = cifra(fuente, SECUNDARIAS);
              const ultima = cifra(fuente, ["ultima-lectura"])?.valor ?? "—";
              const ficha = cifra(fuente, ["ficha-leida"])?.valor;
              return (
                <tr key={fuente.clave} className={fuente.discreta ? "es-discreta" : undefined} data-fuente={fuente.clave}>
                  <th scope="row">
                    <span className="mon-cnx-fuente">
                      <span className="mon-cnx-icono"><Icono size={15} aria-hidden="true" /></span>
                      <span className="mon-cnx-nombre">
                        <b>{fuente.titulo}</b>
                        <span className={fuente.formularioEnMayusculas ? "mon-con-formulario es-versal" : "mon-con-formulario"}>{fuente.formulario}</span>
                        {fuente.metadatos ? <small>{fuente.metadatos}</small> : null}
                      </span>
                    </span>
                  </th>
                  <td className="mon-cnx-estado"><EstadoChip label={fuente.estado} tone={fuente.tono} /></td>
                  <td className="is-num">
                    {principal ? (
                      <span className="mon-cnx-cifra">
                        <b><CifraQueCuenta valor={principal.valor} /></b>
                        <small>{principal.rotulo.toLocaleLowerCase("es")}</small>
                      </span>
                    ) : <span className="mon-cnx-sin">—</span>}
                    {secundaria ? (
                      <small className="mon-cnx-nota">{secundaria.valor} {ROTULO_SECUNDARIO[secundaria.id] ?? secundaria.rotulo}{secundaria.nota ? `, ${secundaria.nota}` : ""}</small>
                    ) : null}
                  </td>
                  {conTira ? <td>{fuente.tira ? <Tira tira={fuente.tira} /> : <span className="mon-cnx-sin">—</span>}</td> : null}
                  <td className="mon-cnx-fecha">
                    {ultima}
                    {conFicha && ficha !== undefined ? (
                      <small className="mon-cnx-nota">{ficha === "—" ? "Ficha sin leer" : `Ficha leída ${ficha}`}</small>
                    ) : null}
                  </td>
                  <td className="mon-cnx-accion">
                    {fuente.administrar && onAdministrar ? (
                      // Botón de ícono: con el rótulo entero la tabla no cabía a 1024.
                      <PulsoButton variant="icon" size="sm" onClick={onAdministrar} aria-label={`Releer ficha o cambiar formulario: ${fuente.titulo}`} ayuda="Releer ficha o cambiar formulario">
                        <Settings2 size={16} aria-hidden="true" />
                      </PulsoButton>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function MuestraDeCampo({
  cifras,
  muestraEnviada,
  onAbrirHojas,
  onReenviar,
}: {
  cifras: readonly CifraDeFuente[];
  muestraEnviada: MuestraEnviada | null;
  onAbrirHojas: () => void;
  onReenviar: () => void;
}) {
  return (
    <Panel
      className="mon-con-muestra"
      aria-label="Muestra de campo"
      data-qa-geometry-member="muestra"
      title={<><MapPinned size={16} aria-hidden="true" />Muestra de campo</>}
      hint={origenDeLaMuestra(muestraEnviada)}
    >
      <CifrasEnTarjeta cifras={cifrasQueCuentan(cifras)} grupo="territorial-conexiones-cifras-muestra" />
      <AvisoDeMuestraEnviada muestra={muestraEnviada} onAbrirHojas={onReenviar} />
      <AbrirEnModulo modulo="hojas-ruta" ruta="/hojas-ruta?seccion=muestra" vista="la muestra" className="mon-con-abrir" />
    </Panel>
  );
}
