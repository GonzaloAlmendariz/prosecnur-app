// Insumos › Conexiones, las piezas de la vista: una tarjeta de conexión por
// fuente (rediseño del 9 dic 2026, la misma de los cuatro modos), con la tira
// de lecturas entre sus datos. La muestra de campo es otro `Panel` con sus cuatro
// cifras. Modelo puro en `conexionesTablero.ts`.

import { AbrirEnModulo } from "../../../../../components/AbrirEnModulo";
import type { CSSProperties, ReactNode } from "react";
import { ClipboardList, Database, FileSpreadsheet, MapPinned, RefreshCw, RotateCcw, Settings2 } from "lucide-react";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import { CifrasEnTarjeta, type CifraEnTarjeta } from "../../../../../components/CifrasEnTarjeta";
import { ListaDeConexiones, TarjetaDeConexion, type DatoDeConexion } from "../../../fuentes/TarjetaDeConexion";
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
  conectar,
}: {
  fuentes: readonly FuenteDelTablero[];
  ocupado: boolean;
  onTraerNuevas?: () => void;
  onTraerTodo?: () => void;
  onAdministrar?: () => void;
  /** El botón "Conectar fuente" con su panel guiado. */
  conectar?: ReactNode;
}) {
  const conTraer = fuentes.some((fuente) => fuente.traer);
  const conFicha = fuentes.some((fuente) => fuente.cifras.some((item) => item.id === "ficha-leida"));
  // Una columna de rayas no dice nada: la tira aparece cuando alguna fuente tiene dos lecturas o más.
  const conTira = fuentes.some((fuente) => fuente.tira);
  const activas = fuentes.filter((fuente) => !fuente.discreta).length;
  return (
    <div className="mon-cnx-fuentes" data-qa-geometry-member="fuentes">
      <ListaDeConexiones
        titulo={<RotuloDePestana />}
        ariaLabel="Fuentes del proyecto"
        resumen={`${activas} de la fase activa${fuentes.length > activas ? `, ${fuentes.length - activas} de otra fase` : ""}`}
        acciones={conTraer || conectar ? (
          <>
            {conectar}
            {conTraer && onTraerNuevas ? (
              <PulsoButton variant="primary" size="sm" disabled={ocupado} onClick={onTraerNuevas}>
                <RefreshCw size={14} aria-hidden="true" />Traer nuevas
              </PulsoButton>
            ) : null}
            {conTraer && onTraerTodo ? (
              <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={onTraerTodo}>
                <RotateCcw size={14} aria-hidden="true" />Traer todo de nuevo
              </PulsoButton>
            ) : null}
          </>
        ) : undefined}
      >
        {fuentes.map((fuente) => {
          const principal = cifra(fuente, PRINCIPALES);
          const secundaria = cifra(fuente, SECUNDARIAS);
          const ultima = cifra(fuente, ["ultima-lectura"])?.valor ?? "—";
          const ficha = cifra(fuente, ["ficha-leida"])?.valor;
          const datos: DatoDeConexion[] = [
            {
              rotulo: principal?.rotulo ?? "Registros",
              valor: principal ? <CifraQueCuenta valor={principal.valor} /> : "Sin dato",
              cifra: Boolean(principal),
              nota: secundaria ? `${secundaria.valor} ${ROTULO_SECUNDARIO[secundaria.id] ?? secundaria.rotulo}${secundaria.nota ? `, ${secundaria.nota}` : ""}` : undefined,
            },
            { rotulo: "Última lectura", valor: ultima === "—" ? "Sin leer" : ultima, tono: ultima === "—" && !fuente.discreta ? "aviso" : undefined },
          ];
          if (conFicha && ficha !== undefined) datos.push({ rotulo: "Ficha del formulario", valor: ficha === "—" ? "Sin leer" : `Leída ${ficha}` });
          if (fuente.tira) datos.push({ rotulo: "Respuestas por lectura", valor: <Tira tira={fuente.tira} /> });
          return (
            <TarjetaDeConexion
              key={fuente.clave}
              clave={fuente.clave}
              icono={ICONO[fuente.icono]}
              papel={fuente.titulo}
              servicio="Kobo"
              nombre={<span className={fuente.formularioEnMayusculas ? "mon-con-formulario es-versal" : "mon-con-formulario"}>{fuente.formulario}</span>}
              detalle={fuente.metadatos || null}
              estado={{ texto: fuente.estado, tono: fuente.tono }}
              apagada={fuente.discreta}
              datos={datos}
              acciones={fuente.administrar && onAdministrar ? (
                <PulsoButton variant="secondary" size="sm" onClick={onAdministrar} aria-label={`Releer ficha o cambiar formulario: ${fuente.titulo}`}>
                  <Settings2 size={14} aria-hidden="true" />Releer ficha o cambiar formulario
                </PulsoButton>
              ) : undefined}
            />
          );
        })}
      </ListaDeConexiones>
    </div>
  );
}

export function MuestraDeCampo({
  cifras,
  muestraEnviada,
  onReenviar,
}: {
  cifras: readonly CifraDeFuente[];
  muestraEnviada: MuestraEnviada | null;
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
