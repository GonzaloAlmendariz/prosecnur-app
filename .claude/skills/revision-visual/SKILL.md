---
name: revision-visual
description: Rediseña, pule o revisa una vista, un componente o una lámina de Prosecnur mirando el resultado en dos rondas. Usar cuando se pida mejorar cómo se ve algo, modernizar una pantalla o revisar una superficie antes de entregarla.
---

# Revisión visual

Resultado esperado: quien abre la vista encuentra la tarea principal sin buscarla, nada se corta ni se monta, y la pantalla parece del mismo producto que la mejor vista de su módulo.

## Punto de partida

1. Captura de antes con `/ver-ui`, a 1440x1000 y 1024x600, sobre un proyecto con datos.
2. En tres líneas: el problema, la tarea principal y lo que se conserva.
3. La mejor superficie del mismo módulo abierta al lado. De ahí salen la geometría, los controles y el tono. Para láminas, la galería de casos con código.

## Rondas

Primera: una versión completa, con sus estados (sin datos, un elemento, pocos, muchos). Se mira entera, se amplía por zonas y se corrige lo peor.

Segunda: el agente `critico-visual` recibe las capturas y el pedido original, sin explicaciones. Se corrige lo que señale y se captura de nuevo. No hay tercera ronda: lo que quede se lista.

## Medición

```bash
make ui-quick-check UI_QA_ARGS='--route <ruta> --viewport 1440x1000 --viewport 1024x600 --require-geometry --fail-on-issues'
```

Las cláusulas C1 a C5 están en `.claude/rules/interfaz.md`. Cero avisos no aprueba por sí solo: el informe separa lo conforme, lo no conforme y lo no declarado, y lo no declarado cuenta como pendiente.

La herramienta no ve estas cosas, que son las que más se corrigen. Se miran en la captura:

- botones pegados entre sí o al borde;
- ancho o alto sin usar;
- más de un botón principal, o ninguno;
- texto que cabe pero pisa a su vecino;
- un control distinto al que usa el resto del módulo.

## Entrega

Capturas de antes y después, la lista de textos nuevos, lo que quedó débil y lo que no se pudo comprobar.
