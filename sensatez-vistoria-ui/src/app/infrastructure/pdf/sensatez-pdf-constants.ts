export const COMPANY_NAME = 'SENSATEZ IMÓVEIS';
export const COMPANY_SUBTITLE = 'CRECI J-9177 / F-40590  |  CNPJ 51.640.469/0001-26';
export const COMPANY_ADMIN_LABEL = 'SENSATEZ IMÓVEIS – CRECI J-9177 / F-40590';
export const COMPANY_FOOTER =
  'Rua Rio de Janeiro, 59 (esquina com Rua Ceará), Iguaçu – Araucária/PR  |  (41) 99600-9629 / (41) 3552-0266';
export const COMPANY_CITY_UF = 'Araucária/PR';

export const GOLD = '#9A8040';
export const CELL_SHADE = '#F2EFE9';
export const BORDER = '#4A4A4A';
export const MUTED = '#666666';
export const TEXT = '#1A1A1A';

export const PDF_COLORS = {
  GOLD,
  CELL_SHADE,
  BORDER,
  MUTED,
  TEXT
} as const;

export const DOCUMENT_TITLE = 'LAUDO / TERMO DE VISTORIA IMOBILIÁRIA';
export const DOCUMENT_SUBTITLE = 'MODELO EDITÁVEL – VISTORIA DE ENTRADA OU DE SAÍDA';
export const DOCUMENT_TAGLINE = 'REGISTRO DESCRITIVO E FOTOGRÁFICO';

export interface PdfEvaluationCriterion {
  readonly label: string;
  readonly description: string;
}

/**
 * Seção 3 — Objetivo e Orientações (3 parágrafos oficiais do laudo Sensatez).
 */
export const OBJECTIVE_PARAGRAPHS: ReadonlyArray<string> = [
  'O presente Laudo / Termo de Vistoria Imobiliária tem por finalidade registrar, de forma descritiva e fotográfica, o estado aparente de conservação, acabamento, limpeza, funcionamento observável e itens existentes no imóvel na data de sua realização, servindo de referência documental para as partes envolvidas na locação.',
  'A vistoria limita-se aos elementos visíveis e acessíveis no momento da inspeção, não abrangendo vícios ocultos, instalações embutidas, aspectos estruturais internos ou equipamentos cujo funcionamento não pôde ser verificado por ausência de energia elétrica, água, gás ou restrição física de acesso.',
  'Eventuais ressalvas, divergências ou apontamentos adicionais deverão ser formalizados por escrito junto à administradora, preferencialmente acompanhados de evidências fotográficas, dentro do prazo previsto no contrato de locação ou ajustado entre as partes, passando a integrar este termo.'
];

/**
 * Seção 4 — Critérios de Avaliação (5 níveis oficiais do laudo Sensatez).
 */
export const EVALUATION_CRITERIA: ReadonlyArray<PdfEvaluationCriterion> = [
  {
    label: 'BOM',
    description:
      'Em boas condições aparentes de conservação e uso, sem avarias relevantes identificadas no momento da vistoria.'
  },
  {
    label: 'REGULAR',
    description:
      'Apresenta marcas de uso, desgaste natural ou pequenas avarias, conforme detalhado nas observações do item.'
  },
  {
    label: 'RUIM',
    description:
      'Apresenta dano, defeito, desgaste acentuado ou irregularidade relevante que deve ser detalhada nas observações e/ou na Seção 6.'
  },
  {
    label: 'NÃO SE APLICA',
    description:
      'Item inexistente, ausente ou não aplicável às características do ambiente vistoriado.'
  },
  {
    label: 'NÃO TESTADO',
    description:
      'Não foi possível verificar o funcionamento no momento da vistoria (ex.: falta de energia, água ou gás, ou impossibilidade técnica de teste).'
  }
];

/**
 * Seção 9 — Declaração e Ciência das Partes (2 parágrafos oficiais).
 */
export const DECLARATION_PARAGRAPHS: ReadonlyArray<string> = [
  'As partes abaixo identificadas e assinadas declaram que tiveram pleno acesso ao conteúdo descritivo e fotográfico deste Laudo / Termo de Vistoria Imobiliária, reconhecendo-o como fiel retrato das condições aparentes do imóvel na data de sua realização e parte integrante do contrato de locação ao qual se vincula.',
  'Declaram, ainda, estar cientes de que o imóvel deverá ser restituído, ao término da locação, nas mesmas condições em que foi recebido, ressalvadas as deteriorações decorrentes do uso normal e regular, bem como eventuais acordos expressamente registrados na Seção 8 deste documento.'
];

export const PT_BR_MONTHS: ReadonlyArray<string> = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro'
];

export const PROPERTY_TYPE_LABELS: Readonly<Record<string, string>> = {
  house: 'Casa',
  '1': 'Casa',
  apartment: 'Apartamento',
  '2': 'Apartamento',
  commercialroom: 'Sala Comercial',
  '3': 'Sala Comercial',
  warehouse: 'Galpão / Barracão',
  '4': 'Galpão / Barracão',
  land: 'Terreno',
  '5': 'Terreno',
  other: 'Outro',
  '6': 'Outro'
};
