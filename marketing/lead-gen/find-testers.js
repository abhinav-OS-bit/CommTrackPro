require('dotenv').config();
const FirecrawlApp = require('@mendable/firecrawl-js').default;
const { createObjectCsvWriter } = require('csv-writer');

async function main() {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    console.error('FIRECRAWL_API_KEY is not set in the environment.');
    process.exit(1);
  }

  // Initialize the Firecrawl app
  const app = new FirecrawlApp({ apiKey });

  console.log('Searching for potential beta testers...');

  const queries = [
    'site:linkedin.com/in "insurance agency owner"',
    'site:linkedin.com/in "independent insurance agent"',
    'site:trustedchoice.com "insurance agency"'
  ];

  let allLeads = [];

  for (const query of queries) {
    console.log(`\nExecuting search query: ${query}`);
    try {
      const response = await app.search(query, {
        limit: 10,
        pageOptions: {
          fetchPageContent: false // Keep it fast; we only need title and description for lead gen
        }
      });

      if (response && response.web && Array.isArray(response.web)) {
        console.log(`Found ${response.web.length} results.`);
        response.web.forEach(result => {
          allLeads.push({
            title: result.title || '',
            description: result.description || '',
            url: result.url || '',
            sourceQuery: query
          });
        });
      } else {
        console.warn(`Unexpected response format or no results for query: ${query}`);
        console.log('Response was:', JSON.stringify(response, null, 2));
      }
    } catch (error) {
      console.error(`Error executing search query "${query}":`, error.message);
    }
  }

  // Deduplicate by URL
  const uniqueLeadsMap = new Map();
  allLeads.forEach(lead => {
    if (!uniqueLeadsMap.has(lead.url)) {
      uniqueLeadsMap.set(lead.url, lead);
    }
  });
  const uniqueLeads = Array.from(uniqueLeadsMap.values());

  console.log(`\nTotal unique leads found: ${uniqueLeads.length}`);

  if (uniqueLeads.length > 0) {
    const csvWriter = createObjectCsvWriter({
      path: 'leads.csv',
      header: [
        { id: 'title', title: 'Title/Name' },
        { id: 'description', title: 'Description/Summary' },
        { id: 'url', title: 'Profile/Website URL' },
        { id: 'sourceQuery', title: 'Source Query' }
      ]
    });

    await csvWriter.writeRecords(uniqueLeads);
    console.log('Successfully wrote leads to leads.csv');
  } else {
    console.log('No leads were found to save.');
  }
}

main().catch(error => {
  console.error('Fatal error in script:', error);
});
