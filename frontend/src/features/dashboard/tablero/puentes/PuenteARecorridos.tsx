/**
 * La puerta de Diseño hacia Recorridos (integración sin fusión, 2026-12-17). Reemplaza a "Grabar escena" y
 * "Presentar", que vivían sueltos en la barra de Diseño como si fueran del tablero: ahora son dos acciones de un solo
 * control, "Recorridos", que además abre cualquiera de los recorridos del tablero.
 *
 * - Grabar: la vista actual (los bloques elegidos o el de `foco` en Vista previa, con el filtro puesto) pasa a ser
 *   una escena del recorrido abierto por última vez. La tarjeta `EscenaGrabada` lo confirma bajo este botón.
 * - Presentar: la presentación de Recorridos desde la escena del bloque elegido, o desde la última vista; al
 *   terminarla se vuelve a esta dirección de Diseño (`vueltaDeLaPresentacion.ts`).
 * - Abrir: el armado del recorrido, o la galería de recorridos listos si el tablero no tiene ninguno.
 */

import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { ChevronDown, CircleDot, FilePlus2, Play, Presentation } from "../../../../vendor/lucide-react";
import { MenuFlotante, type GrupoDeMenu } from "../editor/MenuFlotante";
import { descartarOrigenes, tomarOrigenes } from "../editor/guion/viajeAlGuion";
import { useRecorridosStore } from "../estado/useRecorridosStore";
import { useSeleccionStore } from "../estado/useSeleccionStore";
import { useTableroStore } from "../estado/useTableroStore";
import type { Filtro, Pagina } from "../modelo/tipos";
import { idsQueSeGraban } from "../recorridos/BotonGrabarPaso";
import { EscenaGrabada, type VistaDeLaMiniatura } from "../recorridos/EscenaGrabada";
import { datosDeLaFuente } from "../recorridos/laminasDePartida";
import { direccionParaPresentar, dondePresentar } from "../recorridos/presentarDesdeDiseno";
import { grabarYMostrar } from "../recorridos/useEscenaGrabada";
import { recordarVuelta } from "../recorridos/vueltaDeLaPresentacion";
import { direccionDeRecorridos } from "./direcciones";
import { recorridosParaAbrir, textoDeGrabar, textoDePresentar } from "./opcionesDelPuente";
import "./puentes.css";

export type PuenteARecorridosProps = {
  pagina: Pagina;
  vistaPrevia: boolean;
  /** El filtro de la Vista previa (vacío al editar). */
  filtro: readonly Filtro[];
  /** El bloque de `foco`, si hay uno solo elegido. */
  foco: string | null;
  /** Los bloques por los que empieza la presentación. */
  bloques: readonly string[];
  vista: VistaDeLaMiniatura;
};

export function PuenteARecorridos({ pagina, vistaPrevia, filtro, foco, bloques, vista }: PuenteARecorridosProps) {
  const documento = useTableroStore((s) => s.documento);
  const fuente = useTableroStore((s) => s.fuente);
  const ultimo = useRecorridosStore((s) => s.ultimoRecorrido);
  const ultimaEscena = useRecorridosStore((s) => s.ultimaLamina);
  const seleccion = useSeleccionStore((s) => s.ids);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const boton = useRef<HTMLButtonElement | null>(null);
  const [lugar, setLugar] = useState<DOMRect | null>(null);
  // El clic que cierra el menú desde el propio botón no debe volver a abrirlo.
  const recienCerrado = useRef(false);
  const datos = useMemo(() => datosDeLaFuente(fuente), [fuente]);

  const grupos = useMemo((): GrupoDeMenu[] => {
    if (!documento) return [];
    const ids = idsQueSeGraban(pagina, foco, seleccion, vistaPrevia);
    const donde = dondePresentar(documento, bloques, ultimo, ultimaEscena);
    const presentar = textoDePresentar(documento, donde);
    const abrir = recorridosParaAbrir(documento);
    return [
      {
        id: "vista",
        rotulo: "Desde esta vista",
        opciones: [
          {
            id: "grabar",
            texto: textoDeGrabar(ids.length),
            icono: CircleDot,
            alElegir: () => {
              // La copia se toma antes de grabar: después el lienzo puede volver a dibujarse.
              tomarOrigenes(ids);
              if (!grabarYMostrar(pagina, filtro, ids, datos)) descartarOrigenes();
            },
          },
          {
            id: "presentar",
            texto: presentar.texto,
            icono: Play,
            causa: presentar.causa,
            alElegir: donde
              ? () => {
                  recordarVuelta(`${pathname}${search}`);
                  navigate(direccionParaPresentar(donde));
                }
              : undefined,
          },
        ],
      },
      {
        id: "abrir",
        rotulo: "Abrir en Recorridos",
        opciones: [
          ...abrir.map((r) => ({ id: `abrir-${r.id}`, texto: r.texto, icono: Presentation, alElegir: () => navigate(direccionDeRecorridos(r.id)) })),
          { id: "nuevo", texto: "Recorrido nuevo", icono: FilePlus2, alElegir: () => navigate(direccionDeRecorridos(null)) },
        ],
      },
    ];
  }, [documento, pagina, foco, seleccion, vistaPrevia, ultimo, ultimaEscena, bloques, filtro, datos, pathname, search, navigate]);

  return (
    <>
      <PulsoButton
        ref={boton}
        variant="secondary"
        size="sm"
        className="tablero-barra-herramienta tablero-puente tablero-puente--recorridos"
        aria-haspopup="menu"
        aria-expanded={lugar !== null}
        ayuda="Grabar esta vista como escena, presentar o abrir un recorrido"
        disabled={!documento}
        onClick={() => {
          if (recienCerrado.current) return;
          setLugar(boton.current?.getBoundingClientRect() ?? null);
        }}
      >
        <Presentation size={15} aria-hidden="true" />
        <span className="tablero-barra-rotulo">Recorridos</span>
        <ChevronDown className="tablero-puente-flecha" size={14} aria-hidden="true" />
      </PulsoButton>
      {lugar ? (
        <MenuFlotante
          lugar={lugar}
          ariaLabel="Recorridos"
          grupos={grupos}
          alCerrar={(devolver) => {
            setLugar(null);
            recienCerrado.current = true;
            window.setTimeout(() => {
              recienCerrado.current = false;
            }, 0);
            if (devolver) boton.current?.focus();
          }}
        />
      ) : null}
      <EscenaGrabada ancla={boton} vista={vista} />
    </>
  );
}
