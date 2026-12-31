import { Skeleton } from "../../../components/Skeleton";

/**
 * Un dato del estudio que todavía no se leyó. "Por elegir" o "Por calcular" afirman que falta trabajo, y mientras el
 * motor responde eso no se sabe: va la forma del dato y, si la lectura falló, "Sin leer".
 */
export function DatoEnEspera({ fallo }: { fallo: boolean }) {
  if (fallo) return <>Sin leer</>;
  return (
    <>
      <span className="pulso-sr-only">Leyendo</span>
      <Skeleton forma="texto" ancho={84} />
    </>
  );
}
