// Regenerate the downloadable v2 import from the same graph the demo renders.
import { guideAt } from '../docs/assets/field-guide/observatory.js';

const { records } = guideAt();
const classes = new Map();
const relations = new Map();
const objects = [];
const links = [];
for (const [id, record] of Object.entries(records)) {
  const { kind, name, fields, data } = record;
  const ref = 'class:' + kind;
  if (!classes.has(kind)) {
    const item = {
      ref, name: kind, description: fields.Source, collection_ref: 'collection:observatory',
      validate_schema: fields.Validation === 'JSON Schema',
    };
    if (item.validate_schema) {
      item.json_schema = {
        type: 'object', required: Object.keys(data),
        properties: Object.fromEntries(Object.keys(data).map(key => [key, { type: 'string' }])),
      };
    }
    classes.set(kind, item);
  }
  objects.push({ ref: 'object:' + id, name, description: fields.Source, data, class_ref: ref });
  for (const other of record.links) {
    // The guide records both directions. Each import needs just one edge.
    if (record.id > records[other].id) continue;
    const target = records[other].kind;
    const key = kind + ':' + target;
    relations.set(key, {
      ref: 'class-relation:' + key, from_class_ref: ref, to_class_ref: 'class:' + target,
    });
    links.push({
      ref: 'relation:' + id + ':' + other,
      from_object_ref: 'object:' + id, to_object_ref: 'object:' + other,
    });
  }
}

const example = {
  version: 2,
  dry_run: true,
  mode: { atomicity: 'strict', collision_policy: 'abort', permission_policy: 'abort' },
  graph: {
    collections: [{ ref: 'collection:observatory', name: 'observatory', description: 'Observatory example inventory' }],
    classes: [...classes.values()], objects,
    class_relations: [...relations.values()], object_relations: links,
  },
};
console.log(JSON.stringify(example, null, 2));
