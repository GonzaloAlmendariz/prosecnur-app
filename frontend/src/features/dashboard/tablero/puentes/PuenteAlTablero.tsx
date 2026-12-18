/**
 * La puerta de Recorridos hacia el tablero (integración sin fusión, 2026-12-17): el espejo de "Recorridos" en Diseño.
 * Va en la barra de la sección, antes del control "Armar, Leer, Presentar".
 *
 * - Desde la escena abierta: "Ver en Diseño" abre su página con su bloque elegido, y "Explorar el tablero" la Vista
 *   previa de su página con su filtro y la barra "Volver a la escena".
 * - Abrir en el tablero: cualquiera de sus páginas en Diseño.
 *
 * En la portada de Recorridos no hay escena abierta: solo se abren páginas.
 */

import { useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { PESTANA_RECORRIDO_NUEVO } from "../../../../lib/navegacion/catalogos/dashboard";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { ChevronDown, FileText, LayoutTemplate, MousePointer2 } from "../../../../vendor/lucide-react";
import { MenuFlotante, type GrupoDeMenu, type OpcionDeMenu } from "../editor/MenuFlotante";
import { laminaElegida, recorridoElegido, useRecorridosStore } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { verEnLaPagina } from "../recorridos/verEnLaPagina";
import { escenaEnElTablero, explorarDesdeLaEscena } from "./desdeLaEscena";
import "./puentes.css";

/** La página en Diseño. */
function direccionDePagina(pagina: string): string {
  return `/tablero${conNivel(conNivel("", "seccion", "diseno"), "pestana", pagina)}`;
}

export function PuenteAlTablero({ enPortada }: { enPortada: boolean }) {
  const documento = useTableroStore((s) => s.documento);
  const ultimaLamina = useRecorridosStore((s) => s.ultimaLamina);
  const { pestana, foco } = useSeccion("dashboard");
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const boton = useRef<HTMLButtonElement | null>(null);
  const [lugar, setLugar] = useState<DOMRect | null>(null);
  const recienCerrado = useRef(false);

  const grupos = useMemo((): GrupoDeMenu[] => {
    if (!documento) return [];
    const paginas: OpcionDeMenu[] = documento.paginas.map((p) => ({
      id: `pagina-${p.id}`,
      texto: `${p.nombre.trim() || "Página sin nombre"} (${p.bloques.length} ${p.bloques.length === 1 ? "bloque" : "bloques"})`,
      icono: FileText,
      alElegir: () => navigate(direccionDePagina(p.id)),
    }));
    const abrir: GrupoDeMenu = { id: "paginas", rotulo: "Abrir en el Dashboard", opciones: paginas };
    if (enPortada || pestana === PESTANA_RECORRIDO_NUEVO) return [abrir];
    const { recorrido } = recorridoElegido(documento, pestana);
    const paso = laminaElegida(recorrido, foco, recorrido ? ultimaLamina[recorrido.id] : null);
    if (!recorrido || !paso) return [abrir];
    const indice = recorrido.pasos.indexOf(paso);
    const enTablero = escenaEnElTablero(documento, paso);
    const sinPagina = "Esta escena no muestra bloques del tablero";
    return [
      {
        id: "escena",
        rotulo: `Desde la escena ${indice + 1}`,
        opciones: [
          {
            id: "ver",
            texto: "Ver la escena en el Dashboard",
            icono: LayoutTemplate,
            causa: enTablero ? undefined : sinPagina,
            alElegir: enTablero
              ? () => (enTablero.bloque ? verEnLaPagina(navigate, enTablero.pagina, enTablero.bloque) : navigate(direccionDePagina(enTablero.pagina)))
              : undefined,
          },
          {
            id: "explorar",
            texto: "Explorar el tablero con su filtro",
            icono: MousePointer2,
            causa: enTablero ? undefined : sinPagina,
            alElegir: enTablero
              ? () => {
                  const destino = explorarDesdeLaEscena(documento, recorrido, indice, { pathname, search }, "editor");
                  if (destino) navigate(destino);
                }
              : undefined,
          },
        ],
      },
      abrir,
    ];
  }, [documento, enPortada, pestana, foco, ultimaLamina, pathname, search, navigate]);

  const titulo = documento?.identidad.titulo.trim();
  return (
    <>
      <PulsoButton
        ref={boton}
        variant="secondary"
        size="sm"
        className="tablero-barra-herramienta tablero-puente tablero-puente--tablero"
        aria-haspopup="menu"
        aria-expanded={lugar !== null}
        ayuda={titulo ? `Ir a las páginas de ${titulo}` : "Ir a las páginas del Dashboard"}
        disabled={!documento || !documento.paginas.length}
        onClick={() => {
          if (recienCerrado.current) return;
          setLugar(boton.current?.getBoundingClientRect() ?? null);
        }}
      >
        <LayoutTemplate size={15} aria-hidden="true" />
        <span className="tablero-barra-rotulo">Dashboard</span>
        <ChevronDown className="tablero-puente-flecha" size={14} aria-hidden="true" />
      </PulsoButton>
      {lugar ? (
        <MenuFlotante
          lugar={lugar}
          ariaLabel="Dashboard"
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
    </>
  );
}
