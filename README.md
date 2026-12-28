# ThreatLens

A 3D media-authenticity, static-file forensics, URL safety, and local studio workbench built with React, Three.js (`@react-three/fiber` + `@react-three/drei`), Motion, Lenis smooth scroll, and Tailwind CSS.

## Features
- **Media Detector (`/detect`)**: On-device image & video authenticity heuristics (entropy, sharpness, noise uniformity, RGB correlation, temporal frame agreement).
- **Static File & URL Analyzer (`/analyze`)**: SHA-256 hashing, magic-byte & entropy checks, embedded string/URL extraction, **Document AI-Text Heuristic (%)** for `.pdf`/`.docx`/`.txt`/`.md`, and **Link / URL Safety Checker**.
- **Local Studios**: Procedural Image Concept Studio (`/generate/image`), Video Concept Studio (`/generate/video`), and Local Text-to-Speech (`/tts`).
- **History & Dashboard (`/history`, `/dashboard`, `/report/:id`)**: Local browser persistence with detailed forensic reports.

## Quick Start (Windows)
Double-click `start.bat` or run:
```bash
npm install
npm run dev
```
