// Vista impresa (checklist campañas territorial y aulas 2026-12-09, T1 a T3): la cara pedida de la hoja que se
// imprime, dibujada por el mismo motor que entrega el PDF, sobre una mesa con el papel a su proporción real.
// Reemplaza a las maquetas HTML, que se apartaban del impreso (la ficha dibujaba un recuadro vacío donde el PDF
// trae el esquema del recorrido).
//
// Las caras se piden de a una y se guardan en memoria por clave (pieza, unidad, cara y `version`, que cambia
// cuando cambian los formatos de la hoja): volver a una UMP ya vista es inmediato. No se adelanta la unidad
// siguiente: el backend atiende un pedido a la vez y un mapa de 10 s dejaría esperando la lectura de los formatos.
//
// Contrato de Superficie: C1 `material-campo/territorial/vista-impresa` (intrinsic). C2: el papel guarda su
// proporción mientras carga, con la silueta de la hoja; C3: el error vive dentro del papel con su reintento.

import { createContext, useContext, useEffect, useMemo, useState } from "react";

import { apiVistaImpresa, type CaraImpresa, type PedidoDeCara, type PiezaImpresa } from "../../../api/vistaImpresa";
import { mensajeDeError } from "../../../components/errorPresentation";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { Loader2, Maximize2, Minimize2, RotateCcw } from "../../../vendor/lucide-react";
import "../../../components/kit-skeleton.css";
import "./vistaImpresa.css";

const memoria = new Map<string, Promise<CaraImpresa>>();

function claveDe(p: PedidoDeCara, version: string): string {
  return JSON.stringify([p.campaignId, p.pieza, p.unidad, p.cara, p.dimColumnas ?? "", version]);
}

/**
 * Olvida las caras guardadas cuando cambia el envío de la muestra: un reenvío puede conservar el id de una UMP con
 * otros datos, y la clave no lo distinguiría. Lo llama la campaña al leer un `enviado_at` distinto.
 */
let envioVigente: string | null = null;
export function olvidarSiCambiaElEnvio(envio: string | null | undefined): void {
  const actual = envio ?? "";
  if (envioVigente !== null && envioVigente !== actual) memoria.clear();
  envioVigente = actual;
}

/** Pide una cara una sola vez por clave; un fallo se olvida para poder reintentar. */
export function pedirCara(p: PedidoDeCara, version: string): Promise<CaraImpresa> {
  const clave = claveDe(p, version);
  const hecha = memoria.get(clave);
  if (hecha) return hecha;
  const promesa = apiVistaImpresa(p).catch((e: unknown) => {
    memoria.delete(clave);
    throw e;
  });
  memoria.set(clave, promesa);
  return promesa;
}

/** Proporción y caras de cada pieza antes de leerla: la silueta tiene la forma del papel que viene. */
const FORMA: Readonly<Record<PiezaImpresa, { caras: number; apaisada: readonly boolean[]; nombres: readonly string[] }>> = {
  ficha: { caras: 2, apaisada: [false, true], nombres: ["Ficha", "Mapa de la zona"] },
  zona: { caras: 1, apaisada: [true], nombres: ["Hoja de zona"] },
  ruteo: { caras: 2, apaisada: [false, false], nombres: ["Cara 1", "Cara 2"] },
  consolidados: { caras: 1, apaisada: [true], nombres: ["Hoja"] },
  conteo: { caras: 2, apaisada: [false, false], nombres: ["Conteo", "Mapa"] },
  // Una hoja por cada ocho personas y una carta por persona: las caras pasan a ser "Hoja 2", "Carta 2".
  credenciales: { caras: 1, apaisada: [false], nombres: ["Hoja 1"] },
  carta: { caras: 1, apaisada: [false], nombres: ["Carta 1"] },
};

/** Lo que tarda cada cara, para decirlo mientras se dibuja. */
function avisoDeEspera(pieza: PiezaImpresa, cara: number): string {
  if ((pieza === "ficha" && cara === 2) || pieza === "zona") return "Dibujando el mapa de la zona: tarda unos segundos";
  if (pieza === "conteo" && cara === 2) return "Dibujando el mapa";
  return "Dibujando la hoja";
}

function mensaje(e: unknown): string {
  return mensajeDeError(e, "No se pudo dibujar la hoja.");
}

type Props = {
  campaignId: string;
  pieza: PiezaImpresa;
  /** La unidad (UMP, ficha o zona) cuya hoja se dibuja. */
  unidad: string;
  /** Rótulo de la unidad para el texto alternativo y la leyenda ("UMP 1"). */
  rotulo: string;
  /** Cambia cuando cambia algo que sale impreso (formatos, asignación): invalida lo guardado. */
  version?: string;
  dimColumnas?: string;
  /** Caras de la pieza según sus formatos (ruteo a una o dos caras); sin él, las de la pieza. */
  caras?: number;
  /** Sin barra ni mesa: sólo el papel, para las miniaturas de Revisión. */
  miniatura?: boolean;
  /** Cara fija (miniaturas). */
  caraFija?: number;
};

/**
 * Mientras la campaña lee quién lleva cada unidad, lo impreso todavía va a cambiar (el encuestador sale en la
 * cabecera): la vista espera con su silueta en vez de pedir una hoja que se descarta enseguida. El backend atiende un
 * pedido a la vez, así que ese pedido de más retrasaba también la hoja buena. El shell la provee; sin proveedor no espera.
 */
