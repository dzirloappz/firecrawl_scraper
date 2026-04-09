import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🔍 Discovering site structure...\n');

try {
  const result = await firecrawl.agent({
    prompt: `Explore the pennyshop.ba website and find all category pages or main listing pages that have pagination. For each page found, provide: the full URL, the category/section name, and whether it has pagination (page=1, page=2, etc.). List the base URL for paginated listings.`,
    schema: z.object({
      categories: z.array(z.object({
        name: z.string(),
        base_url: z.string(),
        has_pagination: z.boolean(),
        page_param: z.string().optional(),
      })),
      notes: z.string().optional(),
    }),
    urls: ['https://pennyshop.ba'],
    model: 'spark-1-pro',
  });

  console.log('📋 Categories found:\n');
  console.log(JSON.stringify(result.data, null, 2));
  
  await fs.writeFile('category_discovery.json', JSON.stringify(result.data, null, 2));
  console.log('\n✅ Results saved to category_discovery.json');

} catch (error) {
  console.error('❌ Discovery error:', error.message);
}
