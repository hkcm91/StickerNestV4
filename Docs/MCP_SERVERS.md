# MCP Servers for StickerNest

A comprehensive guide to Model Context Protocol (MCP) servers that enhance StickerNest development.

---

## Currently Installed

These MCPs are already configured in `.claude/mcp.json`:

| MCP | Type | Description |
|-----|------|-------------|
| **supabase** | Remote | Database, auth, edge functions |
| **blender** | External | 3D modeling via Blender Python API |
| **blender-vr-export** | Internal | GLB export, LOD, collision, Quest textures |
| **quest-runtime-bridge** | Internal | WebXR, controllers, hand tracking |
| **spatial-widget-transformer** | Internal | 2D→3D widgets, state sync |
| **vr-interaction-grammar** | Internal | Grab, snap, resize, gestures |
| **spatial-memory** | Internal | Positions, anchors, layouts, persistence |
| **vr-physics** | Internal | Rapier physics, collisions, raycasting |
| **haptics-library** | Internal | Haptic patterns, context-aware feedback |
| **room-composer** | Internal | Themes, lighting, decorations |
| **vr-performance-governor** | Internal | LOD, FPS, battery, culling |
| **spatial-ai-agent** | Internal | Voice commands, gesture AI |
| **passthrough-mixer** | Internal | AR blending, occlusion, portals |
| **multi-user-presence** | Internal | Avatars, voice chat, shared objects |

---

## Highly Recommended

### 1. Figma MCP (Official)

Design-to-code workflow with structured Figma data for UI components.

**Why for StickerNest:** Import widget designs directly from Figma, maintain design consistency.

```json
"figma": {
  "url": "http://127.0.0.1:3845/mcp"
}
```

**Alternative (Remote):**
```json
"figma": {
  "url": "https://mcp.figma.com"
}
```

