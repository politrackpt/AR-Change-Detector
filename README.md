# 🔍 AR-Change-Detector

> **Monitor XML files for changes using Playwright** 🎭  
> Designed for Portuguese Parliament's open data - triggers retrieval when resources update

## 🚀 Quick Start

```bash
npm install
npm run run                          # Monitor all resources
npm run run -- Deputados Sessoes    # Monitor specific resources
```

## 📖 Usage

### CLI Usage
```bash
# Monitor all resources
npm run run

# Monitor specific resources (resource names from URL paths)
npm run run -- Deputados Sessoes Iniciativas

# Examples of resource names:
# - Deputados (from /Cidadania/Paginas/DADeputados.aspx)
# - Sessoes (from /Cidadania/Paginas/DASessoes.aspx)
# - Iniciativas (from /Cidadania/Paginas/DAIniciativas.aspx)
```


## 🔧 API

### `XMLChangeDetector(baseUrl, resourceNames?, dataDir?)`
- `baseUrl` - Webpage containing XML links
- `resourceNames` - Array of resource names to monitor (optional, monitors all if empty)
- `dataDir` - Hash storage directory (default: `./data`)


### Resource Name Extraction
Resource names are extracted from URLs with pattern `/Cidadania/Paginas/DA<name>.aspx`:
- `DADeputados.aspx` → `Deputados`
- `DASessoes.aspx` → `Sessoes`
- `DAIniciativas.aspx` → `Iniciativas`

## How It Works

1. Navigate to Portuguese Parliament open data page
2. Discover resources (optionally filtered by provided names)
3. For each resource, discover legislatures
4. For each legislature, discover XML files
5. Stream each XML file and generate its SHA256 hash, rejecting HTTP errors
6. Compare with stored hash
7. Update if changed

XML downloads use Node.js networking; browser cookies are not forwarded.

> [!NOTE]
> Uses single browser instance for performance and only stores hashes to save disk space
