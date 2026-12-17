# 🔍 AR-Change-Detector

> **Monitor XML files for changes using Playwright** 🎭  
> Designed for Portuguese Parliament's open data - triggers retrieval when resources update

## 🚀 Quick Start

```bash
npm install
npm run run                          # Monitor all resources
npm run default                      # Monitor initiatives of current legislature
```

## 📖 Usage

```bash
# Monitor all resources
npm run run

# Monitor specific resources
npm run run -- Deputados
npm run run -- Deputados Sessoes Iniciativas

# Monitor specific legislatures for specific resources
npm run run -- InformacaoBase Iniciativas --leg I,II,VI
npm run run -- InformacaoBase --leg XV,XVI,XVII
```

### Legislature Filtering

You can filter which legislatures to scrape using the `--leg` flag followed by comma-separated Roman numerals:

```bash
# Monitor only legislatures I, II, and VI for InformacaoBase and Iniciativas
npm run run -- InformacaoBase Iniciativas --leg I,II,VI

# Monitor only the most recent legislatures (XV, XVI, XVII) for all resources
npm run run -- --leg XV,XVI,XVII

# Monitor legislature XV only for InformacaoBase
npm run run -- InformacaoBase --leg XV
```

## Available Resources

Based on the URL pattern `/Cidadania/Paginas/DA<name>.aspx`:

- **InformacaoBase** - From `DAInformacaoBase.aspx`
- **Deputados** - From `DADeputados.aspx`
- **Sessoes** - From `DASessoes.aspx`
- **Iniciativas** - From `DAIniciativas.aspx`
- **Comissoes** - From `DAComissoes.aspx`
- **Intervencoes** - From `DAIntervencoes.aspx`
- **Votos** - From `DAVotos.aspx`
