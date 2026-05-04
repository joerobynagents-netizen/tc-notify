const https = require('https');

const CTGOV_BASE = 'https://clinicaltrials.gov/api/v2/studies';

/**
 * Search ClinicalTrials.gov for trials matching given conditions
 * @param {string[]} conditions - Array of condition names
 * @param {object} opts - Optional filters
 * @param {string} [opts.postcode] - Location filter
 * @returns {Promise<Array>} - Array of trial objects
 */
async function matchTrials(conditions, opts = {}) {
  if (!conditions || conditions.length === 0) return [];

  const allTrials = [];

  for (const condition of conditions) {
    try {
      const trials = await searchCTGov(condition, opts);
      allTrials.push(...trials);
    } catch (err) {
      console.error(`[matcher] Error searching for "${condition}": ${err.message}`);
    }
  }

  // Deduplicate by NCT ID
  const seen = new Set();
  return allTrials.filter(t => {
    if (seen.has(t.nctId)) return false;
    seen.add(t.nctId);
    return true;
  });
}

function searchCTGov(condition, opts = {}) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      'query.cond': condition,
      'filter.overallStatus': 'RECRUITING',
      format: 'json',
      pageSize: '10',
      fields: 'NCTId,BriefTitle,Phase,OverallStatus,LocationCity,LocationCountry',
    });

    if (opts.postcode) {
      params.set('query.locn', opts.postcode);
    }

    const url = `${CTGOV_BASE}?${params.toString()}`;

    https.get(url, { timeout: 10000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const studies = json.studies || [];
          const trials = studies.map(s => ({
            nctId: s.protocolSection?.identificationModule?.nctId || 'Unknown',
            title: s.protocolSection?.identificationModule?.briefTitle || 'Untitled',
            phase: s.protocolSection?.designModule?.phases?.join(', ') || null,
            status: s.protocolSection?.statusModule?.overallStatus || 'Unknown',
            locations: extractLocations(s.protocolSection?.contactsLocationsModule),
            url: `https://clinicaltrials.gov/study/${s.protocolSection?.identificationModule?.nctId || ''}`,
          }));
          resolve(trials);
        } catch (err) {
          reject(new Error(`Failed to parse CT.gov response: ${err.message}`));
        }
      });
    }).on('error', reject);
  });
}

function extractLocations(locationModule) {
  if (!locationModule?.locations) return null;
  const cities = locationModule.locations
    .slice(0, 3)
    .map(l => l.city || l.country || '')
    .filter(Boolean);
  return cities.length > 0 ? cities.join(', ') : null;
}

module.exports = { matchTrials };
