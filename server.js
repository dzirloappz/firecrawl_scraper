import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🏢 Step 1: Discovering site structure and all product listing pages...\n');

// STEP 1: Crawl main site to discover all category/listing URLs
const siteStructureResult = await firecrawl.agent({
  prompt: `You are mapping the complete structure of pennyshop.ba to find ALL product listing pages.

CRITICAL INSTRUCTIONS:
1. Start at https://pennyshop.ba (homepage)
2. Find and extract ALL navigation links that lead to product categories/listings
3. Look for links containing "/shop/" or "/penny-plus/" 
4. Each category/section has multiple products accessible via URLs like: https://pennyshop.ba/shop/penny-plus/[category-name]
5. Extract EVERY category/subcategory listing URL found
6. Also crawl https://pennyshop.ba/shop/proizvod (main products page)
7. From each listing page URL, you will extract products in the next step

Return a complete list of all unique listing/category page URLs that contain products.
There should be MANY category pages (not just one).`,
  schema: z.object({
    listing_urls: z.array(z.string().url()).describe("ALL unique product listing/category page URLs found on the site"),
    categories_found: z.number().describe("Total number of product categories/listings found"),
    main_shop_url: z.string().url().describe("Main shop URL"),
  }),
  urls: ["https://pennyshop.ba"],
  model: 'spark-1-pro',
});

const listingUrls = siteStructureResult.data?.listing_urls || [];
console.log(`✓ Discovered ${listingUrls.length} product listing/category pages\n`);
console.log('Categories found:', siteStructureResult.data?.categories_found || 'unknown');

if (listingUrls.length === 0) {
  console.error('❌ No listing pages found. Expanding search...');
  listingUrls.push('https://pennyshop.ba/shop/proizvod');
}

// Save discovered listing URLs
await fs.writeFile('discovered_listing_urls.json', JSON.stringify({
  total_listings: listingUrls.length,
  urls: listingUrls,
  discovered_at: new Date().toISOString()
}, null, 2));

console.log(`\n🔍 Step 2: Extracting ALL product URLs from ${listingUrls.length} listing pages with pagination...\n`);

// STEP 2: From each listing page, extract all product URLs by paginating through each
const allProductUrls = new Set();

for (let i = 0; i < listingUrls.length; i++) {
  const listingUrl = listingUrls[i];
  console.log(`[${i+1}/${listingUrls.length}] Crawling: ${listingUrl}`);

  try {
    const urlDiscoveryResult = await firecrawl.agent({
      prompt: `Extract ALL product URLs from this listing page: ${listingUrl}

CRITICAL - MUST paginate through ALL pages:
1. Extract all product URLs visible on this page
2. Find pagination (NEXT button, page numbers, or load more)
3. Navigate to next page and extract ALL product URLs
4. Repeat until NO MORE PAGES
5. Return the complete list of unique product URLs found

Each product URL follows pattern: https://pennyshop.ba/shop/proizvod/[slug]/[id]

Return ONLY the list of product URLs. Count how many pages you crawled.`,
      schema: z.object({
        product_urls: z.array(z.string().url()).describe("All product URLs from this listing with pagination"),
        pages_crawled: z.number().describe("Total pages crawled for this listing"),
      }),
      urls: [listingUrl],
      model: 'spark-1-pro',
    });

    const urls = urlDiscoveryResult.data?.product_urls || [];
    urls.forEach(url => allProductUrls.add(url));
    console.log(`  ✓ Found ${urls.length} products (${urlDiscoveryResult.data?.pages_crawled || 'unknown'} pages)\n`);

  } catch (error) {
    console.error(`  ⚠️ Error: ${error.message}\n`);
  }
}

const uniqueProductUrls = Array.from(allProductUrls);
console.log(`✓ Total unique product URLs discovered: ${uniqueProductUrls.length}\n`);

// Save all discovered product URLs
await fs.writeFile('discovered_product_urls.json', JSON.stringify({
  total: uniqueProductUrls.length,
  urls: uniqueProductUrls,
  discovered_at: new Date().toISOString()
}, null, 2));

if (uniqueProductUrls.length === 0) {
  console.error('❌ No product URLs discovered.');
  process.exit(1);
}

console.log(`🛍️ Step 3: Extracting detailed data from all ${uniqueProductUrls.length} products...\n`);

// STEP 3: Extract complete data from each discovered product
const batchSize = 50;
const allProducts = [];

for (let i = 0; i < uniqueProductUrls.length; i += batchSize) {
  const batch = uniqueProductUrls.slice(i, i + batchSize);
  const batchNumber = Math.floor(i / batchSize) + 1;
  const totalBatches = Math.ceil(uniqueProductUrls.length / batchSize);
  
  console.log(`Processing batch ${batchNumber}/${totalBatches} (${batch.length} products)...`);

  try {
    const batchResult = await firecrawl.agent({
      prompt: `Extract complete product data from these ${batch.length} product pages.
For EACH product, extract:
- Product name/title
- SKU/article number
- Current price
- Original price (if discounted)
- FULL description text from the "opis" section
- Stock availability status (dostupno/nedostupno/limited/low stock)
- All product image URLs
- Return array of product objects with all fields populated`,
      schema: z.object({
        products: z.array(z.object({
          product_name: z.string(),
          sku: z.string().optional(),
          price_current: z.number(),
          price_original: z.number().optional(),
          description_opis: z.string().optional(),
          availability: z.string().optional(),
          images: z.array(z.string()).optional(),
          product_url: z.string(),
        }))
      }),
      urls: batch,
      model: 'spark-1-pro',
    });

    const batchProducts = batchResult.data?.products || [];
    allProducts.push(...batchProducts);
    console.log(`✓ Batch ${batchNumber}: Extracted ${batchProducts.length} products\n`);

  } catch (error) {
    console.error(`⚠️ Batch ${batchNumber} failed: ${error.message}`);
  }
}

// Save complete results
const output = {
  metadata: {
    total_products_scraped: allProducts.length,
    total_urls_discovered: uniqueProductUrls.length,
    total_listing_pages: listingUrls.length,
    scraped_at: new Date().toISOString(),
    source: 'https://pennyshop.ba (complete site crawl)',
    strategy: 'Three-step: Site structure discovery → Listing page pagination → Product data extraction',
  },
  products: allProducts,
};

await fs.writeFile('results.json', JSON.stringify(output, null, 2));
console.log(`\n✅ COMPLETE!`);
console.log(`  📊 Listing pages discovered: ${listingUrls.length}`);
console.log(`  🔗 Total product URLs: ${uniqueProductUrls.length}`);
console.log(`  🛍️ Products scraped: ${allProducts.length}`);
console.log(`\n📁 Files saved:`);
console.log(`  - results.json (complete product data)`);
console.log(`  - discovered_listing_urls.json (all category/listing pages)`);
console.log(`  - discovered_product_urls.json (all product URLs)`);