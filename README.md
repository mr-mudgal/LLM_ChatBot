<div align="center">

# ⚡ HACKER_NET — Privacy-First Local LLM ChatBot

**A sleek, terminal-inspired full-stack AI workspace powered by React, Django REST Framework, Ollama, and Microsoft Presidio PII Anonymization.**

[![React](https://img.shields.io/badge/React-18.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.1-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Django](https://img.shields.io/badge/Django_REST-Backend-092E20?style=for-the-badge&logo=django&logoColor=white)](https://www.django-rest-framework.org/)
[![Ollama](https://img.shields.io/badge/Ollama-Local_LLMs-000000?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.com/)
[![Presidio](https://img.shields.io/badge/Presidio-PII_Anonymizer-0078D4?style=for-the-badge&logo=microsoft&logoColor=white)](https://microsoft.github.io/presidio/)

[Features](#-key-facilities) • [Visual Tour](#-visual-tour) • [Architecture](#-architecture--tech-stack) • [API Reference](#-api-reference) • [Quick Start](#-quick-start) • [Roadmap](#-work-in-progress--to-do)

</div>

---

## ✨ Key Facilities

| Facility | Description |
| :--- | :--- |
| 🤖 **Multi-Model Ollama Support** | Dynamically discovers local Ollama models (`Llama3.2`, `Qwen3.5`, `Nomic-Embed-Text`, etc.) and lets you switch models on the fly from the command bar. |
| 🗂️ **Collapsible Side Chat Window** | Persistent `HISTORY` sidebar with instant session switching, **New Chat** creation, **Delete All History**, and a right-click context menu to **Rename** or **Delete** individual threads. |
| 👻 **Ghost Protocol (Incognito Mode)** | One-click switch from `HACKER_NET` to `GHOST_PROTOCOL` for encrypted, unlogged conversations that never touch chat history. |
| 🛡️ **Automatic PII Anonymization** | Every prompt is scanned and anonymized via **Microsoft Presidio** (`AnalyzerEngine` + `AnonymizerEngine`) before reaching the LLM. |
| ⚡ **Real-Time SSE Streaming** | Toggle between live Server-Sent Events (SSE) token streaming and standard request/response mode, persisted per user profile. |
| 📎 **Document Upload Popup** | Attach `.txt` and `.pdf` files directly from the command bar's popup menu for backend ingestion. |
| 🎨 **Glassmorphic Adaptive Themes** | Switch seamlessly between **Light**, **Dark**, and **System** themes inside the Settings popup menu. |
| 🔐 **JWT Auth & Auto-Logout** | Secured with `djangorestframework-simplejwt` plus automatic inactivity (6h) and session (12h) timeout protection. |

---

## 📸 Visual Tour

### 1. System Login (`SYSTEM_LOGIN`)
Glassmorphic authentication portal with JWT token issuance and user preference hydration.

![System Login Screen](docs/screenshots/01-login-screen.png)

---

### 2. Main Chat Workspace & Collapsible Side Chat Window
The `HACKER_NET` workspace features a **collapsible `HISTORY` sidebar** on the left, live connection status, markdown-rendered responses, and a bottom command bar with file upload, model selector, and send controls.

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Side Chat Window Expanded</strong><br/><br/>
      <img src="docs/screenshots/02-main-chat-light-sidebar-open.png" alt="Main Chat with Sidebar Open" />
    </td>
    <td width="50%" align="center">
      <strong>Side Chat Window Collapsed</strong><br/><br/>
      <img src="docs/screenshots/03-main-chat-sidebar-collapsed.png" alt="Main Chat with Sidebar Collapsed" />
    </td>
  </tr>
</table>

---

### 3. Settings Popup Menu & Theme Selector
Click the rotating gear icon in the top-right header to open the **Settings popup menu**, featuring a collapsible **Theme** selector (`Light`, `Dark`, `System`), **Incognito** toggle, **Stream** toggle, and **Logout**.

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Settings Popup Menu</strong><br/><br/>
      <img src="docs/screenshots/04-settings-popup-menu.png" alt="Settings Popup Menu" />
    </td>
    <td width="50%" align="center">
      <strong>Expanded Theme Submenu</strong><br/><br/>
      <img src="docs/screenshots/05-settings-theme-expanded.png" alt="Settings Theme Submenu Expanded" />
    </td>
  </tr>
</table>

---

### 4. Ghost Protocol (Incognito Mode)
Enabling **Incognito** transforms the workspace into `GHOST_PROTOCOL` (*Encrypted & unlogged*), routing prompts through `/ask_chatbot_incognito` without saving conversation history.

![Ghost Protocol Incognito Mode](docs/screenshots/07-incognito-ghost-protocol.png)

---

### 5. Interactive Popup Menus (File Upload & History Context Menu)
<table>
  <tr>
    <td width="50%" align="center">
      <strong>File Upload Popup Menu (<code>.txt</code> / <code>.pdf</code>)</strong><br/><br/>
      <img src="docs/screenshots/08-file-upload-popup.png" alt="File Upload Popup Menu" />
    </td>
    <td width="50%" align="center">
      <strong>Right-Click History Context Menu</strong><br/><br/>
      <img src="docs/screenshots/09-history-context-menu.png" alt="History Context Menu" />
    </td>
  </tr>
</table>

---

## 🏗️ Architecture & Tech Stack

```text
┌──────────────────────────┐       Vite Proxy        ┌──────────────────────────────┐
│   React + Tailwind UI    │ ──────────────────────▶ │  Django REST Framework API   │
│   (localhost:5173)       │   JWT + SSE Streaming   │  (127.0.0.1:8000)            │
└──────────────────────────┘                         │  • Presidio PII Anonymizer   │
                                                     │  • SQLite (ChatWindow/History│
                                                     └──────────────┬───────────────┘
                                                                    │ HTTP / SSE
                                                                    ▼
                                                     ┌──────────────────────────────┐
                                                     │   Local Model Runner (Flask) │
                                                     │   + Ollama (127.0.0.1:6901)  │
                                                     └──────────────────────────────┘
```

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, `lucide-react`, `react-markdown`
- **Backend:** Django, Django REST Framework, `djangorestframework-simplejwt`, SQLite
- **Privacy & NLP:** Microsoft Presidio (`presidio_analyzer`, `presidio_anonymizer`)
- **LLM Runtime:** Ollama (`ollama list`) bridged via local Flask service

---

## 🔌 API Reference

| Endpoint | Method | Auth | Description |
| :--- | :---: | :---: | :--- |
| `/login/hardcoded-login` | `POST` | Public | Authenticate and receive JWT tokens + user preferences |
| `/login/signup` | `POST` | Public | Register a new user account |
| `/login/user-profile` | `GET` / `POST` | JWT | Fetch or update `theme` and `stream_preference` |
| `/login/anonymize` | `POST` | Public | Analyze and anonymize PII in text via Presidio |
| `/models` | `GET` | JWT | List locally available Ollama models |
| `/ask_chatbot` | `POST` | JWT | Send a prompt (streaming SSE or JSON) and persist history |
| `/ask_chatbot_incognito` | `POST` | Public | Send an unlogged incognito prompt |
| `/chat_windows` | `GET` / `DELETE` | JWT | List all chat windows or clear all history |
| `/chat_window/<uuid>` | `PATCH` / `DELETE` | JWT | Rename or delete a specific chat window |
| `/chat_history/<uuid>` | `GET` | JWT | Retrieve messages for a specific chat window |
| `/upload` | `POST` | JWT | Upload `.txt` or `.pdf` files |

---

## 🚀 Quick Start

### Prerequisites
- **Python 3.10+**
- **Node.js 18+** & **npm**
- **Ollama** installed locally with at least one model pulled (e.g. `ollama pull llama3.2`)

### 1. Start the Backend (Django)
```bash
cd ChatBot
python manage.py migrate
python manage.py runserver 8000
```

### 2. Start the Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173/`** in your browser and sign in with the demo credentials:
- **Username:** `admin`
- **Password:** `admin123`

---

## 📁 Project Structure

```text
LLM_ChatBot/
├── ChatBot/                  # Django backend
│   ├── ChatBot/              # Core project settings, URLs, & LLM/upload views
│   ├── Login/                # Auth, JWT, User Profile, & Presidio anonymizer
│   └── manage.py
├── frontend/                 # React + Vite + Tailwind CSS frontend
│   ├── src/App.jsx           # Main UI, collapsible sidebar, popups, & themes
│   └── vite.config.js        # API proxy to Django (:8000)
├── docs/
│   └── screenshots/          # UI screenshots embedded in this README
└── README.md
```

---

## 🚧 Work in Progress & To-Do

> **Status:** Active development — core chat, streaming, PII anonymization, and basic file uploads are live; RAG, OCR, and multimodal/audio features are on the roadmap.

### Completed Foundations
- [x] **Multi-turn Chat Context** — Sends prior conversation history per chat window to the LLM
- [x] **Document Upload Endpoint** — Accepts `.txt` and `.pdf` uploads via `/upload`

### Upcoming / To-Do
- [ ] **OCR Integration** — Extract text from scanned PDFs and image attachments
- [ ] **RAG for Uploaded Files** — Embed, index, and retrieve chunks from uploaded documents and OCR output
- [ ] **RAG for Context Window** — Semantic retrieval over long conversation histories to stay within model token limits
- [ ] **Audio Input (Speech-to-Text)** — Microphone recording and local transcription for voice prompts
- [ ] **Audio Output (Text-to-Speech)** — Read-aloud playback for assistant responses
- [ ] **Vision / Image Input** — Send images directly to multimodal Ollama models
- [ ] **Chat Export & Config Polish** — Export conversations (Markdown / JSON) and externalize local paths to environment variables
---
<p align="center">Thank You</p>
<pre align="center">⎬coded by⎨ ⌘‣ <a href="https://github.com/mr-mudgal" style="color: green; text-decoration: none">Mr. Mudgal</a> | <a href="https://linkedin.com/in/mr-mudgal" style="color: green; text-decoration: none">LinkedIn</a><br>Code with Intent;<br>Ship with Reliability.</pre>
