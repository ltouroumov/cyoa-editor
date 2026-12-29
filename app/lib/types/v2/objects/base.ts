export enum ObjectType {
  page = 'page',
  row = 'row',
  choice = 'choice',
  addon = 'addon',
  button = 'button',
}

export interface ObjectBase {
  id: string;
  type: ObjectType;
}
