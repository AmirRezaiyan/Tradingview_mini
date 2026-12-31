# TradingView Mini

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

TradingView Mini es un espacio de trabajo de gráficos desarrollado con React, Django REST Framework y Lightweight Charts. Incluye datos de mercado para criptomonedas y divisas, indicadores técnicos, herramientas de dibujo, favoritos locales y notas compartidas.

## Funciones

- Gráficos de velas para mercados de criptomonedas mediante Binance.
- Datos Forex mediante Twelve Data (requiere una clave API).
- Intervalos: 1m, 5m, 15m, 30m, 1h, 4h, 1d, 1w y 1M.
- Indicadores RSI, MACD, SMA y EMA.
- Herramientas de dibujo: líneas de tendencia, líneas horizontales, rectángulos, Fibonacci y pincel.
- Favoritos y dibujos guardados localmente en el navegador.
- Notas visibles para todos los usuarios del mismo backend; solo el navegador que creó una nota puede editarla o eliminarla.

## Requisitos

- Python 3.10 o posterior.
- Node.js 20.19+ o 22.12+.
- npm.

## Inicio local

Consulta la [guía principal en inglés](README.md) para obtener las instrucciones completas. Resumen:

1. Crea y activa un entorno virtual dentro de `backend/`.
2. Instala `backend/requirements.txt`, copia `backend/.env.example` a `backend/.env` y ejecuta las migraciones.
3. Inicia Django en `http://127.0.0.1:8000`.
4. En otra terminal, instala las dependencias de `frontend/`, copia `frontend/.env.example` a `frontend/.env.local` e inicia Vite con `npm run dev`.

Para Forex, configura `TWELVEDATA_KEY` en `backend/.env`. Los datos de mercado de Binance no requieren una clave en la configuración predeterminada.

## Notas y almacenamiento del navegador

Las notas son compartidas y visibles para quienes usan el mismo backend. La propiedad anónima se basa en un token aleatorio guardado en el almacenamiento local del navegador: solo ese navegador puede editar o eliminar sus notas. Borrar los datos del sitio o cambiar de perfil de navegador implica perder el acceso a esas operaciones. Este mecanismo no equivale a cuentas de usuario y no debe utilizarse para información confidencial.

Los favoritos, dibujos y el token de propiedad también dependen del almacenamiento del navegador.

## Validación

Desde `frontend/`: `npm test`, `npm run lint` y `npm run build`.

Desde `backend/`: `python manage.py check` y `python manage.py test`.

## Licencia

Este proyecto está publicado bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE) para ver el texto completo de la licencia.
