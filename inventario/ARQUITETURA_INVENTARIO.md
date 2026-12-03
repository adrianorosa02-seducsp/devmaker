# Arquitetura do Módulo de Inventário, Auditoria Diária e Termos Online

**Projeto:** Escola do Futuro (`devmaker` + `devprovas`)  
**Status:** Especificação alinhada — pronto para implementação  
**Padrão Front-end:** SPA em `cadastros/` (`index.html`, `style.css`, módulos HTML + JS em IIFE)  
**Back-end Alvo:** API FastAPI (`https://geduc.inetz.com.br` / repositório `devprovas`)

---

## 1. Visão Geral dos Módulos

O módulo será integrado à sidebar de `cadastros/index.html` sob a categoria **Inventário & Auditoria**, composto por 3 telas internas (SPA) e 1 página dedicada para assinatura externa/mobile:

1. **Equipamentos & QR Codes** (`cadastros/inventario_equipamentos.html` + `.js`)
   - CRUD de equipamentos baseado nas colunas de `inventario/equipamentos.md`:
     - `sn` (Número de Série — identificador único/QR)
     - `numero` (Patrimônio / Número interno, ex: `01`)
     - `tipo` (ex: `Notebook Positivo`)
     - `nota_fiscal`
     - `curso`
     - `local` (local atual)
     - `local_padrao` (sala/armário de origem)
     - `user_aluno`
     - `user_auditor`
     - `auditar_diario` (`boolean` — aceita `"S"`/`true` na importação)
     - `status` (`disponivel`, `emprestado`, `manutencao`, `ocorrencia`)
   - Importação em lote via CSV/TSV (compatível com `equipamentos.md`).
   - Geração e impressão de **etiquetas com QR Code** (codificando o `sn` do equipamento).

2. **Auditoria Diária — Mobile / QR Code** (`cadastros/inventario_auditoria.html` + `.js`)
   - **Seleção inicial:** O auditor escolhe `Local` (`local_padrao`) e/ou `Tipo` de equipamento.
   - **Carregamento da lista (`auditar_diario = true`):**
     - **Seção 1 — Pendentes de Conferência Física:** Equipamentos que devem estar fisicamente no local.
     - **Seção 2 — Em Uso Externo / Alocados por Solicitação (Separada):** Equipamentos vinculados a um termo ativo (ex: `OT`, `Evento`, `Aula`), exibindo selo/tag com finalidade, responsável e previsão de devolução. Não exigem bipagem física.
   - **Conferência 1 a 1:**
     - Leitor de **QR Code pela câmera do celular** (`html5-qrcode`) + campo de entrada manual por `SN`/`Número` (plano B).
     - Ao ler um QR Code válido, o item é marcado como `OK` na API e **removido imediatamente da lista de pendentes** (com feedback visual e sonoro).
   - **Finalização & Termo de Ocorrência:**
     - Se a lista de pendentes físicos estiver vazia (0 itens), a auditoria é encerrada como **Concluída (100%)**.
     - Se restarem itens na lista de pendentes ao finalizar, significa ausência física: o sistema exibe os itens faltantes e abre o fluxo de **Termo de Ocorrência** pré-preenchido (auditor, data/hora, local, lista de equipamentos ausentes e observação).

3. **Solicitações, Empréstimos e Devoluções** (`cadastros/inventario_emprestimos.html` + `.js`)
   - Permite selecionar **múltiplos equipamentos** em um único termo (1:N), por busca, checklist ou leitura de QR Code.
   - Campos: finalidade (`OT`, `Evento`, `Professor/Aula`, `Manutenção`), local de destino, data/hora de retirada, data prevista de devolução, nome e e-mail do responsável.
   - Gera **link único do Termo Online** (copiável / compartilhável via WhatsApp / QR Code).
   - Painel de **Devolução** (baixa total ou parcial dos equipamentos do termo).

4. **Assinatura Digital do Termo Online** (`cadastros/termo_assinatura.html` + `.js`)
   - Página responsiva acessível via token único (`?token=...`).
   - Exibe o texto do termo de responsabilidade e a tabela completa dos equipamentos vinculados.
   - **Autenticação e Assinatura via Google Workspace SEDUC:**
     - Utiliza Google Identity Services (OAuth2 / Sign-In) com o **Google Client ID** já configurado pela escola.
     - **Domínios institucionais permitidos:** `@prof.educacao.sp.gov.br` e `@servidor.educacao.sp.gov.br` (validados no front-end e obrigatoriamente no back-end via verificação do `id_token` JWT).
     - Registra `nome`, `email`, `sub` (ID Google), `data_hora_assinatura`, `ip_origem` e `hash_sha256` do conteúdo do termo.
     - Disponibiliza comprovante com opção de impressão/PDF.

