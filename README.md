# ChemControl Pro — Controle e Simulação de Processos

Plataforma didática e interativa desenvolvida para **Engenharia Química**, reunindo ferramentas de estudo, resolução simbólica/numérica passo a passo e simulação dinâmica de sistemas de controle.

<p align="center">
<a href= "https://www.linkedin.com/in/helder-guerreiro-aa4a93123/"><img src="assets/Creator.png"></a>
</p>

> **Criador:** Helder Guerreiro  
> **Contato:** [engenhariaquimicahg@gmail.com](mailto:engenhariaquimicahg@gmail.com)

---

> **Download do Executável:** [Baixe o Software Gratuito](https://mega.nz/folder/N1hTSDjZ#swrvd4FQrsk8kzImWy4blw)

## Visão Geral do Projeto

O **ChemControl Pro** nasceu com o objetivo de tornar o aprendizado de **Controle e Simulação de Processos Químicos** mais visual, prático e acessível para estudantes, professores e profissionais da área.

A aplicação funciona tanto no **navegador (web/local)** quanto empacotada como **aplicativo desktop para Windows x64 (`.exe`)**, utilizando o modelo **BYOK (*Bring Your Own Key*)**: nenhuma chave de API do criador ou do ambiente de publicação é exposta — cada usuário configura a própria chave de inteligência artificial diretamente na interface.

---

## Módulos Disponíveis

1. **Transformada de Laplace** *(usa a chave de IA do usuário para novos cálculos)*
   - Tabela rápida de referência com pares clássicos no domínio do tempo e de Laplace.
   - Exemplos prontos resolvidos (funcionam offline, sem chave de IA).
   - Solucionador interativo para Transformada Direta ($t \to s$) e Inversa ($s \to t$) com explicação passo a passo e renderização LaTeX via KaTeX.

2. **Identificação de Sistemas** *(100% offline, sem necessidade de chave de IA)*
   - Modelo de 1ª ordem com tempo morto (**FOPDT**) pelo **Método de Smith**, com parâmetros interativos ($t_0$, $V_i$, $V_f$) e magnitude fixa $\Delta U = 5{,}0$.
   - Identificação de sistemas subamortecidos de **2ª ordem** ($y_{\max}$, $y_\infty$, $t_p$, $\Delta U$).
   - Gráficos sincronizados de entrada $U(t)$ e resposta $Y(t)$ com rótulos em primeiro plano e equacionamento passo a passo.

3. **Diagramas & Estabilidade** *(100% offline, sem necessidade de chave de IA)*
   - Ambiente interativo para construção e análise de **diagramas de blocos**.
   - Ferramenta de análise de **estabilidade** (ex.: critério de Routh-Hurwitz).

4. **Modelagem Matemática** *(usa a chave de IA do usuário para novas deduções)*
   - Dedução analítica completa em 8 etapas (**a → h**): verificação de linearidade, expansão por série de Taylor multivariável, substituição, variáveis de desvio, simplificação em regime permanente, constantes lineares, forma canônica ($\tau$ e $K$) e Transformada de Laplace.
   - Suporte a equações secundárias e parâmetros numéricos com casos de estudo prontos (CSTR 2ª ordem, CSTR numérico, tanque de nível e tanque térmico).

---

## Privacidade e Configuração de IA (Modelo BYOK)

Este aplicativo **não inclui nem publica** nenhuma chave de API de IA. Para utilizar os recursos generativos dos **Módulos 1 e 4**:

1. Clique no botão **Configurar IA** localizado no canto superior direito da barra de navegação (ao lado de **Criador: Helder Guerreiro**).
2. Escolha seu provedor de preferência:
   - **Google Gemini** *(recomendado)* — [Obter chave no Google AI Studio](https://aistudio.google.com/apikey)
   - **OpenAI** — [Obter chave na OpenAI Platform](https://platform.openai.com/api-keys)
   - **DeepSeek** — [Obter chave na DeepSeek Platform](https://platform.deepseek.com/api_keys)
   - **Groq** — [Obter chave no Groq Console](https://console.groq.com/keys)
   - **OpenRouter** — [Obter chave no OpenRouter](https://openrouter.ai/keys)
3. Selecione o modelo desejado e cole sua chave API.
4. *(Opcional)* Clique em **Testar Conexão** para validar imediatamente sua chave e o modelo escolhido.
5. Por padrão, a chave permanece apenas na sessão atual (`sessionStorage`). Marque **Lembrar neste dispositivo** apenas se desejar mantê-la salva no `localStorage` do seu próprio navegador.
6. Clique em **Salvar e Usar**. Você pode alterar ou clicar em **Remover Chave** a qualquer momento.

### Garantias de segurança
- A chave do usuário **nunca é gravada em servidor ou banco de dados**; ela trafega apenas por cabeçalho HTTP (`X-User-AI-Key`) na requisição de cálculo.
- O servidor utiliza apenas uma **lista fixa de endpoints HTTPS oficiais** dos provedores suportados.
- O servidor não lê `GEMINI_API_KEY` do ambiente em tempo de execução.
- Na versão desktop (Electron Win64x), o servidor interno escuta exclusivamente em `127.0.0.1` (localhost) com `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true`.
- As expressões LaTeX renderizadas via KaTeX usam `trust: false` e escape HTML em fallbacks textuais.

---

## Tela de Boas-Vindas

Sempre que o aplicativo é aberto, uma tela de boas-vindas apresenta o **ChemControl Pro**, resume os quatro módulos e exibe os dados do criador (**Helder Guerreiro**) com e-mail de contato (`engenhariaquimicahg@gmail.com`) e botão de cópia rápida. O usuário entra no aplicativo exclusivamente ao clicar em **Entrar no App**.

---

## Estrutura do Projeto

```text
.
├── .github/workflows/
│   └── build-win.yml        # Workflow GitHub Actions para compilar Win64x (.exe)
├── electron/
│   ├── main.cjs             # Processo principal Electron (sobe servidor local seguro)
│   └── preload.cjs          # Script preload isolado (contextBridge)
├── src/
│   ├── components/
│   │   ├── AIConfigModal.tsx        # Modal de configuração da chave API do usuário
│   │   ├── WelcomeSplash.tsx        # Tela temporária de boas-vindas
│   │   ├── LaplaceModule.tsx        # Módulo 1: Transformada de Laplace
│   │   ├── SmithModule.tsx          # Módulo 2: Identificação (FOPDT / 2ª ordem)
│   │   ├── DiagramsModule.tsx       # Módulo 3: Diagramas & Estabilidade
│   │   ├── BlockDiagramWorkbench.tsx
│   │   ├── StabilityWorkbench.tsx
│   │   ├── ModelingModule.tsx       # Módulo 4: Modelagem Matemática (a → h)
│   │   └── MathText.tsx             # Renderizador KaTeX seguro
│   ├── contexts/
│   │   └── AIConfigContext.tsx      # Estado e persistência local da chave BYOK
│   ├── utils/
│   │   ├── diagramRouter.ts
│   │   └── latexSanitizer.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── types.ts
├── electron-builder.yml     # Configuração de empacotamento Windows x64 (NSIS + Portable)
├── server.ts                # Proxy Express BYOK + servidor estático SPA
├── vite.config.ts
├── tsconfig.json
└── package.json
```

---

## Executando Localmente (Desenvolvimento)

### Pré-requisitos
- **Node.js 20+** (recomendado: **Node.js 22 LTS**)
- **npm 10+**

### Passos
```bash
# 1. Clone o repositório
git clone https://github.com/SEU-USUARIO/chemcontrol-pro.git
cd chemcontrol-pro

# 2. Instale as dependências
npm install

# 3. Inicie o servidor de desenvolvimento
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no navegador.

---

## Teste de Qualidade e Build Web/Servidor

Antes de publicar ou compilar para Windows, execute o pipeline completo de verificação:

```bash
# Verificação de tipos TypeScript
npm run lint

# Build de produção (frontend Vite + servidor Node bundled em dist/server.cjs)
npm run build

# Execução combinada (qualidade + build)
npm run quality

# Iniciar o build de produção localmente
NODE_ENV=production npm start
```

No Windows (PowerShell):
```powershell
$env:NODE_ENV="production"; npm start
```

Endpoint de saúde do servidor:
- `GET /api/health` → retorna `{ "status": "ok", "app": "ChemControl Pro", "mode": "byok" }`

---

## Guia de Compilação para Windows x64 (Win64x)

O projeto já está configurado com **Electron + Electron Builder** para gerar tanto o **instalador NSIS** quanto a versão **portátil (`.exe`)** para **Windows 64 bits (`x64`)**.

### Opção 1: Compilar localmente no Windows x64

```bash
# 1. Instale as dependências do projeto
npm install

# 2. Instale as ferramentas de empacotamento desktop (somente para build)
npm install --save-dev electron@^35.0.0 electron-builder@^26.0.12

# 3. Gere instalador + versão portátil em release/
npm run build:win
```

Comandos específicos:
- Apenas instalador NSIS: `npm run build:win:installer`
- Apenas executável portátil: `npm run build:win:portable`

Os executáveis gerados ficarão na pasta `release/`:
- `ChemControl Pro-1.0.0-nsis-win-x64.exe` *(instalador com atalho na Área de Trabalho e Menu Iniciar)*
- `ChemControl Pro-1.0.0-portable-win-x64.exe` *(execução direta, sem instalação)*

> **Observação:** Os usuários finais do `.exe` **não precisam** ter Node.js instalado. O processo Electron executa o servidor interno compilado (`dist/server.cjs`) diretamente usando `ELECTRON_RUN_AS_NODE=1`.

### Opção 2: Compilar automaticamente via GitHub Actions (recomendado)

O arquivo [`.github/workflows/build-win.yml`](.github/workflows/build-win.yml) compila o projeto em um runner oficial `windows-latest`:

- **Execução manual:** no GitHub, acesse **Actions → Build Win64x (ChemControl Pro) → Run workflow** e baixe o artefato `ChemControl-Pro-win-x64`.
- **Release automática por tag:**
  ```bash
  git tag v1.0.0
  git push origin v1.0.0
  ```
  Os executáveis `.exe` serão anexados automaticamente à Release criada no GitHub.

### Ícone personalizado (opcional)

<img src="assets/icon.ico"></a>

Para usar um ícone `.ico` personalizado (`256x256`) no executável do Windows, salve-o em `build/icon.ico` e adicione `icon: build/icon.ico` dentro da seção `win:` do arquivo `electron-builder.yml`.

---

## Tecnologias Utilizadas

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 4, Lucide React, Recharts, KaTeX, Motion
- **Backend / Proxy Local:** Node.js, Express 4, `@google/genai`, esbuild, dotenv
- **Empacotamento Desktop (Win64x):** Electron + Electron Builder (NSIS & Portable)

---

## Licença e Contato

Distribuído sob a licença **MIT**.

Dúvidas, sugestões de melhoria ou contribuições:  
**Helder Guerreiro** — [engenhariaquimicahg@gmail.com](mailto:engenhariaquimicahg@gmail.com)