**Links:**
- [Figma MCP Blog](https://www.figma.com/blog/introducing-figma-mcp-server/)
- [Developer Docs](https://developers.figma.com/docs/figma-mcp-server/)
- [Figma MCP Catalog](https://www.figma.com/mcp-catalog/)

---

### 2. Playwright MCP (Microsoft Official)

Browser automation through accessibility snapshots.

**Why for StickerNest:** Test widget rendering, automate E2E tests, verify VR fallbacks.

```json
"playwright": {
  "command": "npx",
  "args": ["@anthropic-ai/mcp-server-playwright"]
}
```

**Links:**
- [microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp)

---

### 3. Memory MCP (Official)

Knowledge graph-based persistent memory system.

**Why for StickerNest:** Maintain AI context across sessions, remember user preferences, widget configurations.

```json
"memory": {
  "command": "npx",
  "args": ["@anthropic-ai/mcp-server-memory"]
}
```

**Links:**
- [Official MCP Servers](https://github.com/modelcontextprotocol/servers)

---

### 4. GitHub MCP (Official)

Enhanced GitHub operations, PR management, issue tracking.

**Why for StickerNest:** Better Git workflow, automated PR creation, issue management.

```json
"github": {
  "command": "npx",
  "args": ["@anthropic-ai/mcp-server-github"],
  "env": {
    "GITHUB_TOKEN": "your-github-token"
  }
}
```

**Links:**
- [Official MCP Servers](https://github.com/modelcontextprotocol/servers)

---

### 5. Filesystem MCP (Official)

Advanced local file system operations.

**Why for StickerNest:** Manage widget assets, batch file operations, asset organization.

```json
"filesystem": {
  "command": "npx",
  "args": [
    "@anthropic-ai/mcp-server-filesystem",
    "C:/Users/Kimber/StickerNestV3-4"
  ]
}
```

**Links:**
- [Official MCP Servers](https://github.com/modelcontextprotocol/servers)

---

## Graphics & Asset Generation

### 6. Fal.ai MCP

AI image, video, and music generation using Fal.ai models.

**Why for StickerNest:** Generate sticker assets, textures, backgrounds, widget imagery.

```json
"fal": {
  "command": "uvx",
  "args": ["fal-mcp-server"],
  "env": {
    "FAL_KEY": "your-fal-api-key"
  }
}
```

**Links:**
- [raveenb/fal-mcp-server](https://github.com/raveenb/fal-mcp-server)
- [Fal.ai](https://fal.ai/)

---

### 7. SVGMaker MCP

AI-driven SVG generation and editing via natural language.

**Why for StickerNest:** Create vector stickers, icons, UI elements programmatically.

```json
"svgmaker": {
  "command": "npx",
  "args": ["svgmaker-mcp"]
}
```

**Links:**
- [GenWaveLLC/svgmaker-mcp](https://github.com/GenWaveLLC/svgmaker-mcp)

---

### 8. Aseprite MCP

Pixel art creation using the Aseprite API.

**Why for StickerNest:** Create pixel-style widget assets, retro stickers, sprite animations.

```json
"aseprite": {
  "command": "uvx",
  "args": ["aseprite-mcp"]
}
```

**Requirements:** Aseprite must be installed locally.

**Links:**
- [diivi/aseprite-mcp](https://github.com/diivi/aseprite-mcp)

---

### 9. DaVinci Resolve MCP

Video editing and color grading capabilities.

**Why for StickerNest:** Create video widget content, promotional materials, tutorials.

```json
"davinci": {
  "command": "uvx",
  "args": ["davinci-resolve-mcp"]
}
```

**Requirements:** DaVinci Resolve must be installed.

**Links:**
- [samuelgursky/davinci-resolve-mcp](https://github.com/samuelgursky/davinci-resolve-mcp)

---

## Search & Documentation

### 10. Exa MCP

AI-optimized search engine.

**Why for StickerNest:** Research APIs, find documentation, discover libraries.

```json
"exa": {
  "command": "npx",
  "args": ["exa-mcp-server"],
  "env": {
    "EXA_API_KEY": "your-exa-api-key"
  }
}
```

**Links:**
- [Exa.ai](https://exa.ai/)

---

### 11. Firecrawl MCP

Web scraping and content extraction.

**Why for StickerNest:** Extract data for widgets, scrape API documentation, gather content.

```json
"firecrawl": {
  "command": "npx",
  "args": ["firecrawl-mcp"],
  "env": {
    "FIRECRAWL_API_KEY": "your-firecrawl-api-key"
  }
}
```

**Links:**
- [Firecrawl](https://firecrawl.dev/)

---

### 12. Tavily MCP

Search engine optimized for AI agents with search and extract capabilities.

**Why for StickerNest:** Real-time data for widgets, news feeds, dynamic content.

```json
"tavily": {
  "command": "npx",
  "args": ["tavily-mcp"],
  "env": {
    "TAVILY_API_KEY": "your-tavily-api-key"
  }
}
```

**Links:**
- [Tavily](https://tavily.com/)

---

## Database & Storage

### 13. Chroma MCP

Embeddings, vector search, document storage.

**Why for StickerNest:** Semantic search for widgets, AI-powered recommendations, similarity matching.

```json
"chroma": {
  "command": "uvx",
  "args": ["chroma-mcp"]
}
```

**Links:**
- [Chroma](https://www.trychroma.com/)

---

### 14. Qdrant MCP

Vector search engine for semantic memory.

**Why for StickerNest:** Widget embeddings, content similarity, recommendation engine.

```json
"qdrant": {
  "command": "uvx",
  "args": ["qdrant-mcp"],
  "env": {
    "QDRANT_URL": "http://localhost:6333"
  }
}
```

**Links:**
- [Qdrant](https://qdrant.tech/)

---

### 15. Neo4j MCP

Graph database for relationships and memory.

**Why for StickerNest:** Widget relationships, user connections, social graphs.

```json
"neo4j": {
  "command": "uvx",
  "args": ["neo4j-mcp"],
  "env": {
    "NEO4J_URI": "bolt://localhost:7687",
    "NEO4J_USER": "neo4j",
    "NEO4J_PASSWORD": "your-password"
  }
}
```

**Links:**
- [Neo4j](https://neo4j.com/)

---

### 16. IPFS MCP

Decentralized file storage.

**Why for StickerNest:** User-generated sticker assets, decentralized widget content, permanent storage.

```json
"ipfs": {
  "command": "npx",
  "args": ["mcp-ipfs"]
}
```

**Links:**
- [alexbakers/mcp-ipfs](https://github.com/alexbakers/mcp-ipfs)

---

### 17. SQLite MCP (Official)

Local SQLite database management.

**Why for StickerNest:** Local widget data, offline storage, development databases.

```json
"sqlite": {
  "command": "npx",
  "args": ["@anthropic-ai/mcp-server-sqlite", "path/to/database.db"]
}
```

**Links:**
- [Official MCP Servers](https://github.com/modelcontextprotocol/servers)

---

## Deployment & DevOps

### 18. Cloudflare MCP (Official)

Workers, KV, R2, D1 management on Cloudflare.

**Why for StickerNest:** Edge deployment, CDN for assets, serverless functions, KV storage.

```json
"cloudflare": {
  "command": "npx",
  "args": ["@cloudflare/mcp-server"],
  "env": {
    "CLOUDFLARE_API_TOKEN": "your-cloudflare-token",
    "CLOUDFLARE_ACCOUNT_ID": "your-account-id"
  }
}
```

**Links:**
- [cloudflare/mcp-server-cloudflare](https://github.com/cloudflare/mcp-server-cloudflare)

---

### 19. AWS MCP (Official)

AWS service integration and resource management.

**Why for StickerNest:** S3 for assets, Lambda functions, CloudFront CDN.

```json
"aws": {
  "command": "uvx",
  "args": ["awslabs-mcp"],
  "env": {
    "AWS_ACCESS_KEY_ID": "your-access-key",
    "AWS_SECRET_ACCESS_KEY": "your-secret-key",
    "AWS_REGION": "us-east-1"
  }
}
```

**Links:**
- [awslabs/mcp](https://github.com/awslabs/mcp)

---

### 20. Pulumi MCP (Official)

Infrastructure-as-code operations.

**Why for StickerNest:** Manage cloud infrastructure, automate deployments.

```json
"pulumi": {
  "command": "npx",
  "args": ["@pulumi/mcp-server"]
}
```

**Links:**
- [pulumi/mcp-server](https://github.com/pulumi/mcp-server)

---

### 21. Kubernetes MCP

Kubernetes cluster management.

**Why for StickerNest:** Container orchestration, scaling, deployment management.

```json
"kubernetes": {
  "command": "uvx",
  "args": ["kubernetes-mcp-server"]
}
```

**Links:**
- [manusa/kubernetes-mcp-server](https://github.com/manusa/kubernetes-mcp-server)

---

## AI & LLM Services

### 22. Ollama MCP

Local LLM execution via Ollama.

**Why for StickerNest:** Offline AI features, local inference, privacy-focused AI widgets.

```json
"ollama": {
  "command": "uvx",
  "args": ["mcp-server-ollama-bridge"],
  "env": {
    "OLLAMA_HOST": "http://localhost:11434"
  }
}
```

**Requirements:** Ollama must be installed and running.

**Links:**
- [Ollama](https://ollama.ai/)

---

### 23. OpenAI Bridge MCP

OpenAI GPT model integration.

**Why for StickerNest:** AI-powered widgets, text generation, chat features.

```json
"openai": {
  "command": "uvx",
  "args": ["mcp-server-openai-bridge"],
  "env": {
    "OPENAI_API_KEY": "your-openai-api-key"
  }
}
```

**Links:**
- [jaspertvdm/mcp-server-openai-bridge](https://github.com/jaspertvdm/mcp-server-openai-bridge)

---

### 24. Gemini Bridge MCP

Google Gemini API access.

**Why for StickerNest:** Multi-modal AI, image understanding, alternative AI provider.

```json
"gemini": {
  "command": "uvx",
  "args": ["mcp-server-gemini-bridge"],
  "env": {
    "GOOGLE_API_KEY": "your-google-api-key"
  }
}
```

**Links:**
- [jaspertvdm/mcp-server-gemini-bridge](https://github.com/jaspertvdm/mcp-server-gemini-bridge)

---

### 25. Neurolink MCP

Multi-provider AI management (12 providers, 100+ models).

**Why for StickerNest:** Unified AI interface, model switching, cost optimization.

```json
"neurolink": {
  "command": "npx",
  "args": ["neurolink-mcp"]
}
```

**Links:**
- [juspay/neurolink](https://github.com/juspay/neurolink)

---

## Browser Automation

### 26. Browser MCP

Automates local Chrome browser interactions.

**Why for StickerNest:** Testing, scraping, automated workflows.

```json
"browser": {
  "command": "npx",
  "args": ["@anthropic-ai/mcp-server-browser"]
}
```

**Links:**
- [browsermcp/mcp](https://github.com/browsermcp/mcp)

---

### 27. Browserbase MCP

Cloud-based browser automation for web scraping.

**Why for StickerNest:** Scalable scraping, headless browser operations.

```json
"browserbase": {
  "command": "npx",
  "args": ["@browserbase/mcp-server"],
  "env": {
    "BROWSERBASE_API_KEY": "your-api-key"
  }
}
```

**Links:**
- [browserbase/mcp-server-browserbase](https://github.com/browserbase/mcp-server-browserbase)

---

## Diagram & Visualization

### 28. Mermaid MCP

AI-powered Mermaid diagram generation (22+ diagram types).

**Why for StickerNest:** Architecture diagrams, flowcharts, documentation visuals.

```json
"mermaid": {
  "command": "npx",
  "args": ["mermaid-mcp"]
}
```

**Links:**
- [Narasimhaponnada/mermaid-mcp](https://github.com/Narasimhaponnada/mermaid-mcp)

---

## Code Execution

### 29. Node Code Sandbox MCP

Docker-isolated JavaScript execution with npm support.

**Why for StickerNest:** Safe code execution for widget previews, sandboxed testing.

```json
"sandbox": {
  "command": "npx",
  "args": ["node-code-sandbox-mcp"]
}
```

**Links:**
- [alfonsograziano/node-code-sandbox-mcp](https://github.com/alfonsograziano/node-code-sandbox-mcp)

---

## 3D & Creative Tools

### 30. Maya MCP

Autodesk Maya automation for 3D animation.

**Why for StickerNest:** Professional 3D animations, character rigging, advanced modeling.

```json
"maya": {
  "command": "uvx",
  "args": ["maya-mcp"]
}
```

**Requirements:** Autodesk Maya must be installed.

**Links:**
- [PatrickPalmer/MayaMCP](https://github.com/PatrickPalmer/MayaMCP)

---

### 31. Reaper MCP

Digital audio workstation control (129 music production tools).

**Why for StickerNest:** Audio for widgets, sound effects, music generation.

```json
"reaper": {
  "command": "uvx",
  "args": ["reaper-mcp"]
}
```

**Requirements:** Reaper DAW must be installed.

**Links:**
- [TwelveTake-Studios/reaper-mcp](https://github.com/TwelveTake-Studios/reaper-mcp)

---

## Installation Priority

### Tier 1: Essential (Install First)
1. **Figma** - Design workflow
2. **Playwright** - Testing
3. **Memory** - AI context persistence
4. **GitHub** - Git operations
5. **Filesystem** - File management

### Tier 2: Asset Creation
6. **Fal.ai** - Image generation
7. **SVGMaker** - Vector graphics
8. **Aseprite** - Pixel art

### Tier 3: Data & Search
9. **Exa** - AI search
10. **Firecrawl** - Web scraping
11. **Chroma** - Vector database

### Tier 4: Deployment
12. **Cloudflare** - Edge deployment
13. **AWS** - Cloud services

### Tier 5: AI Services
14. **Ollama** - Local LLM
15. **Neurolink** - Multi-provider

---

## Complete Configuration Example

Here's a full `.claude/mcp.json` with recommended MCPs:

```json
{
  "mcpServers": {
    "supabase": {
      "url": "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF"
    },
    "blender": {
      "command": "cmd",
      "args": ["/c", "C:\\Users\\Kimber\\.local\\bin\\uvx.exe", "blender-mcp"],
      "env": {
        "BLENDER_HOST": "localhost",
        "BLENDER_PORT": "9876"
      }
    },
    "figma": {
      "url": "http://127.0.0.1:3845/mcp"
    },
    "playwright": {
      "command": "npx",
      "args": ["@anthropic-ai/mcp-server-playwright"]
    },
    "memory": {
      "command": "npx",
      "args": ["@anthropic-ai/mcp-server-memory"]
    },
    "github": {
      "command": "npx",
      "args": ["@anthropic-ai/mcp-server-github"],
      "env": {
        "GITHUB_TOKEN": "YOUR_GITHUB_TOKEN"
      }
    },
    "filesystem": {
      "command": "npx",
      "args": [
        "@anthropic-ai/mcp-server-filesystem",
        "C:/Users/Kimber/StickerNestV3-4"
      ]
    },
    "fal": {
      "command": "uvx",
      "args": ["fal-mcp-server"],
      "env": {
        "FAL_KEY": "YOUR_FAL_API_KEY"
      }
    },
    "exa": {
      "command": "npx",
      "args": ["exa-mcp-server"],
      "env": {
        "EXA_API_KEY": "YOUR_EXA_API_KEY"
      }
    },
    "cloudflare": {
      "command": "npx",
      "args": ["@cloudflare/mcp-server"],
      "env": {
        "CLOUDFLARE_API_TOKEN": "YOUR_CLOUDFLARE_TOKEN"
      }
    },
    "ollama": {
      "command": "uvx",
      "args": ["mcp-server-ollama-bridge"],
      "env": {
        "OLLAMA_HOST": "http://localhost:11434"
      }
    }
  }
}
```

---

## Resources

- [Official MCP Servers](https://github.com/modelcontextprotocol/servers)
- [MCP Registry](https://registry.modelcontextprotocol.io/)
- [Awesome MCP Servers (punkpeye)](https://github.com/punkpeye/awesome-mcp-servers)
- [Awesome MCP Servers (wong2)](https://github.com/wong2/awesome-mcp-servers)
- [MCP Protocol Docs](https://modelcontextprotocol.io/)

---

*Last updated: January 2026*
