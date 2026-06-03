# Product

## Register

product

## Users

Personas que capturan y organizan recursos durante el trabajo, estudio o investigación: desarrolladores, builders, personas que curan referencias, y usuarios avanzados que guardan enlaces, videos, repositorios, notas, espacios de trabajo y secretos locales.

Usan el producto en contextos de alta fricción cognitiva, normalmente con varias pestañas abiertas, poco tiempo y necesidad de capturar rápido sin perder el hilo. La tarea principal no es solo guardar enlaces, sino convertir recursos dispersos en una base recuperable y ordenada.

## Product Purpose

Petlacalli existe para centralizar recursos vivos en un sistema local-first y device-first que permita capturar, clasificar, recuperar y reutilizar información sin depender del navegador abierto todo el tiempo.

El éxito del producto se ve cuando el usuario puede:
- Capturar un recurso desde el clipboard o desde la extensión sin fricción.
- Clasificarlo como un tipo real de recurso, no solo como URL.
- Enviarlo a una colección, espacio o estado específico.
- Guardar secretos de forma cifrada localmente.
- Recuperar lo guardado con rapidez desde paneles compactos, dashboard y vista flotante.

## Brand Personality

Precisa, confiable, sobria.

La interfaz debe sentirse como una herramienta seria para organizar conocimiento, no como una app ornamental. La sensación buscada es de control, claridad y velocidad, con suficiente densidad para usuarios avanzados y suficiente orden para no volverse ruidosa.

## Anti-references

No debe parecer:
- Un dashboard SaaS genérico con tarjetas repetidas y métricas decorativas.
- Un bookmark manager que trata todo como enlaces planos.
- Una UI sobrecargada con glassmorphism, gradientes de texto o adornos vacíos.
- Un producto juguetón o “consumer cute” que sacrifica precisión por simpatía.
- Una interfaz donde los secretos o recursos privados se vean en claro por defecto.

## Design Principles

1. Resource-first, not link-first: cada captura debe poder tener tipo, propiedades y destino propio.
2. Fast capture, deep structure: entrada rápida por clipboard, metadata y shortcuts, con organización progresiva después.
3. Local privacy by default: los secretos deben almacenarse cifrados y ser visibles solo bajo desbloqueo explícito.
4. Dense but legible: alta densidad de información sin perder jerarquía, escaneo rápido ni legibilidad.
5. Consistent vocabulary: mismas acciones, mismos nombres y mismos estados en modal, flotante, side panel y dashboard.

## Accessibility & Inclusion

Objetivo mínimo: WCAG AA.

Requisitos clave:
- Navegación completa por teclado.
- Tooltips y labels accesibles para iconos sin texto.
- Contraste suficiente en estados activos, deshabilitados y de ayuda.
- Respeto por `prefers-reduced-motion`.
- Estados visibles de foco, carga, éxito y error.
- Touch targets razonables en superficies táctiles.
- Bóveda de secretos protegida por desbloqueo explícito y sin mostrar contenido en claro por defecto.
