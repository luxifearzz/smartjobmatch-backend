import SchemaProperty from './SchemaProperty';

interface ObjectSchema {
  type: 'object';
  properties: Record<string, SchemaProperty>;
  required?: readonly string[];
}

export default ObjectSchema;