---

## 2. Modelo de Dados (Back-end FastAPI / PostgreSQL)

### `equipamentos`
| Campo | Tipo | Descrição |
|---|---|---|
| `id` | UUID (PK) | Identificador interno |
| `escola_id` | UUID (FK) | Escola vinculada |
| `sn` | VARCHAR (Unique) | Número de série / conteúdo do QR Code |
| `numero` | VARCHAR | Número patrimonial/identificação (ex: `01`) |
| `tipo` | VARCHAR | Categoria/modelo (ex: `Notebook Positivo`) |
| `nota_fiscal` | VARCHAR (Nullable) | Número da NF |
| `curso` | VARCHAR (Nullable) | Curso vinculado |
| `local` | VARCHAR | Localização atual |
| `local_padrao` | VARCHAR | Local de origem esperado na auditoria |
| `alunos_responsaveis` | JSONB | Alunos fixos por turno (`manha`, `tarde`, `noite`) vinculados por `ra` e `nome` |
| `user_auditor` | VARCHAR (Nullable) | Último auditor |
| `auditar_diario` | BOOLEAN | Se entra na rotina de auditoria diária |
| `status` | VARCHAR | `disponivel` \| `emprestado` \| `manutencao` \| `ocorrencia` |

### `solicitacoes_termo` (1:N com `solicitacao_itens`)
| Campo | Tipo | Descrição |
|---|---|---|
| `id` | UUID (PK) | ID da solicitação |
| `escola_id` | UUID (FK) | Escola |
| `protocolo` | VARCHAR (Unique) | Código legível (ex: `TERM-2026-0001`) |
| `token_assinatura` | VARCHAR (Unique) | Token do link de assinatura |
| `finalidade` | VARCHAR | `OT` \| `Evento` \| `Aula` \| `Outro` |
| `descricao_uso` | TEXT | Detalhes do evento/OT |
| `local_destino` | VARCHAR | Onde os equipamentos serão usados |
| `responsavel_nome` | VARCHAR | Nome do solicitante/responsável |
| `responsavel_email` | VARCHAR | E-mail institucional esperado |
| `data_retirada` | TIMESTAMP | Data/hora de saída |
| `data_prevista_devolucao` | TIMESTAMP | Previsão de retorno |
| `status_termo` | VARCHAR | `aguardando_assinatura` \| `ativo` \| `devolvido_parcial` \| `devolvido` \| `cancelado` |
| `assinatura_email` | VARCHAR (Nullable) | E-mail Google validado (`@prof...` / `@servidor...`) |
| `assinatura_nome` | VARCHAR (Nullable) | Nome retornado no token Google |
| `assinatura_google_sub` | VARCHAR (Nullable) | Subject ID do Google |
| `assinatura_data` | TIMESTAMP (Nullable) | Carimbo de tempo da assinatura |
| `assinatura_ip` | VARCHAR (Nullable) | IP do assinante |
| `termo_hash_sha256` | VARCHAR (Nullable) | Hash SHA-256 do termo no momento da assinatura |

### `solicitacao_itens`
| Campo | Tipo | Descrição |
|---|---|---|
| `id` | UUID (PK) | ID do item |
| `solicitacao_id` | UUID (FK) | Referência à `solicitacoes_termo` |
| `equipamento_id` | UUID (FK) | Referência a `equipamentos` |
| `devolvido` | BOOLEAN | Se já retornou ao local padrão |
| `data_devolucao` | TIMESTAMP (Nullable) | Data/hora da devolução |
| `observacao_devolucao` | TEXT (Nullable) | Condição do equipamento na volta |

### `auditorias` e `auditoria_itens`
- **`auditorias`:** `id`, `escola_id`, `data_auditoria`, `auditor_nome`, `auditor_email`, `filtro_local`, `filtro_tipo`, `status` (`em_andamento`, `concluida_ok`, `concluida_com_ocorrencia`), `finalizada_em`.
- **`auditoria_itens`:** `id`, `auditoria_id`, `equipamento_id`, `status_conferencia` (`pendente`, `ok`, `emprestado_externo`, `ausente`), `conferido_em`, `solicitacao_id` (se emprestado).

### `termos_ocorrencia`
- `id`, `auditoria_id` (FK), `escola_id`, `protocolo`, `tipo_ocorrencia` (`ausencia_auditoria` | `devolucao_sem_baixa`), `data_ocorrencia`, `auditor_nome`, `local_auditado`, `equipamentos_ausentes_json`, `observacao`, `status` (`aberto` | `em_analise` | `resolvido`), `numero_bo`, `numero_patrimonio`, `resolucao_tipo`, `resolucao_observacao`, `resolvido_por`, `resolvido_em`.

