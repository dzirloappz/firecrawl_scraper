# pennyshop.ba Scraping Troubleshooting

## Current Data Issues & Solutions

### Issue: Only 67 products extracted instead of all available
**Cause**: Pagination not handled, or agent stopped after first page batch
**Fix**: 
```javascript
// Use agent with explicit pagination instruction
const result = await firecrawl.agent({
  prompt: 'IMPORTANT: Paginate through ALL pages on pennyshop.ba/shop/proizvod. Extract EVERY product. Do not stop after the first batch.',
  urls: ['https://pennyshop.ba/shop/proizvod'],
  schema: productSchema
});
```

### Issue: Description field only contains product name, not "opis" section
**Cause**: Firecrawl extracting from listing page, not individual product pages
**Fix**:
```javascript
// Step 1: Extract all product URLs from listing
const links = new Set(
  listingMarkdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^"'\s]+\/\d+/g) || []
);

// Step 2: Visit each product page individually
for (const url of links) {
  const detail = await firecrawl.extract({
    url: url,
    schema: z.object({
      product_name: z.string(),
      opis: z.string().describe("Full description text from 'opis' section"),
      // ... other fields
    })
  });
}
```

### Issue: Availability/stock status not captured
**Cause**: Field not in schema, or "dostupno/nedostupno" not recognized
**Fix**: Be explicit in both schema and prompt
```javascript
schema: z.object({
  availability_status: z.enum(['dostupno', 'nedostupno', 'limited']).optional().describe("Stock availability"),
  quantity_available: z.number().optional().describe("Number in stock if shown")
})
```

### Issue: Only old/cached data, not fresh results
**Cause**: Firecrawl may cache pages
**Solution**: Results are real-time; verify API key has credits remaining
```javascript
// Check if results are empty or incomplete
if (!result.data?.products || result.data.products.length === 0) {
  throw new Error('No products extracted - may indicate API issue');
}
```

## pennyshop.ba Site Structure

| Element | Pattern | Notes |
|---------|---------|-------|
| Product listing URL | `/shop/proizvod` | Main shop page, paginated |
| Individual product | `/shop/proizvod/[slug]/[id]` | Where [id] is the article number |
| Description section | `<div class="opis">` or similar | Named "opis" (Serbian for "description") |
| Availability | "dostupno" / "nedostupno" | Bosnian/Serbian labels |
| Currency | KM (Konvertibilna Marka) | Shown as "KM" suffix |
| Discount display | Percentage or "Sniženo21%" | Shows sale percentage |

## When to Use Each Method

| Method | Use When | Trade-offs |
|--------|----------|-----------|
| `agent()` | Need all data from multi-page site | Slower, higher API usage, but comprehensive |
| `extract()` on each product | Need detailed info from individual pages | Slower (N requests for N products), but can ensure detail quality |
| `scrape()` then regex | Just need product URLs from listing | Fast, but requires manual extraction |
| Hybrid | Need balance of speed and completeness | Scrape listing for URLs, then extract details selectively |

## Recommended Approach for pennyshop.ba

```javascript
// Best practice: Two-step approach
const result = await firecrawl.agent({
  prompt: `Extract all products from pennyshop.ba/shop/proizvod with full details.
           For EACH product, visit its detail page and extract:
           1. Full name and SKU
           2. Current price and original price (if discounted)
           3. COMPLETE description from the "opis" section
           4. Availability status (dostupno/nedostupno)
           5. All image URLs
           Paginate through ALL pages until no more products.`,
  schema: z.object({
    products: z.array(z.object({
      product_name: z.string(),
      sku: z.string().optional(),
      price_current: z.number(),
      price_original: z.number().optional(),
      description_opis: z.string().describe("Full description from opis section"),
      availability: z.string(),
      images: z.array(z.string()),
      product_url: z.string()
    }))
  }),
  urls: ['https://pennyshop.ba/shop/proizvod'],
  model: 'spark-1-mini'
});
```

## Performance Considerations

- **Full site crawl**: 5-15 minutes depending on product count
- **API quota**: Check remaining credits before large scrapes
- **Rate limiting**: Firecrawl handles this automatically
- **Best time**: Early morning (less traffic = faster scraping)

## Testing Your Schema

Before running full scrape, test on a single product:
```javascript
const test = await firecrawl.extract({
  url: 'https://pennyshop.ba/shop/proizvod/master-kanta-za-smece-220x180x850mm-gpx-nf-129r/248515',
  schema: yourTestSchema
});
console.log('Test result:', JSON.stringify(test.data, null, 2));
```

If `test.data` has null or undefined fields, adjust your schema descriptors to be more specific.