export const EsperaDeImpresos = createContext(false);

type Estado = { fase: "cargando" } | { fase: "lista"; cara: CaraImpresa } | { fase: "error"; mensaje: string };

export function VistaImpresa({ campaignId, pieza, unidad, rotulo, version = "", dimColumnas, caras, miniatura = false, caraFija }: Props) {
  const forma = FORMA[pieza];
  const [caraElegida, setCaraElegida] = useState(1);
  const [ajustar, setAjustar] = useState(true);
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState<Estado>({ fase: "cargando" });
  const totalCaras = Math.max(1, caras ?? (estado.fase === "lista" ? estado.cara.caras : forma.caras));
  const cara = Math.min(caraFija ?? caraElegida, totalCaras);
  const pedido = useMemo<PedidoDeCara>(() => ({ campaignId, pieza, unidad, cara, dimColumnas }), [campaignId, pieza, unidad, cara, dimColumnas]);

  const esperar = useContext(EsperaDeImpresos);

  useEffect(() => {
    let vivo = true;
    setEstado({ fase: "cargando" });
    if (esperar) return () => { vivo = false; };
    pedirCara(pedido, version)
      .then((c) => {
        if (!vivo) return;
        setEstado({ fase: "lista", cara: c });
      })
      .catch((e: unknown) => { if (vivo) setEstado({ fase: "error", mensaje: mensaje(e) }); });
    return () => { vivo = false; };
  }, [pedido, version, intento, esperar]);

  // Al cambiar de unidad se vuelve a la primera cara.
  useEffect(() => { setCaraElegida(1); }, [unidad]);

  const apaisada = estado.fase === "lista" ? estado.cara.anchoPt > estado.cara.altoPt : Boolean(forma.apaisada[cara - 1]);
  const base = pieza === "credenciales" ? "Hoja" : pieza === "carta" ? "Carta" : "Cara";
  const nombreCara = forma.nombres[cara - 1] ?? `${base} ${cara}`;
  const opcionesCaras = Array.from({ length: totalCaras }, (_, i) => [i + 1, forma.nombres[i] ?? `${base} ${i + 1}`] as const);

  const papel = (
    <div
      className={`rec-vi-papel${apaisada ? " es-apaisada" : ""}${estado.fase === "lista" ? " esta-lista" : ""}`}
      aria-busy={estado.fase === "cargando"}
    >
      {estado.fase === "lista" ? (
        <img key={estado.cara.imagen.length + cara} src={estado.cara.imagen} alt={`${rotulo}, ${nombreCara.toLocaleLowerCase("es-PE")}, como sale impresa`} draggable={false} />
      ) : estado.fase === "error" ? (
        <div className="rec-vi-error" role="alert">
          <p>{estado.mensaje}</p>
          <PulsoButton variant="secondary" size="sm" onClick={() => setIntento((n) => n + 1)}>
            <RotateCcw size={14} aria-hidden /> Volver a dibujar
          </PulsoButton>
        </div>
      ) : (
        <div className="rec-vi-silueta" role="status">
          <span className="pulso-skeleton rec-vi-silueta-titulo" aria-hidden />
          <span className="pulso-skeleton rec-vi-silueta-linea" aria-hidden />
          <span className="pulso-skeleton rec-vi-silueta-bloque" aria-hidden />
          <span className="pulso-skeleton rec-vi-silueta-bloque es-alto" aria-hidden />
          {miniatura ? null : (
            <span className="rec-vi-espera"><Loader2 size={14} className="pulso-spin" aria-hidden /> {avisoDeEspera(pieza, cara)}</span>
          )}
        </div>
      )}
    </div>
  );

  if (miniatura) return <div className="rec-vi rec-vi--miniatura" data-pieza={pieza}>{papel}</div>;

  return (
    <div className="rec-vi" data-pieza={pieza} data-qa-geometry-group="material-campo/territorial/vista-impresa" data-qa-geometry-contract="intrinsic">
      <div className="rec-vi-barra">
        <span className="rec-vi-rotulo">Vista previa del PDF</span>
        {totalCaras > 1 ? (
          <GlidingRadioGroup
            value={cara}
            options={opcionesCaras}
            getOptionValue={(o) => o[0]}
            onValueChange={setCaraElegida}
            className="rec-terr-opciones rec-vi-caras"
            aria-label="Cara de la hoja"
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
        ) : <span className="rec-vi-cara-unica">{nombreCara}{apaisada ? ", apaisada" : ""}</span>}
        <button
          type="button"
          className="rec-vi-zoom"
          onClick={() => setAjustar((v) => !v)}
          aria-pressed={!ajustar}
          title={ajustar ? "Ver a tamaño real" : "Ajustar a la mesa"}
        >
          {ajustar ? <Maximize2 size={14} aria-hidden /> : <Minimize2 size={14} aria-hidden />}
          <span>{ajustar ? "Tamaño real" : "Ajustar"}</span>
        </button>
      </div>
      <div className={`rec-vi-mesa${ajustar ? " es-ajustada" : " es-real"}`}>{papel}</div>
    </div>
  );
}
