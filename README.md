# Garagem 3D — Personalizador Automotivo 3D

Estúdio interativo de personalização automotiva em **3D** rodando direto no navegador, construído com **React 19**, **TypeScript**, **Three.js** e **Tailwind CSS v4**. Visualize, personalize e fotografe carros icônicos do cenário automotivo brasileiro em tempo real com iluminação de estúdio, reflexos realistas e câmera orbital fluida.

---

## Modelos Incluídos

| Modelo | Ano / Geração | Categoria |
| --- | --- | --- |
| **VW Gol G5** | 2010 | Hatch Compacto |
| **VW Golf MK7 GTI** | 2016 | Hot Hatch |
| **Honda Civic G10** | 2020 | Sedã Esportivo |
| **Chevrolet Onix RS** | 2023 | Hatch Esportivo |

Cada veículo é construído proceduralmente em Three.js com carroceria esculpida, faróis e lanternas detalhados, vidros com reflexo, pinças e discos de freio, além de 10 zonas independentes para envelopamento.

---

## Recursos de Personalização 3D

- **Pintura da Carroceria**: seletor de cor livre e paleta automotiva com 4 acabamentos PBR (`Brilhante`, `Metálico`, `Fosco` e `Perolizado`).
- **Envelopamento por Peça (10 zonas independentes)**: aplique acabamentos `Original`, `Black Piano`, `Preto Fosco`, `Fibra de Carbono`, `Grafite` ou `Detalhe Vermelho` separadamente em:
  - Boca frontal (`frontMouth`)
  - Para-choque dianteiro (`frontBumper`)
  - Front Lip / Spoiler dianteiro (`frontLip`)
  - Capô (`hood`)
  - Teto (`roof`)
  - Retrovisores (`mirrors`)
  - Coluna B (`bPillar`)
  - Saias laterais (`sideSkirts`)
  - Difusor / Traseira inferior (`rearLower`)
  - Aerofólio (`spoiler`)
- **Rodas & Freios**: 4 estilos de rodas 3D (`VW 5 Raios`, `BBS Mesh`, `Orbital` e `Concave Sport`) com cor customizável das rodas e das pinças de freio.
- **Suspensão**: ajuste contínuo de altura (de original a rebaixado) atuando diretamente sobre a carroceria em relação às rodas.
- **Vidros & Iluminação**: controle de transparência do **Insulfilm** (do vidro claro de fábrica ao **G5** escuro), **máscara negra** nos faróis, **lanterna fumê** e acionamento de faróis/lanternas acesos.
- **Placa Mercosul Personalizada**: geração dinâmica em canvas 2D com padrão Mercosul Brasil aplicada em tempo real na dianteira e traseira do carro.
- **Estúdio & Câmera**: 6 presets de câmera com transição suave (`3/4 Dianteira`, `3/4 Traseira`, `Frente`, `Traseira`, `Lateral` e `Topo`), rotação automática e captura de screenshot em PNG.

---

## Tecnologias Utilizadas

- **React 19** + **TypeScript 5.8**
- **Three.js** (renderização PBR, `PMREMGenerator` + `RoomEnvironment`, sombras suaves `PCFSoftShadowMap`, tone mapping `ACESFilmic`)
- **Vite 6**
- **Tailwind CSS v4**
- **Lucide React**

---

## Como Rodar Localmente

### Pré-requisitos
- **Node.js 20+** e **npm**

### Passo a passo

```bash
# 1. Acesse o diretório do projeto
cd carro-3d-customizer

# 2. Instale as dependências
npm install

# 3. Inicie o servidor de desenvolvimento
npm run dev
```

Abra o endereço exibido no terminal (normalmente `http://localhost:5173`).

### Build de Produção e Preview

```bash
# Compila e verifica tipos (tsc --noEmit) + gera bundle otimizado em dist/
npm run build

# Visualiza o build de produção localmente
npm run preview
```

---

## Deploy Automático (GitHub Pages)

O projeto já inclui o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) configurado para publicar automaticamente a pasta `dist/` no **GitHub Pages** a cada push na branch `main` (ou via execução manual em *Actions*). No repositório do GitHub, basta habilitar **Settings → Pages → Source: GitHub Actions**.
