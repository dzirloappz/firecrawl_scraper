import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🛒 Scraping ALL Products from Categories\n');

// Load categories
const categoryData = JSON.parse(await fs.readFile('category_discovery.json', 'utf8'));
const categories = categoryData.categories;

console.log(`📂 Found ${categories.length} categories to scrape\n`);

const allProductUrls = new Set();
const categoryResults = [];

// Scrape each category with pagination
for (let i = 0; i < categories.length; i++) {
  const category = categories[i];
  console.log(`[${i + 1}/${categories.length}] ${category.name}`);
  
  let page = 1;
  let foundNewUrls = true;
  let categoryTotal = 0;
  
  while (foundNewUrls && page <= 20) {
    try {
      const pageUrl = `${category.base_url}?page=${page}`;
      
      const scraped = await firecrawl.scrape(pageUrl, {
        onlyMainContent: true,
        waitFor: 3000,
      });

      const productUrls = scraped.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || [];
      const previousTotal = allProductUrls.size;
      
      productUrls.forEach(url => {
        const cleaned = url.replace(/[)\s,'"]+$/, '');
        allProductUrls.add(cleaned);
      });
      
      foundNewUrls = allProductUrls.size > previousTotal;
      categoryTotal += allProductUrls.size - previousTotal;
      
      if (foundNewUrls) {
        page++;
      } else {
        console.log(`  ✓ Pages: ${page - 1}, Products: ${categoryTotal}`);
      }
    } catch (error) {
      console.log(`  ⚠️ Error on page ${page}: ${error.message}`);
      break;
    }
  }
  
  categoryResults.push({
    name: category.name,
    url: category.base_url,
    pages_scraped: page - 1,
    products_found: categoryTotal,
  });
}

console.log(`\n✅ Total unique product URLs found: ${allProductUrls.length}\n`);

// Save all URLs
const uniqueUrls = Array.from(allProductUrls);
await fs.writeFile('all_product_urls_from_categories.json', JSON.stringify({
  total: uniqueUrls.length,
  urls: uniqueUrls,
  timestamp: new Date().toISOString(),
}, null, 2));

await fs.writeFile('category_scraping_results.json', JSON.stringify({
  total_categories: categories.length,
  total_products: uniqueUrls.length,
  categories_results: categoryResults,
  timestamp: new Date().toISOString(),
}, null, 2));

console.log('📊 Results saved to:');
console.log('  - all_product_urls_from_categories.json');
console.log('  - category_scraping_results.json');
console.log('\n🚀 Ready for batch extraction!');
