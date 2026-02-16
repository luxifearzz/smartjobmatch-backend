// types/GeminiSchema.ts

export type SchemaProperty =
  | {
      type: 'string' | 'number' | 'integer' | 'boolean';
      description?: string;
      nullable?: boolean;
      enum?: string[];
    }
  | {
      type: 'array';
      description?: string;
      nullable?: boolean;
      items: SchemaProperty; // จุดสำคัญ: Array ต้องมี items
    }
  | {
      type: 'object';
      description?: string;
      nullable?: boolean;
      properties: Record<string, SchemaProperty>; // จุดสำคัญ: Object ต้องมี properties
      required?: readonly string[];
    };

// ถ้าคุณต้องการ Type เฉพาะสำหรับตัว Root Object
export type ResponseObjectSchema = Extract<SchemaProperty, { type: 'object' }>;
