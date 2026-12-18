const required = [
  'sample navigation fits 320px',
  'sample navigation fits 768px',
  'sample navigation fits 1440px',
  'onboarding has no serious or critical accessibility violations',
  'service worker serves a fresh navigation and shell assets offline',
  'production responses enforce security, MIME and update headers without SPA rewrites',
  'installed shell cold-starts at the PWA URL offline with saved data and all install icons',
  'installed share target accepts a GPX file and link offline',
  'sample screens have no serious or critical accessibility violations in light mode',
  'sample screens have no serious or critical accessibility violations in dark mode',
  'worker activation removes only obsolete app shells and preserves user stores',
  'worker activation storage snapshots are isolated from delayed forecast saves',
  'person dialog supports keyboard focus, tab wrapping and Escape'
];

module.exports = class MandatoryReporter {
  onBegin(config, suite) {
    this.suite = suite;
  }

  onEnd(result) {
    const tests = this.suite.allTests();
    let failed = result.status !== 'passed';
    for (const name of required) {
      const matches = tests.filter(test => test.title === name && test.location.file.endsWith('/tests/browser.spec.cjs'));
      if (matches.length !== 1 || matches[0].expectedStatus !== 'passed' ||
          matches[0].results.length !== 1 || matches[0].results[0].status !== 'passed') {
        console.error(`Mandatory browser test did not pass: ${name}`);
        failed = true;
      }
    }
    for (const test of tests) {
      for (const run of test.results) {
        for (const error of run.errors) console.error(error.stack || error.message || error);
      }
    }
    console.log(`Browser test run: ${result.status}`);
    return { status: failed ? 'failed' : result.status };
  }
};
