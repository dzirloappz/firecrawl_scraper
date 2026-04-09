import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('📊 Efficient Category Scraping with Progress Saving\n');

// Load categories
const categoryData = JSON.parse(await fs.readFile('category_discovery.json', 'utf8'));
const categories = categoryData.categories.slice(0, 10); // Start with first 10 to avoid credit exhaustion

console.log(`📂 Processing ${categories.length} categories\n`);

const allProductUrls = new Set();
const results = [];

for (let i = 0; i < categories.length; i++) {
  const category = categories[i];
  console.log(`[${i + 1}/${categories.length}] ${category.name}`);
  
  try {
    // First page only - check if pagination exists
    const page1Url = `${category.base_url}?page=1`;
    const page1 = await firecrawl.scrape(page1Url, { onlyMainContent: true, waitFor: 2000 });
    
    const urls1 = page1.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || [];
    urls1.forEach(url => allProductUrls.add(url.replace(/[)]+$/, '')));
    
    let productCount = urls1.length;
    let hasMore = false;
    
    // Check page 2 if page 1 had products
    if (urls1.length > 0) {
      try {
        const page2Url = `${category.base_url}?page=2`;
        const page2 = await firecrawl.scrape(page2Url, { onlyMainContent: true, waitFor: 2000 });
        const urls2 = page2.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || [];
        
        if (urls2.length > 0) {
          hasMore = true;
          urls2.forEach(url => allProductUrls.add(url.replace(/[)]+$/, '')));
          productCount += urls2.length;
        }
      } catch (e) {
        // No page 2
      }
    }
    
    console.log(`  ✓ Found ${productCount} products${hasMore ? ' (more pages exist)' : ''}`);
    
    results.push({
      name: category.name,
      url: category.base_url,
      products: productCount,
      has_more: hasMore,
    });
    
  } catch (error) {
    console.log(`  ⚠️ Error: ${error.message}`);
  }
  
  // Save progress every category
  await fs.writeFile('scraping_progress.json', JSON.stringify({
    processed: i + 1,
    total_urls_found: allProductUrls.size,
    results: results,
    last_updated: new Date().toISOString(),
  }, null, 2));
}

console.log(`\n✅ Total unique products found: ${allProductUrls.length}`);

// Save final results
const uniqueUrls = Array.from(allProductUrls);
await fs.writeFile('final_product_urls.json', JSON.stringify({
  total: uniqueUrls.length,
  urls: uniqueUrls,
  timestamp: new Date().toISOString(),
}, null, 2));

await fs.writeFile('final_category_results.json', JSON.stringify({
  categories_processed: categories.length,
  total_products: uniqueUrls.length,
  per_category: results,
}, null, 2));

console.log('\n📁 Files created:');
console.log(`  - final_product_urls.json (${uniqueUrls.length} products)`);
console.log(`  - final_category_results.json`);
console.log(`  - scraping_progress.json`);
