# CONTRADICTIONS AND TENSIONS

## Contradicciones detectadas

- [verified] El backlog histórico marca sprints como “completados” aunque el repo todavía conserva bloqueadores de prod:
  - auth no profesional,
  - build con `ignoreBuildErrors`,
  - validación local no reproducible.
- [verified] El producto se describe como enterprise/local-first multi-device, pero `prisma/schema.prisma` sigue centrado en `sqlite` y el release path no está cerrado.
- [verified] El dominio ya migró conceptualmente a `Resource`, pero varias rutas siguen bajo `bookmarks`.
- [verified] El README anterior prometía scaffold moderno, no Petlacalli.

## Tensiones sistémicas

- Velocidad de feature vs. hardening de release.
- Semántica heredada (`bookmark`) vs. modelo canónico (`resource`).
- Local-first ambicioso vs. disciplina incompleta de staging/migrations/observability.

## Hipótesis de resolución

- Resolver primero autenticación, toolchain reproducible y gates de build.
- Tratar el siguiente tramo como “production hardening program”, no como expansión de features.
- Mantener compatibilidad legada de nombres solo como capa transitoria.

## No sistémicas

- No se detectaron secretos obvios en texto plano en el árbol auditado.

---

Metadata:
- Confidence: high
- Verification status: static-analysis
- Last updated: 2026-06-03
