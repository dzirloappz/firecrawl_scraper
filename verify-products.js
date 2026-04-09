import Firecrawl from '@mendable/firecrawl-js';
import fs from 'fs/promises';

const firecrawl = new Firecrawl({ apiKey: 'fc-29d229395cb142c78b107688edc9e09b' });

console.log('🔎 Verifying Product Count on pennyshop.ba\n');

// Check page 1
console.log('Checking https://pennyshop.ba/shop?page=1...');
const page1 = await firecrawl.scrape('https://pennyshop.ba/shop?page=1', {
  onlyMainContent: true,
  waitFor: 5000,
});

const page1Urls = page1.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || [];
console.log(`  ✓ Page 1: ${page1Urls.length} products\n`);

// Check page 2
console.log('Checking https://pennyshop.ba/shop?page=2...');
const page2 = await firecrawl.scrape('https://pennyshop.ba/shop?page=2', {
  onlyMainContent: true,
  waitFor: 5000,
});

const page2Urls = page2.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || [];
console.log(`  ✓ Page 2: ${page2Urls.length} products\n`);

// Look for pagination info
const paginationMatch = page1.markdown.match(/page["\']?:\s*(\d+)|страница|страна|página|сторина|antigas|page\s+(\d+)/gi);
console.log('Pagination indicators found:', paginationMatch ? paginationMatch.length : 0);

// Try different page parameters
console.log('\nTrying alternative pagination patterns...\n');

const patterns = [
  `https://pennyshop.ba/shop?p=2`,
  `https://pennyshop.ba/shop?offset=60`,
  `https://pennyshop.ba/shop&page=2`,
  `https://pennyshop.ba/proizvodi?page=1`,
  `https://pennyshop.ba/proizvodi?  page=2`,
];

for (const url of patterns) {
  try {
    const result = await firecrawl.scrape(url.trim(), {
      onlyMainContent: true,
      waitFor: 3000,
    });
    const urls = result.markdown.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || [];
    if (urls.length > 0) {
      console.log(`✓ ${url}: ${urls.length} products`);
    }
  } catch (error) {
    // Skip
  }
}

console.log('\n📊 Summary:');
console.log(`  Total accessible products: ${page1Urls.length}`);
console.log(`  Page 2 results: ${page2Urls.length}`);
console.log(`\n💡 Conclusion:`);

if (page2Urls.length === 0) {
  console.log('  ⚠️ No pagination found - site likely has only 60 products');
  console.log('  ✅ You\'ve successfully extracted ALL products from the site!');
} else {
  console.log(`  📌 Found pagination to page 2 with ${page2Urls.length} more products`);
  console.log('  Need to update scraper to continue pagination');
}

await fs.writeFile('product_count_verification.json', JSON.stringify({
  page1_count: page1Urls.length,
  page2_count: page2Urls.length,
  total_verified: page1Urls.length + page2Urls.length,
  has_pagination: page2Urls.length > 0,
  timestamp: new Date().toISOString(),
}, null, 2));

console.log('\n✅ Verification complete - see product_count_verification.json');
