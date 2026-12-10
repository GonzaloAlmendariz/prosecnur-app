# Prueba de liquid glass

Pantalla de Monitoreo armada con los componentes de [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT) tal como los entrega su skill: React 19, Tailwind 4 y UI SDK. `src/components/liquid-glass/` es copia exacta del commit 476bd84 de ese repositorio y no se edita.

No forma parte de la app: es un proyecto aparte para comparar el efecto.

```bash
pnpm install
pnpm dev      # o pnpm build para el estático en dist/
```

## Cambio local a la librería

`components/liquid-glass/` es copia literal salvo un ajuste pedido para atenuar el bisel de los controles:
`setGlassControlOptics()` en `glass-layer.tsx` (óptica por defecto de los controles sin óptica propia),
que `glass-popup.tsx` aplica también al control de Select y Popover. Se fija en `src/main.tsx`.
