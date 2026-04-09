import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🔍 Discovering product URLs...\n');

// Step 1: Scrape all pages with pagination
const allUrlsSet = new Set();
let page = 1;
let foundNewUrls = true;
let totalPagesChecked = 0;

while (foundNewUrls && page <= 50) {  // Check up to 50 pages
  console.log(`  Scraping page ${page}...`);
  
  try {
    const pageUrl = `https://pennyshop.ba/shop?page=${page}`;
    
    const scraped = await firecrawl.scrape(pageUrl, {
      onlyMainContent: true,
      waitFor: 8000,
    });

    // Enhanced regex to capture all product URLs with various formats
    const productUrlPatterns = [
      /https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g,  // Standard format
      /https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s)]+/g,       // Relaxed format
      /\/shop\/proizvod\/[^\s"'<>)]+/g,                           // Relative format
    ];
    
    let productUrlMatches = [];
    for (const pattern of productUrlPatterns) {
      const matches = scraped.markdown.match(pattern) || [];
      productUrlMatches.push(...matches);
    }
    
    // Remove duplicates and clean
    const uniqueMatches = [...new Set(productUrlMatches)].map(url => {
      // Ensure full URL
      if (url.startsWith('/shop')) {
        return `https://pennyshop.ba${url}`;
      }
      // Clean trailing characters
      return url.replace(/[)\s,"']+$/, '');
    });
    
    const previousSize = allUrlsSet.size;
    uniqueMatches.forEach(url => allUrlsSet.add(url));
    
    foundNewUrls = allUrlsSet.size > previousSize;
    totalPagesChecked++;
    
    if (foundNewUrls) {
      console.log(`    Found ${allUrlsSet.size - previousSize} new URLs (total: ${allUrlsSet.size})`);
      page++;
    } else {
      console.log(`    No new URLs found, stopping pagination`);
    }
  } catch (error) {
    console.log(`    Error on page ${page}: ${error.message}`);
    foundNewUrls = false;
  }
}

const uniqueUrls = Array.from(allUrlsSet);
console.log(`✓ Found ${uniqueUrls.length} product URLs from ${totalPagesChecked} pages\n`);

if (uniqueUrls.length === 0) {
  console.log('❌ No products found. Saving page sample...');
  await fs.writeFile('page_sample.md', scraped.markdown.substring(0, 5000));
  process.exit(1);
}

// Save discovered URLs
await fs.writeFile('discovered_product_urls.json', JSON.stringify({
  total: uniqueUrls.length,
  urls: uniqueUrls,
  discovered_at: new Date().toISOString()
}, null, 2));

console.log(`🛍️ Step 2: Extracting product data from all ${uniqueUrls.length} URLs...\n`);

const batchSize = 25;  // Increased from 20 for better throughput
const allProducts = [];
const failedUrls = [];

async function extractBatch(batch, batchNumber, totalBatches) {
  try {
    const result = await firecrawl.agent({
      prompt: `Extract product data from these URLs. For each product get: name, SKU, current price (number), original price if discounted (number), full description from "opis" section, availability status (dostupno/nedostupno/limited), and all image URLs. Also include technical_specs if available.`,
      schema: z.object({
        products: z.array(z.object({
          product_name: z.string(),
          sku: z.string().optional(),
          price_current: z.number(),
          price_original: z.number().optional(),
          description_opis: z.string().optional(),
          availability: z.string().optional(),
          image_urls: z.array(z.string()).optional(),
          product_url: z.string(),
          technical_specs: z.string().optional(),
        }))
      }),
      urls: batch,
      model: 'spark-1-pro',
    });

    const products = result.data?.products || [];
    allProducts.push(...products);
    console.log(`✓ Batch ${batchNumber}/${totalBatches}: ${products.length} products extracted`);
    return products.length;

  } catch (error) {
    console.error(`⚠️ Batch ${batchNumber}/${totalBatches} error: ${error.message}`);
    batch.forEach(url => failedUrls.push(url));
    return 0;
  }
}

for (let i = 0; i < uniqueUrls.length; i += batchSize) {
  const batch = uniqueUrls.slice(i, i + batchSize);
  const batchNumber = Math.floor(i / batchSize) + 1;
  const totalBatches = Math.ceil(uniqueUrls.length / batchSize);
  
  console.log(`\nBatch ${batchNumber}/${totalBatches} (${batch.length} products)...`);
  await extractBatch(batch, batchNumber, totalBatches);
}

// Save results with detailed metadata
const output = {
  success: true,
  status: 'completed',
  metadata: {
    total_products_extracted: allProducts.length,
    total_urls_discovered: uniqueUrls.length,
    failed_urls: failedUrls.length,
    success_rate: `${((allProducts.length / uniqueUrls.length) * 100).toFixed(1)}%`,
    scraped_at: new Date().toISOString(),
    source: 'https://pennyshop.ba/shop/proizvod',
  },
  data: {
    products: allProducts,
  },
};

await fs.writeFile('results.json', JSON.stringify(output, null, 2));

// Save failed URLs for manual review
if (failedUrls.length > 0) {
  await fs.writeFile('failed_urls.json', JSON.stringify({
    count: failedUrls.length,
    urls: failedUrls,
  }, null, 2));
}

console.log(`\n✅ COMPLETE!`);
console.log(`  🔗 URLs found: ${uniqueUrls.length}`);
console.log(`  ✓ Products extracted: ${allProducts.length}`);
console.log(`  ✗ Failed: ${failedUrls.length}`);
console.log(`  📊 Success rate: ${((allProducts.length / uniqueUrls.length) * 100).toFixed(1)}%\n`);