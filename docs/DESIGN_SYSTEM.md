# Design System — FDE SAP Toolkit 2027 (v2.0)

## 1. Identidad Visual y Tokens Cromáticos
- **Navegación lateral**: Azul marino profundo (`#0A192F` base, `#112240` superficie elevada, `#1E3A5F` borde activo) con texto claro (`#E2E8F0`) y acento cian (`#22D3EE`).
- **Superficies de trabajo (Modo Claro)**:
  - Fondo canvas: `#F8FAFC` (`--bg-canvas`)
  - Superficie primaria: `#FFFFFF` (`--bg-surface`)
  - Superficie secundaria: `#F1F5F9` (`--bg-subtle`)
  - Texto primario: `#0F172A` (`--text-primary`) — contraste ≥ 15:1
  - Texto secundario: `#475569` (`--text-secondary`) — contraste ≥ 7:1 (WCAG AAA/AA)
- **Superficies de trabajo (Modo Oscuro)**:
  - Fondo canvas: `#071120`
  - Superficie primaria: `#0F1D32`
  - Superficie secundaria: `#162640`
  - Texto primario: `#F1F5F9`
  - Texto secundario: `#94A3B8`
- **Acentos semánticos**:
  - Primario (Acción): Azul eléctrico `#2563EB`
  - Inteligencia / Contexto: Cian `#0891B2`
  - Verificado / Aprobado: Esmeralda `#059669`
  - Hipótesis / Pendiente / Demo: Ámbar `#D97706`
  - Contradicción / Bloqueo: Carmesí `#E11D48`

## 2. Tipografía y Espaciado
- **Sans-serif UI**: `'Inter', system-ui, -apple-system, sans-serif` (tamaño base 14px, micro-etiquetas mínimas 11px-12px para legibilidad).
- **Monospace Técnico**: `'JetBrains Mono', ui-monospace, monospace` para IDs de trazabilidad (`REQ-`, `FND-`, `ALT-`, `EVD-`, `UAT-`).
- **Accesibilidad**: `:focus-visible` de 2px azul/cian en todos los controles interactivos, contraste WCAG 2.2 AA, landmarks semánticos (`<aside>`, `<main>`, `<header>`, `<nav>`), etiquetas explícitas y soporte completo de teclado (`Ctrl+K` para Command Palette, `Escape` para cerrar modales).
