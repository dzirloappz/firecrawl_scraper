// Firecrawl E-Commerce Scraper Template
// Use this as a starting point for scraping product listings

import Firecrawl from '@mendable/firecrawl-js';
import { z } from 'zod';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });

// Define your product schema
const productSchema = z.object({
  name: z.string().describe("Product name/title"),
  sku: z.string().describe("Product SKU or article number").optional(),
  price: z.number().describe("Current selling price"),
  original_price: z.number().describe("Original price before discount").optional(),
  description: z.string().describe("Full product description").optional(),
  availability: z.string().describe("Stock status").optional(),
  image_urls: z.array(z.string()).describe("Product image URLs").optional(),
  url: z.string().describe("Product page URL").optional(),
});

async function scrapeEcommerceSite(siteUrl, startingAtUrl) {
  try {
    // Option 1: Simple extraction from listing page
    const result = await firecrawl.scrape({
      url: startingAtUrl || siteUrl,
      pageOptions: {
        onlyMainContent: true,
        waitFor: 3000, // adjust if site needs time to load
      },
    });

    // Option 2: Use agent for intelligent pagination
    // Uncomment section below for complex multi-page scraping
    /*
    const agentResult = await firecrawl.agent({
      prompt: `Extract ALL products from ${siteUrl}. 
               For each product, get: name, SKU, current price, original price, 
               full description, stock status, and all image URLs.
               Ensure you paginate through ALL pages.`,
      schema: z.object({
        products: z.array(productSchema),
      }),
      urls: [siteUrl],
      model: 'spark-1-mini',
    });

    const products = agentResult.data?.products || [];
    */

    // Save results
    const output = {
      metadata: {
        scraped_at: new Date().toISOString(),
        source: siteUrl,
        total_products: result.markdown?.length || 0,
      },
      data: result,
    };

    await fs.writeFile('scrape_results.json', JSON.stringify(output, null, 2));
    console.log('✓ Scrape complete! Results saved to scrape_results.json');

  } catch (error) {
    console.error('Scraping failed:', error.message);
    process.exit(1);
  }
}

// Usage
scrapeEcommerceSite('https://pennyshop.ba', 'https://pennyshop.ba/shop/proizvod');
