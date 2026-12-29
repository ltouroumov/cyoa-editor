export enum StyleType {
  simple = 'simple',
  advanced = 'advanced',
  css = 'css',
}

export enum StyleTarget {
  page = 'page',
  row = 'row',
  choice = 'choice',
  addon = 'addon',
  button = 'button',
  score = 'score',
  scoreBar = 'scoreBar',
}

export interface BaseStyle {
  id: string;
  type: StyleType;
  target: StyleTarget;
  name?: string;
  comment?: string;
}
