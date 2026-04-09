import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🔍 Comprehensive Product Discovery\n');

// Strategy 1: Aggressive site crawl to find all product URLs
console.log('📍 Strategy 1: Full site crawl...');
try {
  const crawlResult = await firecrawl.scrape('https://pennyshop.ba', {
    onlyMainContent: false,
    includeTags: ['a', 'link'],
    waitFor: 10000,
  });

  const allLinks = (crawlResult.markdown.match(/https:\/\/pennyshop\.ba[^\s"'<>)]+/g)) || [];
  const productUrls = [...new Set(allLinks.filter(url => url.includes('/proizvod/')))];
  
  console.log(`Found ${productUrls.length} product URLs from full crawl\n`);
  
  if (productUrls.length > 60) {
    console.log('✅ More products found! Saving...');
    await fs.writeFile('discovered_products_crawl.json', JSON.stringify({
      method: 'Full crawl',
      count: productUrls.length,
      urls: productUrls,
      timestamp: new Date().toISOString()
    }, null, 2));
  }
} catch (error) {
  console.log(`⚠️ Crawl error: ${error.message}\n`);
}

// Strategy 2: Check for API endpoints or XHR requests
console.log('📍 Strategy 2: Checking for API endpoints...');
try {
  const apiCheck = await firecrawl.agent({
    prompt: `On pennyshop.ba, find any API endpoints, XHR/AJAX calls, or JSON data sources that return product information. Look for pagination endpoints, product listing APIs, or any dynamic data loading. Return URLs found.`,
    schema: z.object({
      api_endpoints: z.array(z.string()),
      pagination_pattern: z.string().optional(),
    }),
    urls: ['https://pennyshop.ba'],
    model: 'spark-1-pro',
  });

  console.log('API endpoints found:', apiCheck.data?.api_endpoints || []);
  await fs.writeFile('api_endpoints_found.json', JSON.stringify(apiCheck.data, null, 2));
  console.log();
} catch (error) {
  console.log(`⚠️ API check error: ${error.message}\n`);
}

// Strategy 3: Enumerate category pages
console.log('📍 Strategy 3: Category enumeration...');
const allUrlsFromCategories = new Set();

const categoryPatterns = [
  'https://pennyshop.ba/kategorija/1',
  'https://pennyshop.ba/kategorija/2',
  'https://pennyshop.ba/kategorija/3',
  'https://pennyshop.ba/category/1',
  'https://pennyshop.ba/category/2',
  'https://pennyshop.ba/shop/c/1',
  'https://pennyshop.ba/shop/c/2',
];

for (const url of categoryPatterns) {
  try {
    const scraped = await firecrawl.scrape(url, {
      onlyMainContent: true,
      waitFor: 3000,
    });

    const productUrls = (scraped.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g)) || [];
    productUrls.forEach(u => allUrlsFromCategories.add(u.replace(/[)]/g, '')));
    
    if (productUrls.length > 0) {
      console.log(`  ✓ ${url}: ${productUrls.length} products`);
    }
  } catch (error) {
    // Silently skip failed URLs
  }
}

if (allUrlsFromCategories.size > 0) {
  console.log(`\nFound ${allUrlsFromCategories.size} products from categories\n`);
}

// Strategy 4: Use agent to find all listings and pagination
console.log('📍 Strategy 4: Agent-based discovery...');
try {
  const agentResult = await firecrawl.agent({
    prompt: `Find ALL product pages on pennyshop.ba. Extract every product URL you can find. Check:
1. All category/section pages
2. Search results
3. Featured products
4. Related items
5. Cross-sell sections
Return a complete list of unique product URLs.`,
    schema: z.object({
      all_product_urls: z.array(z.string()),
      total_found: z.number(),
      search_strategies_used: z.array(z.string()).optional(),
    }),
    urls: ['https://pennyshop.ba'],
    model: 'spark-1-pro',
  });

  const foundUrls = agentResult.data?.all_product_urls || [];
  console.log(`\n📊 Agent found ${foundUrls.length} products\n`);
  
  if (foundUrls.length > 0) {
    await fs.writeFile('all_discovered_urls.json', JSON.stringify({
      total: foundUrls.length,
      urls: foundUrls,
      strategies: agentResult.data?.search_strategies_used,
      timestamp: new Date().toISOString()
    }, null, 2));
  }

} catch (error) {
  console.log(`⚠️ Agent discovery error: ${error.message}\n`);
}

// Summary
console.log('🏁 Discovery complete!');
console.log('\nCheck these files for results:');
console.log('  - all_discovered_urls.json (from agent)');
console.log('  - api_endpoints_found.json');
console.log('  - discovered_products_crawl.json');
