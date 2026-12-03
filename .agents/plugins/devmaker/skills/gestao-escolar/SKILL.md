---
name: gestao-escolar
description: Conhecimento de domínio de Gestão Escolar (matrícula, turmas, grade horária, calendário letivo, diário de classe, frequência, busca ativa, boletim, histórico, transferências e inventário escolar). Use esta skill apenas quando a tarefa envolver regras de negócio administrativas ou operacionais da escola.
---

# Domínio: Gestão Escolar

Esta skill fornece o contexto de domínio administrativo e operacional escolar para a equipe Inetz. Carregue-a apenas quando a demanda envolver fluxos de secretaria, coordenação, direção ou operação escolar.

## Escopo de Domínio

1. **Matrícula, Turmas e Movimentação**
   - Enturmação por série/ano, turno (Manhã, Tarde, Noite) e identificação de turma (ex.: `1A`, `2E`, `3F`).
   - Matrícula inicial, rematrícula, transferências (entrada/saída) e histórico escolar.
2. **Grade Horária e Calendário Letivo**
   - Importação/extração de horários (PDFs, planilhas, Google Drive) sem truncamento por turno ou letra de turma.
   - Painéis de visualização em tempo real (TV / Digital Signage) exibindo turno vigente e futuros.
   - Dias letivos, bimestres/trimestres, recessos e reposições.
3. **Diário de Classe, Frequência e Busca Ativa**
   - Registro de chamadas (`Gestao_chamadas/`), controle de faltas/atrasos e justificativas.
   - Fluxos de busca ativa (`busca_ativa/`) para prevenção de evasão escolar e contato com responsáveis (`responsaveis/`).
4. **Notas, Médias e Documentos**
   - Lançamento de notas/conceitos, cálculo de médias, fechamento de bimestre e emissão de boletim/histórico.
5. **Operação e Patrimônio Escolar (`inventario/`)**
   - Auditoria diária de equipamentos (QR Code), controle de itens em uso externo/alocados por solicitação e geração de Termos de Ocorrência ou Termos Online (1:N) com assinatura autenticada (SEDUC).

## Boas Práticas Obrigatórias
- **LGPD (Menores de Idade)**: Dados de alunos, frequência, ocorrências e responsáveis são sensíveis; restrinja exibição e exportação conforme perfil (RBAC).
- **Multi-tenancy**: Toda entidade operacional deve respeitar o vínculo com a escola (`escola_id`).
- **Visão Odoo**: Manter cadastros (alunos, responsáveis, turmas, patrimônio) com identificadores claros para futura integração com o SaaS Odoo.
