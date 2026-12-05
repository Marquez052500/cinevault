#  Cinema Vault

Plataforma web de catalogación, registro y análisis técnico cinematográfico diseñada con una estética de monitor de referencia y suite de postproducción. Permite gestionar una bóveda personal de películas y evaluar cada obra a través de cinco ejes técnicos clave: **Fotografía, Guion, Sonido, Dirección y Ritmo**.

---

## Características Principales

- **Bóveda Activa y Registro de Rollos:** Catálogo personal con historial de visionados, duraciones acumuladas, revisionados (*rewatches*), pósteres y metadatos enriquecidos.
- **Sala de Telemetría:** Panel estadístico con radiografía de tiempos, promedios técnicos globales, rankings ponderados de directores y directores de fotografía (DoP), distribución por géneros, países de origen y décadas interactivas.
- **Editing Suite Lab:**
  - **Radar Técnico vs. Bóveda:** Comparación visual de 5 ejes entre la película seleccionada y el promedio histórico del archivo.
  - **Duplas Cinematográficas Recurrentes:** Detección automática de colaboraciones frecuentes entre dirección, fotografía y reparto.
  - **Comparador Split-Screen A / B:** Enfrentamiento técnico cara a cara entre dos películas del archivo.
  - **Reparto Más Recurrente:** Seguimiento de intérpretes con mayor presencia y promedio técnico en la bóveda.
- **Importación y Exportación:** Soporte para carga masiva de registros en formato JSON y respaldo del archivo.

---

## Stack Tecnológico

- **Framework & Lenguaje:** Next.js (App Router), React, TypeScript
- **Estilos & Animaciones:** Tailwind CSS, Framer Motion, Lucide Icons
- **Base de Datos & Autenticación:** Supabase (PostgreSQL)
- **Metadatos Cinematográficos:** TMDB API (pósteres, elenco, países de producción y fichas técnicas)
- **Despliegue & Control de Versiones:** Vercel, Git & GitHub




