# Petlacalli Companion Extension

Una sola extension para Chrome/Edge que incluye:
- Superficie unica `capture.html` para popup y side panel.
- Captura rapida con tabs `Captura`, `Avanzado`, `Config`.
- Shortcut configurable por usuario (`chrome://extensions/shortcuts`).

## Instalacion local

1. Descomprime el paquete o abre esta carpeta.
2. En Chrome o Edge entra a `chrome://extensions` o `edge://extensions`.
3. Activa `Developer mode`.
4. Usa `Load unpacked` y selecciona esta carpeta.
5. Abre `Options` de la extension y configura la URL de tu Petlacalli.

## Flujo

- Toma la pestana activa.
- Permite ajustar titulo, etiquetas, tipo de recurso y notas.
- Permite elegir coleccion y espacio desde catalogo real (no por ID manual).
- Puede guardar archivado o en `leer despues` y agregar al espacio en el mismo flujo.
- Hace `POST` a `/api/bookmarks` en tu app.
- Si se selecciona espacio, hace `POST` adicional a `/api/space-items`.
- Puede abrir la app principal con un clic.
- Popup y side panel usan exactamente la misma UI para evitar desalineacion.

## Limitaciones

- La instalacion directa desde una web no es posible sin publicar en la tienda del navegador.
- Safari y Firefox requeririan empaquetado y ajustes adicionales.
