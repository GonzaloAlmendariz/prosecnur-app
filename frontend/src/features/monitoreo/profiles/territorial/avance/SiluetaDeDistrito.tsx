import { createContext, memo, useContext, useMemo, type ReactNode } from "react";
import { LIMA_DISTRICT_FEATURES } from "../TerritorialRouteCoverageAtlas";
import { buscarDistrito, construirSilueta } from "./siluetaModel";

const ReservaDeSiluetasCtx = createContext(false);

/** ¿Alguno de estos distritos tiene contorno? Sin ninguno, la lista no reserva hueco. */
export function algunaSilueta(distritos: readonly string[]): boolean {
  return distritos.some((d) => buscarDistrito(LIMA_DISTRICT_FEATURES, d) != null);
}

/**
 * Envuelve una lista de distritos (N32, N40 de la auditoría estética): si alguno tiene contorno, los que no lo
 * tienen dejan un hueco del mismo ancho y los nombres quedan alineados. Si ninguno lo tiene, no se reserva nada.
 */
export function ReservaDeSiluetas({ distritos, children }: { distritos: readonly string[]; children: ReactNode }) {
  const reservar = useMemo(() => algunaSilueta(distritos), [distritos]);
  return <ReservaDeSiluetasCtx.Provider value={reservar}>{children}</ReservaDeSiluetasCtx.Provider>;
}

/**
 * El contorno del distrito como sello de la tarjeta de UMP. Decorativo: el
 * nombre del distrito ya va escrito al lado, así que no lleva nombre accesible.
 * Sin geometría para ese distrito no se inventa un contorno: dentro de `ReservaDeSiluetas` deja el hueco y,
 * fuera, no pinta nada.
 */
function SiluetaDeDistritoImpl({
  distrito,
  manzana = null,
  lado = 44,
  tono = "neutro",
}: {
  distrito: string;
  manzana?: { lon: number; lat: number } | null;
  lado?: number;
  tono?: "neutro" | "falta" | "ok" | "info";
}) {
  const silueta = useMemo(() => {
    const feature = buscarDistrito(LIMA_DISTRICT_FEATURES, distrito);
    return feature ? construirSilueta(feature, 64, 4, manzana) : null;
  }, [distrito, manzana]);
  const reservar = useContext(ReservaDeSiluetasCtx);
  if (!silueta) return reservar ? <span className="mon-ter-silueta is-hueco" style={{ width: lado, height: lado }} aria-hidden="true" /> : null;
  return (
    <svg
      className={`mon-ter-silueta is-${tono}`}
      viewBox={`0 0 ${silueta.lado} ${silueta.lado}`}
      width={lado}
      height={lado}
      aria-hidden="true"
      focusable="false"
      data-silueta={silueta.ubigeo}
    >
      <path d={silueta.trazo} />
      {silueta.punto ? <circle cx={silueta.punto.x} cy={silueta.punto.y} r={4.5} /> : null}
    </svg>
  );
}

export const SiluetaDeDistrito = memo(SiluetaDeDistritoImpl);