### Coleta Rápida Mobile (`cadastros/coleta_qrcode.html` + `.js`)
- Aplicação standalone exclusiva para celular usando `html5-qrcode`, com feedbacks sonoro, tátil (vibração) e visual (verde/amarelo/vermelho) e exibição em tempo real dos equipamentos efetivamente lidos.
- Itens bipados que constem como emprestados geram alerta amarelo (`Consta como emprestado para Prof. X`) e registram ocorrência de `devolucao_sem_baixa`.

---

## 3. Contrato de Endpoints REST (`/inventario`)

- **Multi-Escolas (`escola_id` no Header Global):** O seletor **Trocar Perfil e Escola** fica no cabeçalho do usuário (`cadastros/index.html` + `app.js`), consumindo `GET /escolas/` e propagando o evento `escolaAlterada` para todas as telas da SPA.
- **Alunos Responsáveis por Turno (`alunos_responsaveis` JSONB):** Estrutura `{ "manha": { "ra": "...", "nome": "..." }, "tarde": ..., "noite": ... }` vinculada ao RA do aluno.
- **Equipamentos**
  - `GET /inventario/equipamentos?escola_id=...&local=...&tipo=...&auditar_diario=...`
  - `POST /inventario/equipamentos`
  - `POST /inventario/equipamentos/importar` (lote CSV/JSON)
  - `PUT /inventario/equipamentos/{id}`
  - `DELETE /inventario/equipamentos/{id}`
  - `POST /inventario/equipamentos/excluir-lote`
- **Auditoria Diária**
  - `POST /inventario/auditorias/iniciar` (recebe `escola_id`, `local`, `tipo`, `auditor`; retorna `auditoria_id`, lista `pendentes` e lista separada `emprestados`)
  - `POST /inventario/auditorias/{auditoria_id}/conferir` (recebe `sn`; valida se pertence à auditoria, marca `ok` e retorna o item confirmado)
  - `POST /inventario/auditorias/{auditoria_id}/finalizar` (verifica pendentes restantes; se houver, exige/gera `termo_ocorrencia`)
  - `GET /inventario/ocorrencias?escola_id=...`
- **Empréstimos e Termos Online**
  - `GET /inventario/termos?escola_id=...&status=...`
  - `POST /inventario/termos` (cria solicitação com múltiplos `equipamento_ids` e gera `token_assinatura`)
  - `GET /inventario/termos/publico/{token}` (dados públicos do termo para exibição na tela de assinatura)
  - `POST /inventario/termos/publico/{token}/assinar-google` (recebe `id_token` do Google GIS, valida assinatura do JWT e domínio `@prof.educacao.sp.gov.br` ou `@servidor.educacao.sp.gov.br`, atualiza status dos equipamentos para `emprestado`)
  - `POST /inventario/termos/{id}/devolver` (recebe lista de `equipamento_ids` devolvidos e retorna status para `disponivel`)

---

## 4. Estratégia de Implementação (Front-end primeiro)

- Criar os módulos na SPA (`cadastros/`) com uma camada de serviço dedicada (`cadastros/inventario_api.js`) configurada para `https://geduc.inetz.com.br` e com **modo Mock/LocalStorage** ativável para testes locais imediatos na porta `3000` antes do deploy no `devprovas`.

---

## 5. Padrão Oficial de Cabeçalho para Relatórios e Termos

Todo relatório, termo ou documento imprimível/PDF criado neste projeto **deve** utilizar o helper centralizado `window.InventarioAPI.renderCabecalhoRelatorio({ titulo, escolaNome, protocolo, acaoDireitaHtml })` (definido em `cadastros/inventario_api.js`), garantindo a identidade institucional uniforme:

1. **Linha 1 (Institucional):** `ESCOLA DO FUTURO • SEDUC SP`
2. **Linha 2 (Unidade Escolar):** `<Nome da Escola>` — obtido prioritariamente do objeto retornado pela API (`escola_nome`) ou, na falta dele, do seletor global de escola (`InventarioAPI.getEscolaNomeAtual()`).
3. **Linha 3 (Título/Objetivo do Relatório):** ex.: `Termo de Responsabilidade de Equipamentos`, `Relatório de Ocorrências Patrimoniais`.
4. **Bloco direito:** protocolo (quando aplicável), data/hora de emissão e botão de impressão (`.no-print`).
