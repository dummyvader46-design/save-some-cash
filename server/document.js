import { SarvamAIClient } from 'sarvamai';
import { config } from './config.js';
import { setTimeout as pause } from 'node:timers/promises';

const fields = ['product', 'price', 'gst', 'warranty'];
const schema = {
  type: 'object',
  properties: Object.fromEntries(fields.map(key => [key, {
    type: 'string', description: 'Copy the printed ' + key + ' for one product only, including units. Leave blank if missing or ambiguous.'
  }]))
};

export async function readDocument(bytes, api = new SarvamAIClient({ apiSubscriptionKey: config.sarvamKey }).docAi) {
  const format = [['25504446','pdf'], ['89504e470d0a1a0a','png'], ['ffd8ff','jpeg']]
    .find(([magic]) => bytes.subarray(0, 8).toString('hex').startsWith(magic))?.[1];
  if (!format) throw new Error('Choose a PDF, PNG or JPEG.');
  const start = Date.now();
  const file = new File([bytes], 'document.' + format, { type: format === 'pdf' ? 'application/pdf' : 'image/' + format });
  const job = await api.extract({ file: [file], schema: JSON.stringify(schema) }, { timeoutInSeconds: 20, maxRetries: 0 });
  for (let i = 0; i < 20; i++) {
    const { status } = await api.getStatus(job.job_id, {}, { timeoutInSeconds: 6, maxRetries: 0 });
    if (status === 'completed') {
      const { result } = await api.getResults(job.job_id);
      const values = {};
      for (const key of fields) {
        if (typeof result?.[key] === 'string' && result[key].trim()) values[key] = result[key].trim().slice(0, 200);
      }
      if (!Object.keys(values).length) throw new Error('No readable terms.');
      return { values, ms: Date.now() - start };
    }
    if (['failed','rejected','partially_completed'].includes(status)) break;
    await pause(1500);
  }
  throw new Error('Document unavailable.');
}
