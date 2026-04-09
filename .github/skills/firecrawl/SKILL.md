---
name: firecrawl-web-scraping
description: "Use when: extracting data from websites, building web scrapers, working with Firecrawl API, fixing scraping issues, optimizing data extraction performance. Provides domain knowledge for Firecrawl SDK methods, schema patterns, pagination handling, and troubleshooting."
tags: ["web-scraping", "firecrawl", "api", "data-extraction"]
---

# Firecrawl Web Scraping Guide

## Firecrawl SDK Overview

Firecrawl is a web scraping platform with JavaScript SDK support. It provides three primary methods:

### 1. `scrape()` - Simple HTML Extraction
- Converts HTML content to clean markdown
- Best for: content extraction, page structure analysis
- Returns: `markdown`, `html`, `links`, `screenshot`
- Options: `onlyMainContent` (boolean), `waitFor` (milliseconds)

```javascript
const result = await firecrawl.scrape({
  url: 'https://example.com',
  pageOptions: {
    onlyMainContent: true,
    waitFor: 5000 // wait for dynamic content
  }
});
```

### 2. `extract()` - Structured Data Extraction
- Uses Zod schema for structured output
- Best for: extracting specific fields into JSON
- Returns: `data` object matching your schema
- Supports: `optional()` fields, nested objects, arrays

```javascript
const result = await firecrawl.extract({
  url: 'https://example.com/product',
  schema: z.object({
    name: z.string(),
    price: z.number(),
    description: z.string().optional(),
    tags: z.array(z.string())
  })
});
```

### 3. `agent()` - Advanced Multi-Step Extraction
- Intelligently crawls pages with LLM guidance
- Best for: complex websites, pagination, multi-page extraction
- Supports natural language prompts
- Returns: structured data from all crawled pages
- Use when: one-shot scraping isn't enough

```javascript
const result = await firecrawl.agent({
  prompt: 'Extract product names, prices, and descriptions from all pages',
  schema: z.object({
    products: z.array(z.object({
      name: z.string(),
      price: z.number(),
      description: z.string()
    }))
  }),
  urls: ['https://example.com/shop'],
  model: 'spark-1-mini' // or other models
});
```

## Common Patterns for E-Commerce Sites

### Pattern 1: Get All Products from Paginated Site
```javascript
// Use agent() for automatic pagination
const result = await firecrawl.agent({
  prompt: 'Extract all products across all pages. For each product, get: name, price, SKU, description, images, availability',
  schema: z.object({
    products: z.array(z.object({
      name: z.string(),
      price: z.number(),
      sku: z.string(),
      description: z.string(),
      images: z.array(z.string()),
      availability: z.string(),
      url: z.string()
    }))
  }),
  urls: ['https://shop.example.com/products'],
  model: 'spark-1-mini'
});
```

### Pattern 2: Extract Details from Individual Product Pages
```javascript
// Step 1: Get all product URLs from listing page
const listingResult = await firecrawl.scrape({
  url: 'https://shop.example.com/products',
  pageOptions: { onlyMainContent: true }
});

// Extract URLs using regex
const productUrls = [...new Set(
  listingResult.markdown.match(/https:\/\/shop\.example\.com\/product\/[\w-]+\/\d+/g)
)];

// Step 2: Visit each product page
const products = [];
for (const url of productUrls) {
  const productData = await firecrawl.extract({
    url: url,
    schema: z.object({
      name: z.string(),
      description: z.string(),
      price: z.number(),
      sku: z.string(),
      images: z.array(z.string()),
      availability: z.string()
    })
  });
  products.push(productData.data);
}
```

### Pattern 3: Handle Dynamic Content / JavaScript-Rendered Pages
```javascript
const result = await firecrawl.scrape({
  url: 'https://spa-app.example.com',
  pageOptions: {
    onlyMainContent: true,
    waitFor: 5000 // wait 5 seconds for JS to render
  }
});
```

## Zod Schema Best Practices

### For Optional Fields
```javascript
schema: z.object({
  name: z.string(),
  description: z.string().optional(), // may not always exist
  inStock: z.boolean().optional()
})
```

### For Arrays with Descriptions
```javascript
schema: z.object({
  images: z.array(z.string()).describe("List of image URLs"),
  specifications: z.array(z.object({
    key: z.string(),
    value: z.string()
  })).describe("Technical specs as key-value pairs")
})
```

### For Nested Objects
```javascript
schema: z.object({
  product: z.object({
    pricing: z.object({
      current: z.number(),
      original: z.number(),
      discount_percent: z.number()
    }).optional()
  })
})
```

## Debugging & Troubleshooting

### Issue: Getting incomplete data
**Solution**: Use `agent()` instead of `extract()` - it handles pagination and dynamic content better

### Issue: Missing nested sections (e.g., "opis" descriptions)
**Solution**: Include explicit instructions in agent prompt:
```javascript
prompt: 'Visit each product detail page and extract the full "opis" (description) section, NOT just the title'
```

### Issue: Only getting first page of results
**Solution**: Use `agent()` with explicit pagination instruction:
```javascript
prompt: 'Paginate through all pages and extract ALL products. Do not stop at the first page.'
```

### Issue: Stock/availability not captured
**Solution**: Add availability field to schema and describe what to look for:
```javascript
availability: z.string().describe("Stock status: dostupno (available), nedostupno (out of stock), limited")
```

## Performance Tips

1. **Batch requests**: Process multiple URLs sequentially, not in parallel with Promise.all()
2. **Use onlyMainContent**: Reduces parsing time, focuses on actual content
3. **Set appropriate waitFor**: Only use if content is dynamically rendered
4. **Extract specific fields**: Don't ask for everything if you only need name + price
5. **Limit array sizes**: If schema has arrays, consider pagination with offset/limit

## pennyshop.ba Specific Notes

- Product URLs follow pattern: `https://pennyshop.ba/shop/proizvod/[slug]/[id]`
- Each product has a detailed "opis" section on its own page
- Availability shown as: "dostupno" (available), "nedostupno" (unavailable)
- Prices can have original_price and current_price (with discounts)
- Images are in `/assets/photos/product/medium/[id].jpg` and variants
- Use agent() for scraping all products - it handles pagination automatically

## Common Firecrawl Node.js Errors

```
APIConnectionError: Connection timeout
→ Increase waitFor, or check API key validity

ValidationError: Invalid schema
→ Check Zod schema syntax, ensure all required() fields are present

Empty results
→ URL may require authentication or block scrapers
→ Try agent() with explicit instructions instead of extract()
```
