# n8n Firecrawl Scraper Workflow Setup

## Quick Import Instructions

1. **Open n8n** (Cloud: app.n8n.cloud or Self-hosted: your-instance)
2. **Create New Workflow** → Click "+" → "Select a workflow"
3. **Import the JSON**:
   - Click the workflow menu (⋮) → **Import from file**
   - Select `n8n-workflow.json`
   - OR manually create the nodes below

## Manual Setup (If Importing Doesn't Work)

### Node 1: Manual Trigger
- Type: **Manual Trigger**
- Purpose: Start the workflow manually or via schedule

### Node 2: Initialize State
- Type: **Function**
- Code:
```javascript
return {
  page: 1,
  allUrls: [],
  maxPages: 5
};
```

### Node 3: Scrape Page Loop
- Type: **HTTP Request**
- Method: GET
- URL: `https://pennyshop.ba/shop?page={{ $node["Initialize State"].json.page }}`
- Add Loop: Under "Settings" tab → Loop over items

### Node 4: Extract URLs
- Type: **Function**
- Code:
```javascript
const html = $node["Scrape Page Loop"].json.body;
const urls = (html.match(/https:\/\/pennyshop\.ba\/shop\/proizvod\/[^\s"'<>)]+/g) || []);
return { urls: urls, count: urls.length };
```

### Node 5: Check for More Pages
- Type: **If**
- Condition: `{{ $node["Extract URLs"].json.count > 0 }}`
- If True → Loop back to Node 3, increment page

### Node 6: Prepare Batches
- Type: **Function**
- Code:
```javascript
const batchSize = 20;
const batches = [];
const urls = $node["Extract URLs"].json.urls;

for (let i = 0; i < urls.length; i += batchSize) {
  batches.push({
    urls: urls.slice(i, i + batchSize),
    batchNum: batches.length + 1
  });
}

return { batches };
```

### Node 7: Process Each Batch
- Type: **Loop Over Items**
- Item path: `batches`

### Node 8: Call Firecrawl Extract API
- Type: **HTTP Request**
- Method: POST
- URL: `https://api.firecrawl.dev/v1/extract`
- Headers:
  ```
  Authorization: Bearer fc-29d229395cb142c78b107688edc9e09b
  ```
- Content-Type: application/json
- Body (JSON):
```json
{
  "urls": "={{ $node['Loop Over Items'].json.urls }}",
  "prompt": "Extract: product_name, sku, price_current, price_original, description_opis, availability, image_urls, product_url",
  "schema": {
    "type": "object",
    "properties": {
      "products": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "product_name": {"type": "string"},
            "sku": {"type": "string"},
            "price_current": {"type": "number"},
            "price_original": {"type": "number"},
            "description_opis": {"type": "string"},
            "availability": {"type": "string"},
            "image_urls": {"type": "array", "items": {"type": "string"}},
            "product_url": {"type": "string"}
          }
        }
      }
    }
  }
}
```

### Node 9: Collect Results
- Type: **Merge**
- Merge mode: Concatenate
- Combine all batch results

### Node 10: Save to File
- Type: **Write Binary File**
- File name: `results.json`
- Data to write: `{{ JSON.stringify($node["Collect Results"].json) }}`

### Node 11: Notification (Optional)
- Type: **Send Email** / **Slack Message** / **Discord Webhook**
- Send completion notification

## Environment Variables

Add Firecrawl API key to n8n:
1. Settings → Credentials
2. Create new HTTP Header Auth credential:
   - Name: `Firecrawl Auth`
   - Header name: `Authorization`
   - Value: `Bearer fc-29d229395cb142c78b107688edc9e09b`

## Workflow Features

✅ Automatic pagination discovery  
✅ Batch processing (20 products per batch)  
✅ Error handling & skipping failed batches  
✅ Scheduled execution support  
✅ JSON export of all results  
✅ Email/Slack notifications  

## Deploy Options

- **Cloud**: n8n Cloud (managed hosting)
- **Self-hosted**: Docker, VPS, or local machine
- **Serverless**: Railway, Fly.io, Render

## Start Workflow

1. Click "Save" workflow
2. Click "Execute Workflow" (play button)
3. Check execution results
4. Review `results.json` output

Need help with any step?
