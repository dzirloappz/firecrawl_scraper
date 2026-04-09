import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🔍 Extracting ALL product URLs using Firecrawl Agent\n');

const allUrls = new Set();

for (let page = 1; page <= 20; page++) {
  console.log(`Page ${page}...`);
  
  try {
    const result = await firecrawl.agent({
      prompt: `Extract ALL product page URLs from this page. List every single product link you can find. Each URL should start with https://pennyshop.ba/shop/proizvod/`,
      schema: z.object({
        product_urls: z.array(z.string()),
      }),
      urls: [`https://pennyshop.ba/shop?page=${page}`],
      model: 'spark-1-pro',
    });

    const urls = result.data?.product_urls || [];
    const previousSize = allUrls.size;
    
    urls.forEach(url => {
      if (url.includes('proizvod')) {
        allUrls.add(url);
      }
    });
    
    const newUrls = allUrls.size - previousSize;
    console.log(`  Found ${newUrls} new URLs (total: ${allUrls.size})`);
    
    if (newUrls === 0) {
      console.log(`  No new URLs on this page, stopping\n`);
      break;
    }
  } catch (error) {
    console.log(`  Error: ${error.message}`);
    break;
  }
}

const uniqueUrls = Array.from(allUrls);
console.log(`\n✅ Total product URLs found: ${uniqueUrls.length}`);

await fs.writeFile('all_product_urls.json', JSON.stringify({
  total: uniqueUrls.length,
  urls: uniqueUrls,
  discovered_at: new Date().toISOString(),
}, null, 2));

console.log('Saved to all_product_urls.json');
