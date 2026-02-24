import http from 'k6/http';
import { sleep, check } from 'k6';
import { htmlReport } from 'https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js';

// ----------------------------
// Load configs
// ----------------------------
const env = __ENV.STATE || 'qa';

const envConfig = JSON.parse(open('./env.json'))[env];
const payloadDefaults = JSON.parse(open('./payload.defaults.json')).undergrad_application;
const testDataRules = JSON.parse(open('./testdata.rules.json'));

// Guard rails
if (!envConfig) {
  throw new Error(`No env config found for: ${env}`);
}
if (!payloadDefaults) {
  throw new Error('Payload defaults not found');
}
if (!testDataRules) {
  throw new Error('Test data rules not found');
}

// ----------------------------
// k6 Options
// ----------------------------
export const options = {
  scenarios: {
    createrfi: {
      executor: 'per-vu-iterations',
      vus: 3,
      iterations: 2,
    },
  },
};

// ----------------------------
// Test execution
// ----------------------------
export default function () {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '');
  const letters = 'abcdefghijklmnopqrstuvwxyz';

  let randomSuffix = '';
  for (let i = 0; i < 6; i++) {
    randomSuffix += letters.charAt(Math.floor(Math.random() * letters.length));
  }

  // ----------------------------
  // Dynamic test data
  // ----------------------------
  const firstName = testDataRules.name.first_name_prefix;
  const lastName = `${testDataRules.name.last_name_prefix}${randomSuffix}`;

  const email = `embtest${randomSuffix}.${Math.floor(Math.random() * 1000000)}${testDataRules.email.domain}`;
  const phone =
    testDataRules.phone.area_code +
    Math.floor(1000000 + Math.random() * 9000000).toString();

  // ----------------------------
  // Payload
  // ----------------------------
  const payload = JSON.stringify({
    first_name: firstName,
    last_name: lastName,
    email_address: email,
    phone: phone,
    program_key: payloadDefaults.program_key,
    start_term: payloadDefaults.start_term,
    program_of_choice_campus: payloadDefaults.program_of_choice_campus,
    external_appid: payloadDefaults.external_appid,
    sourceid: payloadDefaults.sourceid,
    test: payloadDefaults.test,
    ga_session_id: payloadDefaults.ga_session_id,
    bv_email_status: payloadDefaults.bv_email_status,
    cq_req_id: `${payloadDefaults.cq_req_id_prefix}${timestamp}${randomSuffix}`,
  });

  // ----------------------------
  // Request params
  // ----------------------------
  const params = {
    headers: {
      'Content-Type': envConfig.headers.content_type,
      Accept: envConfig.headers.accept,
      'User-Agent': envConfig.user_agent,
      Origin: envConfig.origin,
      Referer: envConfig.referrer,
    },
    tags: {
      name: 'createrfi',
    },
  };

  const res = http.post(envConfig.url, payload, params);

  // ----------------------------
  // Logging
  // ----------------------------
  console.log(`rfi info: ${firstName},${lastName},${email}`);
  console.log(`id: ${res.body}`);
  console.log(`Status: ${res.status}`);

  if (res.status !== 200 && res.status !== 201) {
    console.log(`Error body: ${res.body}`);
  }

  // ----------------------------
  // Checks
  // ----------------------------
  check(res, {
    'status is 200 or 201': (r) => r.status === 200 || r.status === 201,
    'response time < 1000ms': (r) => r.timings.duration < 1000,
  });

  sleep(1);
}

// ----------------------------
// Summary report
// ----------------------------
export function handleSummary(data) {
  const now = new Date();

  const reportTitle = `
    Test Run |
    Env: ${env.toUpperCase()} |
    Request: ${envConfig.url} |
    Time: ${now.toLocaleString()}
  `;

  return {
    'reports/summary.html': htmlReport(data, { title: reportTitle }),
  };
}
